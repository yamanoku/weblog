import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { eq } from "void/db";
import { test } from "vitest";
import { edges, entries, importWalk, importWriteTally, ownerToken } from "../db/schema.ts";
import {
  COSENSE_CREATED_CUTOFF,
  parseReconvert,
  planAction,
  reconvertFromPayload,
  titlesFromSearchBody,
  writeWouldExceedAllowance,
} from "../domain/cosense-import.ts";
import {
  commitImportPage,
  finishImportWalk,
  importTokenMatches,
  planImportPages,
  prepareBatchStatements,
  readImportWalk,
  type ImportDatabase,
} from "../store/cosense-import.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const token = "owner-cli-token";

function database(): ImportDatabase {
  const sqlite = new Database(":memory:");
  const directory = join(rootDir, "db/migrations");
  for (const name of readdirSync(directory)
    .filter((file) => file.endsWith(".sql"))
    .sort()) {
    for (const statement of readFileSync(join(directory, name), "utf8")
      .split("--> statement-breakpoint")
      .map((part) => part.trim())
      .filter((part) => part.length > 0)) {
      sqlite.exec(statement);
    }
  }
  const hash = createHash("sha256").update(token).digest("hex");
  sqlite
    .prepare("insert into owner_token (hash, issued_at) values (?, ?)")
    .run(hash, "2026-12-01T00:00:00.000Z");
  return drizzle(sqlite) as unknown as ImportDatabase;
}

test("plan skips a matching body and reports a local edit", () => {
  assert.equal(
    planAction(
      { body: "same", lastImportedBody: "same", sourceUpdatedAt: 10, kind: "diary", title: "2025-01-01" },
      10,
    ),
    "skip",
  );
  assert.equal(
    planAction(
      { body: "edited", lastImportedBody: "same", sourceUpdatedAt: 10, kind: "diary", title: "2025-01-01" },
      11,
    ),
    "local_edit",
  );
  assert.equal(planAction(null, 11), "fetch");
  assert.equal(writeWouldExceedAllowance(99_000, 1_001), true);
});

test("a reconvert selection fetches a matching entry even when the source is not newer", () => {
  const selection = { kind: "diary", titlePrefix: "2025-" } as const;
  const entry = {
    body: "same",
    lastImportedBody: "same",
    sourceUpdatedAt: 10,
    kind: "diary",
    title: "2025-01-02",
  };
  assert.equal(planAction(entry, 10, selection), "fetch");
  assert.equal(planAction(entry, 10), "skip");
  assert.equal(planAction({ ...entry, kind: "article" }, 10, selection), "skip");
  assert.equal(planAction({ ...entry, title: "2026-01-02" }, 10, selection), "skip");
  assert.equal(planAction({ ...entry, body: "edited" }, 11, selection), "local_edit");
  const edited = { ...entry, body: "edited" };
  assert.equal(planAction(edited, 10, selection), "local_edit");
  assert.equal(planAction(edited, 10, selection, true), "fetch");
  assert.equal(planAction({ ...edited, kind: "article" }, 10, selection, true), "local_edit");
  assert.equal(planAction({ ...edited, title: "2026-01-02" }, 10, selection, true), "local_edit");
  assert.equal(planAction(edited, 10, null, true), "local_edit");
});

