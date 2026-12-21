import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { test } from "vitest";
import { commitEntry, listPublicFeedPage } from "../store/entries.ts";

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
  return sqlite;
}

test("a kind page of the public feed stays inside that kind, including a page with no published time", async () => {
  const sqlite = applyShippedMigrations();
  const database = drizzle(sqlite);
  await commitEntry(database, {
    id: "00000000-0000-4000-8000-000000000001",
    kind: "article",
    title: "Article",
    body: "article",
    visibility: "public",
    publishedAt: "2026-11-02T00:00:00.000Z",
    createdAt: "2026-11-02T00:00:00.000Z",
    updatedAt: "2026-11-03T00:00:00.000Z",
  });
  await commitEntry(database, {
    id: "00000000-0000-4000-8000-000000000002",
    kind: "page",
    title: "Page",
    body: "page",
    visibility: "public",
    publishedAt: null,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-04T00:00:00.000Z",
  });
  await commitEntry(database, {
    id: "00000000-0000-4000-8000-000000000003",
    kind: "page",
    title: "Draft page",
    body: "draft",
    visibility: "draft",
    publishedAt: null,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-05T00:00:00.000Z",
  });
  const all = await listPublicFeedPage(database, null);
  assert.deepEqual(
    all.rows.map((row) => row.kind),
    ["article"],
  );
  const pages = await listPublicFeedPage(database, null, "page");
  assert.deepEqual(
    pages.rows.map((row) => row.id),
    ["00000000-0000-4000-8000-000000000002"],
  );
  const articles = await listPublicFeedPage(database, null, "article");
  assert.deepEqual(
    articles.rows.map((row) => row.id),
    ["00000000-0000-4000-8000-000000000001"],
  );
});
