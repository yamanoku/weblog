import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { test } from "vitest";
import { ownerToken } from "../db/schema.ts";
import { postEditToken, postReissueToken } from "../http/owner-token.ts";
import { issueOwnerToken, tokenMatches, type TokenDatabase } from "../store/owner-token.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));

function open(): { db: TokenDatabase; sqlite: InstanceType<typeof Database> } {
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
  return { db: drizzle(sqlite) as unknown as TokenDatabase, sqlite };
}

test("the first issue stores one hex hash and returns the token once", async () => {
  const { db } = open();
  const issued = await issueOwnerToken(db, new Date("2026-12-01T00:00:00.000Z"));
  assert.match(issued, /^[A-Za-z0-9_-]{43}$/);
  const rows = await db.select().from(ownerToken);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.hash, createHash("sha256").update(issued).digest("hex"));
  assert.equal(rows[0]?.issuedAt, "2026-12-01T00:00:00.000Z");
  assert.equal(await tokenMatches(rows[0]?.hash ?? "", issued), true);
  const page = await postEditToken(db);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("cache-control"), "no-store");
  const html = await page.text();
  assert.match(html, /WEBLOG_TOKEN/);
  const shown = /<pre>([^<]+)<\/pre>/.exec(html)?.[1] ?? "";
  assert.notEqual(shown, issued);
  assert.equal(await tokenMatches(rows[0]?.hash ?? "", shown), false);
  const after = await db.select().from(ownerToken);
  assert.equal(after.length, 1);
  assert.equal(await tokenMatches(after[0]?.hash ?? "", shown), true);
});

test("reissue replaces the one row and the previous token is refused", async () => {
  const { db } = open();
  const first = await issueOwnerToken(db, new Date("2026-12-01T00:00:00.000Z"));
  const missing = await postReissueToken({ header: () => "" }, db);
  assert.equal(missing.status, 401);
  assert.deepEqual(await missing.json(), { error: "unauthorized" });
  const kept = await db.select().from(ownerToken);
  assert.equal(await tokenMatches(kept[0]?.hash ?? "", first), true);

  const replaced = await postReissueToken({ header: () => `Bearer ${first}` }, db);
  assert.equal(replaced.status, 200);
  assert.equal(replaced.headers.get("cache-control"), "no-store");
  const body = (await replaced.json()) as { token?: string };
  assert.equal(typeof body.token, "string");
  assert.notEqual(body.token, first);
  const rows = await db.select().from(ownerToken);
  assert.equal(rows.length, 1);
  assert.notEqual(rows[0]?.issuedAt, "2026-12-01T00:00:00.000Z");
  assert.equal(await tokenMatches(rows[0]?.hash ?? "", body.token ?? ""), true);
  assert.equal(await tokenMatches(rows[0]?.hash ?? "", first), false);
  const stale = await postReissueToken({ header: () => `Bearer ${first}` }, db);
  assert.equal(stale.status, 401);
});

test("extra token rows collapse to the new hash", async () => {
  const { db, sqlite } = open();
  sqlite.prepare("insert into owner_token (hash, issued_at) values (?, ?)").run("aaa", "t1");
  sqlite.prepare("insert into owner_token (hash, issued_at) values (?, ?)").run("bbb", "t2");
  const issued = await issueOwnerToken(db, new Date("2026-12-02T00:00:00.000Z"));
  const rows = await db.select().from(ownerToken);
  assert.equal(rows.length, 1);
  assert.equal(await tokenMatches(rows[0]?.hash ?? "", issued), true);
});

test("a store failure does not return a token", async () => {
  const broken = {
    select() {
      return {
        from() {
          throw new Error("down");
        },
      };
    },
  } as unknown as TokenDatabase;
  const response = await postEditToken(broken);
  assert.equal(response.status, 503);
  assert.equal(await response.text(), "store_unavailable");
});

test("the my page posts to the browser issuance route", () => {
  const page = readFileSync(join(rootDir, "pages/mypage/index.svelte"), "utf8");
  const edit = readFileSync(join(rootDir, "pages/edit/index.svelte"), "utf8");
  assert.match(page, /method="post"/);
  assert.match(page, /action="\/edit\/tokens"/);
  assert.match(page, /CLI トークンを発行/);
  assert.equal(page.includes("WEBLOG_TOKEN"), false);
  assert.equal(edit.includes("CLI トークン"), false);
  assert.equal(edit.includes("/edit/tokens"), false);
});