test("the reconvert flag and payload are read or refused as one shape", () => {
  assert.deepEqual(parseReconvert("diary:2025-"), { kind: "diary", titlePrefix: "2025-" });
  assert.deepEqual(parseReconvert("article:nippo"), { kind: "article", titlePrefix: "nippo" });
  assert.equal(parseReconvert("diary"), null);
  assert.equal(parseReconvert("diary:"), null);
  assert.equal(parseReconvert("note:2025-"), null);
  assert.equal(parseReconvert(":2025-"), null);
  assert.deepEqual(reconvertFromPayload({ pages: [] }), {
    ok: true,
    selection: null,
    overwrite: false,
  });
  assert.deepEqual(reconvertFromPayload({ reconvert: null }), {
    ok: true,
    selection: null,
    overwrite: false,
  });
  assert.deepEqual(reconvertFromPayload({ reconvert: { kind: "diary", titlePrefix: "2025-" } }), {
    ok: true,
    selection: { kind: "diary", titlePrefix: "2025-" },
    overwrite: false,
  });
  assert.deepEqual(
    reconvertFromPayload({
      reconvert: { kind: "diary", titlePrefix: "2025-", overwrite: true },
    }),
    {
      ok: true,
      selection: { kind: "diary", titlePrefix: "2025-" },
      overwrite: true,
    },
  );
  assert.deepEqual(reconvertFromPayload({ reconvert: { kind: "note", titlePrefix: "2025-" } }), {
    ok: false,
  });
  assert.deepEqual(reconvertFromPayload({ reconvert: { kind: "diary", titlePrefix: "" } }), {
    ok: false,
  });
  assert.deepEqual(
    reconvertFromPayload({ reconvert: { kind: "diary", titlePrefix: "2025-", overwrite: "yes" } }),
    { ok: false },
  );
  assert.deepEqual(reconvertFromPayload({ reconvert: "diary:2025-" }), { ok: false });
});

test("a reconvert run replaces the stored diary and keeps its identity", async () => {
  const db = database();
  await commitImportPage(db, {
    cosensePageId: "day-2025",
    title: "2025-01-02",
    sourceUpdatedAt: 50,
    sourceCreatedAt: COSENSE_CREATED_CUTOFF,
    body: "old conversion",
    advanceCursor: false,
  });
  const before = (await db.select().from(entries))[0];
  assert.equal(before?.kind, "diary");
  const selection = { kind: "diary", titlePrefix: "2025-" } as const;
  const planned = await planImportPages(
    db,
    [{ cosensePageId: "day-2025", sourceUpdatedAt: 50 }],
    selection,
  );
  assert.equal(planned[0]?.action, "fetch");
  const stalePlan = await commitImportPage(db, {
    cosensePageId: "day-2025",
    title: "2025-01-02",
    sourceUpdatedAt: 50,
    body: "new conversion",
    advanceCursor: false,
  });
  assert.equal(stalePlan, "unchanged");
  const replaced = await commitImportPage(db, {
    cosensePageId: "day-2025",
    title: "2025-01-02",
    sourceUpdatedAt: 50,
    body: "new conversion",
    advanceCursor: false,
    reconvert: selection,
  });
  assert.equal(replaced, "replaced");
  const after = (await db.select().from(entries))[0];
  assert.equal(after?.id, before?.id);
  assert.equal(after?.kind, "diary");
  assert.equal(after?.visibility, before?.visibility);
  assert.equal(after?.publishedAt, before?.publishedAt);
  assert.equal(after?.body, "new conversion");
  assert.equal(after?.lastImportedBody, "new conversion");
  assert.equal(after?.sourceUpdatedAt, 50);
  assert.equal((await db.select().from(entries)).length, 1);
  const afterPlan = await planImportPages(
    db,
    [{ cosensePageId: "day-2025", sourceUpdatedAt: 50 }],
    selection,
  );
  assert.equal(afterPlan[0]?.action, "fetch");
});

test("a selection that does not match, and a local edit, are not replaced", async () => {
  const db = database();
  await commitImportPage(db, {
    cosensePageId: "day-2026",
    title: "2026-01-09",
    sourceUpdatedAt: 50,
    sourceCreatedAt: COSENSE_CREATED_CUTOFF,
    body: "first",
    advanceCursor: false,
  });
  const selection = { kind: "diary", titlePrefix: "2025-" } as const;
  const outside = await commitImportPage(db, {
    cosensePageId: "day-2026",
    title: "2026-01-09",
    sourceUpdatedAt: 50,
    body: "second",
    advanceCursor: false,
    reconvert: selection,
  });
  assert.equal(outside, "unchanged");
  await db
    .update(entries)
    .set({ kind: "article" })
    .where(eq(entries.cosensePageId, "day-2026"));
  const rekinded = await commitImportPage(db, {
    cosensePageId: "day-2026",
    title: "2026-01-09",
    sourceUpdatedAt: 50,
    body: "second",
    advanceCursor: false,
    reconvert: selection,
  });
  assert.equal(rekinded, "unchanged");
  await db
    .update(entries)
    .set({ kind: "diary", body: "local", lastImportedBody: "first" })
    .where(eq(entries.cosensePageId, "day-2026"));
  const edited = await commitImportPage(db, {
    cosensePageId: "day-2026",
    title: "2026-01-09",
    sourceUpdatedAt: 51,
    body: "second",
    advanceCursor: false,
    reconvert: { kind: "diary", titlePrefix: "2026-" },
  });
  assert.equal(edited, "local_edit");
  assert.equal((await db.select().from(entries))[0]?.body, "local");
});

