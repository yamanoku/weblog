import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { test } from "vitest";
import { eq } from "void/db";
import { entries } from "../db/schema.ts";
import { dayDiaryBody, tokyoDateOfInstant } from "../domain/day-diary.ts";
import { commitEntry, listSameDayLinks } from "../store/entries.ts";
import { submitReplyFromEdit, submitNoteFromEdit } from "../store/edit-note.ts";
import { submitBookmarkFromEdit } from "../store/edit-bookmark.ts";
import { deleteArticleFromEdit, submitArticleFromEdit, submitDiaryFromEdit, updateArticleFromEdit } from "../store/edit-article.ts";
import { listRelatedPages } from "../store/related-pages.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));

function applyShippedMigrations() {
  const directory = join(rootDir, "db/migrations");
  const files = readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const sqlite = new Database(":memory:");
  for (const name of files) {
    const statements = readFileSync(join(directory, name), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0);
    for (const statement of statements) sqlite.exec(statement);
  }
  return drizzle(sqlite);
}

test("a generated diary body is one same-day link per line", () => {
  assert.equal(tokyoDateOfInstant("2026-11-25T15:00:00.000Z"), "2026-11-26");
  assert.equal(tokyoDateOfInstant("2026-11-26T15:00:00.000Z"), "2026-11-27");
  assert.equal(
    dayDiaryBody([
      { id: "a", href: "/Alpha", text: "A]lpha\n" },
      { id: "b", href: "/e/b", text: "https://weblog.yamanoku.net/e/b" },
    ]),
    "[A lpha ](/Alpha)\n[https://weblog.yamanoku.net/e/b](/e/b)",
  );
});

test("a public article creates that Tokyo date's diary, and a later entry extends the links", async () => {
  const database = applyShippedMigrations();
  const article = await submitArticleFromEdit(database, {
    title: "Alpha",
    body: "text",
    visibility: "public",
    posted: "2026-11-26",
  });
  assert.equal("error" in article, false);
  if ("error" in article) return;
  const diaries = await database.select().from(entries).where(eq(entries.kind, "diary"));
  assert.equal(diaries.length, 1);
  const diary = diaries[0];
  assert.ok(diary);
  assert.equal(diary.title, "2026-11-26");
  assert.equal(diary.visibility, "public");
  assert.equal(diary.viewPath, "2026-11-26");
  assert.equal(diary.cosensePageId, null);
  assert.equal(diary.body, "[Alpha](/Alpha)");
  assert.notEqual(diary.createdAt, article.createdAt);

  const sameDay = await listSameDayLinks(database, "2026-11-26");
  assert.deepEqual(
    sameDay.map((link) => link.text),
    ["Alpha"],
  );
  const related = await listRelatedPages(database, {
    id: diary.id,
    title: diary.title,
    body: diary.body,
  });
  assert.deepEqual(
    related.map((link) => link.text),
    ["Alpha"],
  );

  const bookmark = await submitBookmarkFromEdit(database, {
    title: "Beta",
    body: "",
    bookmarkUrl: "https://example.com/beta",
    visibility: "public",
    posted: "2026-11-26",
  });
  assert.equal("error" in bookmark, false);
  const updated = await database.select().from(entries).where(eq(entries.id, diary.id));
  const links = await listSameDayLinks(database, "2026-11-26");
  assert.equal(updated[0]?.title, "2026-11-26");
  assert.equal(updated[0]?.publishedAt, diary.publishedAt);
  assert.equal(updated[0]?.body, dayDiaryBody(links));
  assert.deepEqual(
    links.map((link) => link.text).sort(),
    ["Alpha", "Beta"],
  );
  const fromAlpha = await listRelatedPages(database, {
    id: article.id,
    title: article.title,
    body: article.body,
  });
  assert.equal(
    fromAlpha.some((link) => link.href === "/2026-11-26"),
    true,
  );
});

test("a changed diary body stays, a draft does not create one, and a draft diary blocks another", async () => {
  const database = applyShippedMigrations();
  const kept = await submitDiaryFromEdit(database, {
    title: "2026-11-26",
    body: "written by hand",
    visibility: "public",
  });
  assert.equal("error" in kept, false);
  await submitArticleFromEdit(database, {
    title: "Alpha",
    body: "text",
    visibility: "public",
    posted: "2026-11-26",
  });
  const diaries = await database.select().from(entries).where(eq(entries.kind, "diary"));
  assert.equal(diaries.length, 1);
  assert.equal(diaries[0]?.body, "written by hand");

  const drafted = applyShippedMigrations();
  await submitArticleFromEdit(drafted, {
    title: "Hidden",
    body: "",
    visibility: "draft",
    posted: "2026-11-27",
  });
  assert.equal((await drafted.select().from(entries).where(eq(entries.kind, "diary"))).length, 0);

  const blocked = applyShippedMigrations();
  await commitEntry(blocked, {
    id: "draft-day",
    kind: "diary",
    title: "2026-11-28",
    body: "",
    visibility: "draft",
    createdAt: "2026-11-28T00:00:00.000Z",
    updatedAt: "2026-11-28T00:00:00.000Z",
  });
  await submitArticleFromEdit(blocked, {
    title: "Alpha",
    body: "text",
    visibility: "public",
    posted: "2026-11-28",
  });
  const rows = await blocked.select().from(entries).where(eq(entries.kind, "diary"));
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.visibility, "draft");
  assert.equal(rows[0]?.body, "");
});

