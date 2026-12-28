import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { test } from "vitest";
import { entries, edges, pathRedirects } from "../db/schema.ts";
import { listOwnerEntryRows, writeOwnerEntry } from "../store/owner-entry-api.ts";
import { readStoredEntry } from "../store/entries.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
function open() {
  const sqlite = new Database(":memory:");
  for (const name of readdirSync(join(root, "db/migrations"))
    .filter((file) => file.endsWith(".sql"))
    .sort()) {
    for (const statement of readFileSync(join(root, "db/migrations", name), "utf8")
      .split("--> statement-breakpoint")
      .map((part) => part.trim())
      .filter(Boolean))
      sqlite.exec(statement);
  }
  return { sqlite, db: drizzle(sqlite) as any };
}

test("owner API creates an entry and atomically replaces its extracted edges on update", async () => {
  const { db, sqlite: _sqlite } = open();
  const target = await writeOwnerEntry(db, null, {
    kind: "article",
    title: "Target",
    body: "target body",
    visibility: "public",
  });
  assert.ok("id" in target);
  const source = await writeOwnerEntry(db, null, {
    kind: "article",
    title: "Source",
    body: "[Target](/Target)",
    visibility: "public",
  });
  assert.ok("id" in source, JSON.stringify(source));
  let foundEdges = await db.select().from(edges);
  assert.equal(foundEdges.length, 1);
  assert.equal(foundEdges[0]?.targetId, target.id);
  const before = await readStoredEntry(db, source.id);
  const updated = await writeOwnerEntry(db, source.id, {
    kind: "bookmark",
    title: "Source bookmark",
    bookmarkUrl: "https://example.com",
    body: "new",
    visibility: "public",
  });
  assert.ok("id" in updated);
  assert.equal(updated.id, source.id);
  assert.equal(updated.createdAt, before?.createdAt);
  assert.equal(updated.kind, "bookmark");
  foundEdges = await db.select().from(edges);
  assert.equal(foundEdges.length, 0);
});

test("owner API rejects invalid writes without changing a stored entry", async () => {
  const { db } = open();
  const saved = await writeOwnerEntry(db, null, {
    kind: "article",
    title: "Stable",
    body: "body",
    visibility: "public",
  });
  assert.ok("id" in saved);
  const refused = await writeOwnerEntry(db, saved.id, {
    kind: "article",
    title: "Stable",
    body: "",
    visibility: "public",
  });
  assert.deepEqual(refused, { error: "empty_body" });
  assert.equal((await readStoredEntry(db, saved.id))?.body, "body");
});

test("owner API preserves title redirects and removes both paths on a collision", async () => {
  const { db } = open();
  const first = await writeOwnerEntry(db, null, {
    kind: "article",
    title: "A B",
    body: "one",
    visibility: "public",
  });
  assert.ok("id" in first);
  const colliding = await writeOwnerEntry(db, null, {
    kind: "article",
    title: "A_B",
    body: "two",
    visibility: "public",
  });
  assert.ok("id" in colliding);
  assert.equal(colliding.viewPath, null);
  const firstAfterCollision = await readStoredEntry(db, first.id);
  assert.equal(firstAfterCollision?.viewPath, null);
  const renamed = await writeOwnerEntry(db, null, {
    kind: "article",
    title: "Old",
    body: "three",
    visibility: "public",
  });
  assert.ok("id" in renamed);
  const changed = await writeOwnerEntry(db, renamed.id, {
    kind: "article",
    title: "New",
    body: "three",
    visibility: "public",
  });
  assert.ok("id" in changed);
  const redirects = await db.select().from(pathRedirects);
  assert.equal(
    redirects.some(
      (row: { pathKey: string; entryId: string }) =>
        row.pathKey === "Old" && row.entryId === renamed.id,
    ),
    true,
  );
});

test("owner API accepts a draft article and clears publishedAt on a change to draft", async () => {
  const { db } = open();
  const draft = await writeOwnerEntry(db, null, {
    kind: "article",
    title: "Draft",
    body: "draft body",
    visibility: "draft",
  });
  assert.ok("id" in draft);
  assert.equal(draft.title, "Draft");
  assert.equal(draft.publishedAt, null);
  const published = await writeOwnerEntry(db, draft.id, {
    kind: "article",
    title: "Draft",
    body: "public body",
    visibility: "public",
  });
  assert.ok("id" in published);
  assert.ok(published.publishedAt);
  const backToDraft = await writeOwnerEntry(db, draft.id, {
    kind: "article",
    title: "Draft",
    body: "",
    visibility: "draft",
  });
  assert.ok("id" in backToDraft);
  assert.equal(backToDraft.publishedAt, null);
});

test("owner list uses stable 50-row cursor pages and AND filters", async () => {
  const { db } = open();
  for (let index = 0; index < 51; index += 1) {
    const number = String(index).padStart(2, "0");
    await db.insert(entries).values({
      id: `entry-${number}`,
      kind: index % 2 ? "article" : "bookmark",
      title: `Entry ${number}`,
      body: "",
      visibility: index % 3 ? "draft" : "public",
      bookmarkUrl: index % 2 ? null : "https://example.com",
      createdAt: `2026-01-01T00:00:${number}.000Z`,
      updatedAt: `2026-01-01T00:00:${number}.000Z`,
    });
  }
  const first = await listOwnerEntryRows(db, {});
  assert.ok(!("error" in first));
  assert.equal(first.rows.length, 50);
  assert.ok(first.nextCursor);
  const second = await listOwnerEntryRows(db, { cursor: first.nextCursor });
  assert.ok(!("error" in second));
  assert.equal(second.rows.length, 1);
  assert.equal(second.nextCursor, undefined);
  const filtered = await listOwnerEntryRows(db, { kind: "article", visibility: "public" });
  assert.ok(!("error" in filtered));
  assert.ok(filtered.rows.length > 0);
  assert.ok(
    filtered.rows.every(
      (row: { kind: string; visibility: string }) =>
        row.kind === "article" && row.visibility === "public",
    ),
  );
});

test("owner API rejects an edge payload that exceeds one SQL statement", async () => {
  const { db } = open();
  const refused = await writeOwnerEntry(db, null, {
    kind: "article",
    title: "Large",
    body: `[${"x".repeat(91_000)}](/x)`,
    visibility: "public",
  });
  assert.deepEqual(refused, { error: "edges_too_large" });
  assert.equal((await db.select().from(entries)).length, 0);
});

test("owner API enforces bookmark URL and posted-date rules", async () => {
  const { db } = open();
  assert.deepEqual(
    await writeOwnerEntry(db, null, {
      kind: "bookmark",
      title: "B",
      body: "",
      visibility: "public",
    }),
    { error: "missing_bookmark_url" },
  );
  assert.deepEqual(
    await writeOwnerEntry(db, null, {
      kind: "article",
      title: "A",
      body: "body",
      visibility: "public",
      posted: "2026-02-31",
    }),
    { error: "invalid_posted_date" },
  );
  const bookmark = await writeOwnerEntry(db, null, {
    kind: "bookmark",
    title: "B",
    bookmarkUrl: " https://example.com ",
    body: "",
    visibility: "public",
  });
  assert.ok("id" in bookmark);
  assert.equal(bookmark.bookmarkUrl, "https://example.com");
});