test("a page inside the cutoff is stored once as a public article", async () => {
  const db = database();
  const now = new Date("2026-12-01T00:00:00.000Z");
  const created = await commitImportPage(
    db,
    {
      cosensePageId: "page-1",
      title: "Luma",
      sourceUpdatedAt: 20,
      sourceCreatedAt: COSENSE_CREATED_CUTOFF,
      body: "see [Luma](/Luma)",
      advanceCursor: true,
    },
    now,
  );
  assert.equal(created, "created");
  const row = (await db.select().from(entries))[0];
  assert.equal(row?.kind, "article");
  assert.equal(row?.visibility, "public");
  assert.equal(row?.publishedAt, now.toISOString());
  assert.equal(row?.lastImportedBody, "see [Luma](/Luma)");
  assert.notEqual(row?.id, "page-1");
  const linked = await db.select().from(edges);
  assert.equal(linked.length, 1);
  assert.equal(linked[0]?.writtenTitle, "Luma");
  assert.equal(linked[0]?.targetId, row?.id);
  const walk = await readImportWalk(db);
  assert.equal(walk.lastCompletedPageId, "page-1");
  assert.equal(walk.finished, false);
  const again = await commitImportPage(
    db,
    {
      cosensePageId: "page-1",
      title: "Luma",
      sourceUpdatedAt: 20,
      sourceCreatedAt: COSENSE_CREATED_CUTOFF,
      body: "see [Luma](/Luma)",
      advanceCursor: true,
    },
    now,
  );
  assert.equal(again, "unchanged");
  assert.equal((await db.select().from(entries)).length, 1);
});

test("a real date title is stored as a diary and an impossible date is an article", async () => {
  const db = database();
  const now = new Date("2026-12-01T00:00:00.000Z");
  assert.equal(
    await commitImportPage(
      db,
      {
        cosensePageId: "day",
        title: "2026-11-26",
        sourceUpdatedAt: 20,
        sourceCreatedAt: COSENSE_CREATED_CUTOFF,
        body: "today",
        advanceCursor: false,
      },
      now,
    ),
    "created",
  );
  assert.equal(
    await commitImportPage(
      db,
      {
        cosensePageId: "impossible",
        title: "2026-11-31",
        sourceUpdatedAt: 20,
        sourceCreatedAt: COSENSE_CREATED_CUTOFF,
        body: "no such day",
        advanceCursor: false,
      },
      now,
    ),
    "created",
  );
  const rows = await db.select().from(entries);
  assert.equal(rows.find((row) => row.cosensePageId === "day")?.kind, "diary");
  assert.equal(rows.find((row) => row.cosensePageId === "impossible")?.kind, "article");
});

test("a monthly nippo index is not stored, and a kept month is", async () => {
  const db = database();
  const now = new Date("2026-12-01T00:00:00.000Z");
  assert.equal(
    await commitImportPage(
      db,
      {
        cosensePageId: "index",
        title: "nippo-2026-11",
        sourceUpdatedAt: 20,
        sourceCreatedAt: COSENSE_CREATED_CUTOFF,
        body: "- [2026-11-01](/2026-11-01)",
        advanceCursor: true,
      },
      now,
    ),
    "summary_omitted",
  );
  assert.equal(
    await commitImportPage(
      db,
      {
        cosensePageId: "kept",
        title: "nippo-2021-04",
        sourceUpdatedAt: 20,
        sourceCreatedAt: COSENSE_CREATED_CUTOFF,
        body: "notes",
        advanceCursor: false,
      },
      now,
    ),
    "created",
  );
  const rows = await db.select().from(entries);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.title, "nippo-2021-04");
});

