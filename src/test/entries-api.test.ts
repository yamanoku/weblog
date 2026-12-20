import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { test } from "vitest";
import {
  createOwnerEntry,
  deleteOwnerEntry,
  getOwnerEntry,
  listOwnerEntries,
  replaceOwnerEntry,
} from "../http/entries.ts";
import { issueOwnerToken } from "../store/owner-token.ts";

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
function request(db: any, token: string, url: string, body?: unknown) {
  const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
  return { header: (name: string) => headers[name.toLowerCase()], url, json: async () => body };
}

test("entries API requires a Bearer token, not a cookie", async () => {
  const { db } = open();
  const noToken = await getOwnerEntry(
    {
      header: (name) => (name === "cookie" ? "session=owner" : undefined),
      url: "https://weblog.yamanoku.net/entries/x",
      json: async () => null,
    },
    "x",
    db,
  );
  assert.equal(noToken.status, 401);
  assert.deepEqual(await noToken.json(), { error: "unauthorized" });
});

test("entries API creates, gets, replaces kind, filters, and deletes", async () => {
  const { db } = open();
  const token = await issueOwnerToken(db);
  const created = await createOwnerEntry(
    request(db, token, "https://weblog.yamanoku.net/entries", {
      kind: "article",
      title: "API article",
      body: "text",
      visibility: "draft",
    }),
    db,
  );
  assert.equal(created.status, 201);
  const item = (await created.json()) as any;
  assert.equal(item.kind, "article");
  assert.equal(item.visibility, "draft");
  assert.equal(typeof item.updatedAt, "string");
  assert.equal(created.headers.get("cache-control"), "no-store");
  const got = await getOwnerEntry(
    request(db, token, `https://weblog.yamanoku.net/entries/${item.id}`),
    item.id,
    db,
  );
  assert.equal(got.status, 200);
  const readItem = (await got.json()) as any;
  assert.equal(readItem.body, "text");
  assert.equal(readItem.updatedAt, item.updatedAt);
  const replaced = await replaceOwnerEntry(
    request(db, token, `https://weblog.yamanoku.net/entries/${item.id}`, {
      kind: "bookmark",
      title: "API bookmark",
      body: "",
      bookmarkUrl: "https://example.com",
      visibility: "public",
    }),
    item.id,
    db,
  );
  assert.equal(replaced.status, 200);
  const changed = (await replaced.json()) as any;
  assert.equal(changed.id, item.id);
  assert.equal(changed.kind, "bookmark");
  assert.equal(typeof changed.updatedAt, "string");
  const list = await listOwnerEntries(
    request(db, token, "https://weblog.yamanoku.net/entries?kind=bookmark&visibility=public"),
    db,
  );
  assert.equal(((await list.json()) as any).entries.length, 1);
  const deleted = await deleteOwnerEntry(
    request(db, token, `https://weblog.yamanoku.net/entries/${item.id}`),
    item.id,
    db,
  );
  assert.equal(deleted.status, 204);
  const missing = await deleteOwnerEntry(
    request(db, token, `https://weblog.yamanoku.net/entries/${item.id}`),
    item.id,
    db,
  );
  assert.equal(missing.status, 404);
});