test("removing one same-day entry refreshes the list, and the last link stays when the list would be empty", async () => {
  const database = applyShippedMigrations();
  const alpha = await submitArticleFromEdit(database, {
    title: "Alpha",
    body: "text",
    visibility: "public",
    posted: "2026-12-01",
  });
  await submitArticleFromEdit(database, {
    title: "Beta",
    body: "text",
    visibility: "public",
    posted: "2026-12-01",
  });
  assert.equal("error" in alpha, false);
  if ("error" in alpha) return;
  await deleteArticleFromEdit(database, alpha.id, "2026-12-02T00:00:00.000Z");
  const diaries = await database.select().from(entries).where(eq(entries.kind, "diary"));
  assert.equal(diaries[0]?.body, "[Beta](/Beta)");

  const alone = applyShippedMigrations();
  const only = await submitArticleFromEdit(alone, {
    title: "Only",
    body: "text",
    visibility: "public",
    posted: "2026-12-02",
  });
  assert.equal("error" in only, false);
  if ("error" in only) return;
  await updateArticleFromEdit(alone, only.id, {
    title: "Only",
    body: "text",
    visibility: "draft",
  });
  const left = await alone.select().from(entries).where(eq(entries.kind, "diary"));
  assert.equal(left[0]?.body, "[Only](/Only)");
  assert.equal(left[0]?.visibility, "public");
});

test("a public note does not create a diary or join the same-day list", async () => {
  const database = applyShippedMigrations();
  const article = await submitArticleFromEdit(database, {
    title: "Alpha",
    body: "text",
    visibility: "public",
    posted: "2026-11-26",
  });
  assert.equal("error" in article, false);
  const before = await database.select().from(entries).where(eq(entries.kind, "diary"));
  assert.equal(before.length, 1);
  const diary = before[0];
  assert.ok(diary);

  const note = await submitNoteFromEdit(database, "morning");
  assert.equal("id" in note, true);
  if (!("id" in note)) return;
  const diaries = await database.select().from(entries).where(eq(entries.kind, "diary"));
  assert.equal(diaries.length, 1);
  assert.equal(diaries[0]?.body, diary.body);
  assert.equal(diaries[0]?.updatedAt, diary.updatedAt);
  const links = await listSameDayLinks(database, "2026-11-26");
  assert.equal(
    links.some((link) => link.id === note.id),
    false,
  );

  const reply = await submitReplyFromEdit(database, "later", note.id);
  assert.equal("id" in reply, true);
  const reread = await database.select().from(entries).where(eq(entries.id, diary.id));
  assert.equal(reread[0]?.body, diary.body);

  const alone = applyShippedMigrations();
  const only = await submitNoteFromEdit(alone, "only note");
  assert.equal("id" in only, true);
  assert.equal((await alone.select().from(entries).where(eq(entries.kind, "diary"))).length, 0);
});

test("an empty public article and a Cosense row do not create a diary", async () => {
  const database = applyShippedMigrations();
  const refused = await submitArticleFromEdit(database, {
    title: "Nope",
    body: "",
    visibility: "public",
  });
  assert.deepEqual(refused, { error: "empty_body" });
  assert.equal((await database.select().from(entries)).length, 0);

  await commitEntry(database, {
    id: "imported",
    kind: "article",
    title: "Imported",
    body: "from cosense",
    visibility: "public",
    publishedAt: "2026-11-26T00:00:00.000Z",
    createdAt: "2026-11-25T15:00:00.000Z",
    updatedAt: "2026-11-26T00:00:00.000Z",
    viewPath: "Imported",
    cosensePageId: "page-imported",
  });
  const updated = await updateArticleFromEdit(database, "imported", {
    title: "Imported",
    body: "still imported",
    visibility: "public",
  });
  assert.equal("entry" in updated, true);
  assert.equal((await database.select().from(entries).where(eq(entries.kind, "diary"))).length, 0);
});