test("a later created page and a local edit are not stored", async () => {
  const db = database();
  const outside = await commitImportPage(db, {
    cosensePageId: "later",
    title: "Later",
    sourceUpdatedAt: 30,
    sourceCreatedAt: COSENSE_CREATED_CUTOFF + 1,
    body: "text",
    advanceCursor: true,
  });
  assert.equal(outside, "outside_target");
  assert.equal((await db.select().from(entries)).length, 0);
  await commitImportPage(db, {
    cosensePageId: "page-2",
    title: "Note",
    sourceUpdatedAt: 5,
    sourceCreatedAt: 5,
    body: "first",
    advanceCursor: false,
  });
  await db.update(entries).set({ body: "local" }).where(eq(entries.cosensePageId, "page-2"));
  const kept = await commitImportPage(db, {
    cosensePageId: "page-2",
    title: "Note",
    sourceUpdatedAt: 9,
    sourceCreatedAt: 5,
    body: "newer",
    advanceCursor: true,
  });
  assert.equal(kept, "local_edit");
  const row = (await db.select().from(entries))[0];
  assert.equal(row?.body, "local");
  assert.equal(row?.lastImportedBody, "first");
});

test("a matching newer source replaces the body and keeps the id", async () => {
  const db = database();
  await commitImportPage(db, {
    cosensePageId: "page-3",
    title: "Old",
    sourceUpdatedAt: 5,
    sourceCreatedAt: 5,
    body: "first",
    advanceCursor: false,
  });
  const before = (await db.select().from(entries))[0];
  const replaced = await commitImportPage(db, {
    cosensePageId: "page-3",
    title: "New",
    sourceUpdatedAt: 8,
    body: "second",
    advanceCursor: false,
  });
  assert.equal(replaced, "replaced");
  const after = (await db.select().from(entries))[0];
  assert.equal(after?.id, before?.id);
  assert.equal(after?.title, "New");
  assert.equal(after?.body, "second");
  assert.equal(after?.publishedAt, before?.publishedAt);
  const planned = await planImportPages(db, [{ cosensePageId: "page-3", sourceUpdatedAt: 8 }]);
  assert.equal(planned[0]?.action, "skip");
});

test("the overwrite mark replaces a selected local edit and keeps the identity", async () => {
  const db = database();
  await commitImportPage(db, {
    cosensePageId: "day-edited",
    title: "2025-02-02",
    sourceUpdatedAt: 40,
    sourceCreatedAt: COSENSE_CREATED_CUTOFF,
    body: "first",
    advanceCursor: false,
  });
  await db
    .update(entries)
    .set({ body: "edited" })
    .where(eq(entries.cosensePageId, "day-edited"));
  const before = (await db.select().from(entries))[0];
  const selection = { kind: "diary", titlePrefix: "2025-" } as const;
  const page = [{ cosensePageId: "day-edited", sourceUpdatedAt: 40 }];
  assert.equal((await planImportPages(db, page, selection))[0]?.action, "local_edit");
  assert.equal(
    await commitImportPage(db, {
      cosensePageId: "day-edited",
      title: "2025-02-02",
      sourceUpdatedAt: 40,
      body: "second",
      advanceCursor: false,
      reconvert: selection,
    }),
    "local_edit",
  );
  assert.equal((await db.select().from(entries))[0]?.body, "edited");
  assert.equal((await planImportPages(db, page, selection, true))[0]?.action, "fetch");
  const outcome = await commitImportPage(db, {
    cosensePageId: "day-edited",
    title: "2025-02-02",
    sourceUpdatedAt: 30,
    body: "second",
    advanceCursor: false,
    reconvert: selection,
    reconvertOverwrite: true,
  });
  assert.equal(outcome, "local_edit_overwritten");
  const after = (await db.select().from(entries))[0];
  assert.equal(after?.id, before?.id);
  assert.equal(after?.kind, "diary");
  assert.equal(after?.visibility, before?.visibility);
  assert.equal(after?.publishedAt, before?.publishedAt);
  assert.equal(after?.body, "second");
  assert.equal(after?.lastImportedBody, "second");
  assert.equal(after?.sourceUpdatedAt, 30);
  assert.equal((await db.select().from(entries)).length, 1);
});

