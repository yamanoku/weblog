import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { test } from "vitest";
import { isReservedTitle } from "../domain/catalog.ts";
import {
  matchingTitleRows,
  searchEntryHref,
  titleSearchItems,
  titleSearchPage,
  titleSearchPageCount,
  titleSearchPageSize,
  titleSearchResultsHref,
  titleSearchSlice,
  titleSearchSuggestionLimit,
  type TitleSearchSource,
} from "../domain/title-search.ts";
import { titleSearchTerm } from "../domain/title-search-term.ts";
import { allowSearchRead, clearReadBudget, searchReadLimit } from "../domain/read-budget.ts";
import { searchPublicTitles } from "../store/title-search.ts";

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
  return { sqlite, database: drizzle(sqlite) };
}

function row(
  partial: Partial<TitleSearchSource> & Pick<TitleSearchSource, "id" | "title">,
): TitleSearchSource {
  return {
    kind: "article",
    visibility: "public",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

test("a title fragment trims, caps at 200 scalar values, and rejects whitespace", () => {
  assert.equal(titleSearchTerm("  デザイン  "), "デザイン");
  assert.equal(titleSearchTerm("   "), null);
  assert.equal(titleSearchTerm(""), null);
  assert.equal(titleSearchTerm(undefined), null);
  assert.equal(titleSearchTerm(`x${"あ".repeat(250)}`)?.length, 200);
  assert.equal(titleSearchPage(undefined), 1);
  assert.equal(titleSearchPage("0"), 1);
  assert.equal(titleSearchPage("2"), 2);
  assert.equal(titleSearchPage("nope"), 1);
});

test("title search matches public titles only, in updated order, and pages them", () => {
  const rows = [
    row({
      id: "draft",
      title: "デザイン下書き",
      visibility: "draft",
      updatedAt: "2026-06-01T00:00:00.000Z",
    }),
    row({
      id: "reply",
      title: "デザイン返信",
      kind: "note",
      inReplyToId: "parent",
      updatedAt: "2026-06-01T00:00:00.000Z",
    }),
    row({
      id: "page",
      title: "デザインページ",
      kind: "page",
      updatedAt: "2026-06-01T00:00:00.000Z",
    }),
    row({ id: "body", title: "本文だけ", kind: "article", updatedAt: "2026-06-01T00:00:00.000Z" }),
    row({ id: "old", title: "デザイン旧", kind: "diary", updatedAt: "2026-01-01T00:00:00.000Z" }),
    row({
      id: "new",
      title: "新しいデザイン",
      kind: "bookmark",
      updatedAt: "2026-05-01T00:00:00.000Z",
    }),
    row({ id: "note", title: "デザインメモ", kind: "note", updatedAt: "2026-04-01T00:00:00.000Z" }),
    row({ id: "case", title: "FooBar", updatedAt: "2026-03-01T00:00:00.000Z" }),
    row({ id: "space", title: "Foo Bar baz", updatedAt: "2026-02-01T00:00:00.000Z" }),
  ];
  assert.deepEqual(
    matchingTitleRows(rows, "デザイン").map((entry) => entry.id),
    ["new", "note", "old"],
  );
  assert.deepEqual(
    matchingTitleRows(rows, "foo").map((entry) => entry.id),
    [],
  );
  assert.deepEqual(
    matchingTitleRows(rows, "Foo").map((entry) => entry.id),
    ["case", "space"],
  );
  assert.deepEqual(
    matchingTitleRows(rows, "Foo Bar").map((entry) => entry.id),
    ["space"],
  );
  assert.deepEqual(
    matchingTitleRows(rows, "Foo  Bar").map((entry) => entry.id),
    [],
  );
  const paged = titleSearchSlice(rows, "デザイン", 2, 0);
  assert.equal(paged.total, 3);
  assert.deepEqual(
    paged.rows.map((entry) => entry.id),
    ["new", "note"],
  );
  assert.equal(titleSearchPageCount(0, titleSearchPageSize), 0);
  assert.equal(titleSearchPageCount(51, titleSearchPageSize), 2);
  assert.equal(titleSearchSuggestionLimit, 8);
});

test("a search hit links to the view path, or the canonical URL when the path is reserved", () => {
  assert.equal(isReservedTitle("search"), true);
  assert.equal(searchEntryHref({ id: "a", viewPath: "Alpha" }), "/Alpha");
  assert.equal(searchEntryHref({ id: "b", viewPath: "a b" }), "/a%20b");
  assert.equal(searchEntryHref({ id: "c", viewPath: null }), "/e/c");
  assert.equal(searchEntryHref({ id: "d", viewPath: "search" }), "/e/d");
  assert.equal(
    titleSearchResultsHref("デザイン", 1),
    "/search?q=%E3%83%87%E3%82%B6%E3%82%A4%E3%83%B3",
  );
  assert.equal(
    titleSearchResultsHref("デザイン", 2),
    "/search?q=%E3%83%87%E3%82%B6%E3%82%A4%E3%83%B3&page=2",
  );
  assert.deepEqual(titleSearchItems([row({ id: "a", title: "Alpha", viewPath: "Alpha" })]), [
    { title: "Alpha", href: "/Alpha" },
  ]);
});

test("the title index answers a fragment without reading the body", async () => {
  const { sqlite, database } = applyShippedMigrations();
  const indexSql = sqlite
    .prepare<[string], { sql: string }>("SELECT sql FROM sqlite_master WHERE name = ?")
    .get("entries_search_title");
  assert.match(indexSql?.sql ?? "", /entries_search_title/);
  assert.match(indexSql?.sql ?? "", /`in_reply_to_id` IS NULL/);
  assert.equal(indexSql?.sql.includes("body"), false);

  const insert = sqlite.prepare(
    `INSERT INTO entries (id, kind, title, body, visibility, updated_at, created_at, published_at, view_path, in_reply_to_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  insert.run(
    "draft",
    "article",
    "デザイン下書き",
    "body",
    "draft",
    "2026-06-01T00:00:00.000Z",
    "2026-06-01T00:00:00.000Z",
    null,
    null,
    null,
  );
  insert.run(
    "reply",
    "note",
    "デザイン返信",
    "body",
    "public",
    "2026-06-01T00:00:00.000Z",
    "2026-06-01T00:00:00.000Z",
    "2026-06-01T00:00:00.000Z",
    "reply",
    "parent",
  );
  insert.run(
    "page",
    "page",
    "デザインページ",
    "body",
    "public",
    "2026-06-01T00:00:00.000Z",
    "2026-06-01T00:00:00.000Z",
    "2026-06-01T00:00:00.000Z",
    "page-title",
    null,
  );
  insert.run(
    "body",
    "article",
    "本文だけ",
    "デザイン本文",
    "public",
    "2026-03-01T00:00:00.000Z",
    "2026-03-01T00:00:00.000Z",
    "2026-03-01T00:00:00.000Z",
    "body-title",
    null,
  );
  insert.run(
    "new",
    "bookmark",
    "新しいデザイン",
    "x".repeat(200_000),
    "public",
    "2026-05-01T00:00:00.000Z",
    "2026-05-01T00:00:00.000Z",
    "2026-05-01T00:00:00.000Z",
    "new-title",
    null,
  );
  insert.run(
    "old",
    "diary",
    "デザイン旧",
    "body",
    "public",
    "2026-01-01T00:00:00.000Z",
    "2026-01-01T00:00:00.000Z",
    "2026-01-01T00:00:00.000Z",
    "old-title",
    null,
  );

  const found = await searchPublicTitles(database, "デザイン", 8, 0);
  assert.equal(found.total, 2);
  assert.deepEqual(
    found.rows.map((entry) => entry.id),
    ["new", "old"],
  );
  assert.equal("body" in found.rows[0], false);

  const plan = sqlite
    .prepare(
      `EXPLAIN QUERY PLAN SELECT id, title, kind, visibility, view_path, updated_at, in_reply_to_id
       FROM entries
       WHERE visibility = 'public'
         AND kind IN ('article', 'diary', 'note', 'bookmark')
         AND in_reply_to_id IS NULL
         AND instr(title, ?) > 0
       ORDER BY updated_at DESC, id DESC
       LIMIT 8`,
    )
    .all("デザイン") as { detail: string }[];
  const detail = plan.map((line) => line.detail).join("\n");
  assert.match(detail, /USING (COVERING )?INDEX entries_search_title/);
});

test("the header form and the results page follow the title-search contract", () => {
  const layout = readFileSync(join(rootDir, "pages/layout.svelte"), "utf8");
  const form = readFileSync(join(rootDir, "ui/title-search.svelte"), "utf8");
  const page = readFileSync(join(rootDir, "pages/search/index.svelte"), "utf8");
  const suggest = readFileSync(join(rootDir, "routes/search/suggest.ts"), "utf8");
  assert.match(layout, /TitleSearch/);
  assert.match(form, /dads-search-box/);
  assert.match(form, /action="\/search"/);
  assert.match(form, /method="get"/);
  assert.match(form, /class="site-search-icon" type="submit"/);
  assert.match(form, />検索</);
  assert.equal(form.includes("dads-button"), false);
  assert.match(form, /\/search\/suggest/);
  assert.match(form, /isComposing/);
  assert.match(form, /keyCode === 229/);
  assert.match(page, /一致するタイトルはありません/);
  assert.match(page, /次の結果/);
  assert.match(page, /前の結果/);
  assert.match(suggest, /titleSearchTerm/);
  assert.match(suggest, /loadTitleSearch\(term, titleSearchSuggestionLimit, 0, false\)/);
  const siteCss = readFileSync(join(rootDir, "styles/site.css"), "utf8");
  const publicCss = readFileSync(join(rootDir, "styles/public.css"), "utf8");
  assert.match(siteCss, /@media \(hover: hover\) \{[\s\S]*\.site-suggest \[role="option"\]:hover/);
  assert.match(
    publicCss,
    /@media \(hover: hover\) \{[\s\S]*\.reading \.site-suggest \[role="option"\]:hover/,
  );
  assert.match(
    readFileSync(join(rootDir, "pages/search/index.server.ts"), "utf8"),
    /too_many_requests/,
  );
});

test("a search read stops after the isolate limit", () => {
  clearReadBudget();
  const now = 1_700_000_000_000;
  for (let index = 0; index < searchReadLimit; index += 1) {
    assert.equal(allowSearchRead("203.0.113.5", now + index), true);
  }
  assert.equal(allowSearchRead("203.0.113.5", now + searchReadLimit), false);
  assert.equal(allowSearchRead("203.0.113.6", now + searchReadLimit), true);
  assert.equal(allowSearchRead("203.0.113.5", now + 60_000), true);
});