test("the overwrite mark does not reach another entry, no selection, or an empty body", async () => {
  const db = database();
  const selection = { kind: "diary", titlePrefix: "2025-" } as const;
  for (const page of [
    { id: "outside", title: "2026-01-09" },
    { id: "unselected", title: "2025-03-03" },
    { id: "empty", title: "2025-04-04" },
  ]) {
    await commitImportPage(db, {
      cosensePageId: page.id,
      title: page.title,
      sourceUpdatedAt: 40,
      sourceCreatedAt: COSENSE_CREATED_CUTOFF,
      body: "first",
      advanceCursor: false,
    });
    await db
      .update(entries)
      .set({ body: "edited" })
      .where(eq(entries.cosensePageId, page.id));
  }
  const outside = await commitImportPage(db, {
    cosensePageId: "outside",
    title: "2026-01-09",
    sourceUpdatedAt: 40,
    body: "second",
    advanceCursor: false,
    reconvert: selection,
    reconvertOverwrite: true,
  });
  assert.equal(outside, "local_edit");
  const unselected = await commitImportPage(db, {
    cosensePageId: "unselected",
    title: "2025-03-03",
    sourceUpdatedAt: 40,
    body: "second",
    advanceCursor: false,
    reconvertOverwrite: true,
  });
  assert.equal(unselected, "local_edit");
  const empty = await commitImportPage(db, {
    cosensePageId: "empty",
    title: "2025-04-04",
    sourceUpdatedAt: 40,
    body: "",
    advanceCursor: false,
    reconvert: selection,
    reconvertOverwrite: true,
  });
  assert.equal(empty, "empty_body");
  const bodies = new Map(
    (await db.select().from(entries)).map((row) => [row.cosensePageId, row.body] as const),
  );
  assert.equal(bodies.get("outside"), "edited");
  assert.equal(bodies.get("unselected"), "edited");
  assert.equal(bodies.get("empty"), "edited");
});

test("a raw edge insert prepares a statement D1 batch can bind", () => {
  const query = {
    sql: "insert into edges (source_id, written_title, target_id) values (?, ?, ?)",
    params: ["id", "Luma", "id"],
  };
  const insert = { _prepare: () => "insert" };
  const prepared = prepareBatchStatements(
    {
      session: {
        prepareQuery(received: { sql: string; params: unknown[] }) {
          return {
            stmt: { bind: (...params: unknown[]) => params },
            getQuery: () => received,
            mapResult: () => undefined,
          };
        },
      },
    } as unknown as ImportDatabase,
    [{ getQuery: () => query }, insert],
  );
  const edge = (
    prepared[0] as { _prepare: () => { stmt: { bind: (...params: unknown[]) => unknown } } }
  )._prepare();
  assert.deepEqual(edge.stmt.bind(...query.params), query.params);
  assert.equal(prepared[1], insert);
});

test("search titles are a JSON array or a pages object", () => {
  const page = { id: "abc", title: "2026-11-06", updated: 1794296385, links: ["Vue"] };
  assert.deepEqual(
    titlesFromSearchBody([page, { id: "", title: "x", updated: 1 }, { title: "y" }]),
    [{ id: "abc", title: "2026-11-06", updated: 1794296385 }],
  );
  assert.deepEqual(titlesFromSearchBody({ pages: [page] }), [
    { id: "abc", title: "2026-11-06", updated: 1794296385 },
  ]);
  assert.deepEqual(titlesFromSearchBody({}), []);
});

test("an empty body is refused and the walk can finish", async () => {
  const db = database();
  const refused = await commitImportPage(db, {
    cosensePageId: "empty",
    title: "Empty",
    sourceUpdatedAt: 1,
    sourceCreatedAt: 1,
    body: "",
    advanceCursor: true,
  });
  assert.equal(refused, "empty_body");
  assert.equal((await db.select().from(entries)).length, 0);
  await finishImportWalk(db);
  assert.equal((await readImportWalk(db)).finished, true);
  const hash = createHash("sha256").update(token).digest("hex");
  const stored = (await db.select().from(ownerToken))[0]?.hash ?? "";
  assert.equal(stored, hash);
  assert.equal(await importTokenMatches(stored, token), true);
  assert.equal((await db.select().from(importWriteTally)).length, 0);
  assert.equal((await db.select().from(importWalk))[0]?.finished, 1);
});
