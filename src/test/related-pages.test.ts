import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { render } from "svelte/server";
import { test } from "vitest";
import RelatedPages from "../ui/related-pages.svelte";
import { catalogEmptyPageLinks, catalogRelatedPages } from "../domain/catalog.ts";
import {
  emptyPageLinks,
  pageLinkTitles,
  relatedPageLinks,
  type RelatedSource,
} from "../domain/related-pages.ts";
import { edges, pastTitles } from "../db/schema.ts";
import { commitEntry, publicComparisonKeyHeld } from "../store/entries.ts";
import { listEmptyPageSources, listRelatedPages } from "../store/related-pages.ts";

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

function source(row: Partial<RelatedSource> & Pick<RelatedSource, "id" | "title">): RelatedSource {
  return {
    body: "",
    viewPath: row.title,
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...row,
  };
}

test("page links skip fences, inline code, tables, external urls, and a line id", () => {
  const titles = pageLinkTitles(
    [
      "[Beta](/Beta)",
      "[Gamma #0123456789abcdef01234567](/Gamma)",
      "[Example](https://example.com/a)",
      "`[Hidden](/Hidden)`",
      "```",
      "[Secret](/Secret)",
      "```",
      "| [Cell](/Cell) |",
      "| --- |",
      "| kept |",
      "![pic](/Pic)",
    ].join("\n"),
  );
  assert.deepEqual(titles, ["Beta", "Gamma"]);
});

test("related pages list the other public entry once, outgoing first", () => {
  const alpha = source({
    id: "alpha",
    title: "Alpha",
    body: "[Beta](/Beta)\n[Gamma](/Gamma)\n[Beta](/Beta)\n[Alpha](/Alpha)\n[Missing](/Missing)",
    updatedAt: "2026-11-01T00:00:00.000Z",
  });
  const beta = source({
    id: "beta",
    title: "Beta",
    body: "[Alpha](/Alpha)",
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
  const gamma = source({
    id: "gamma",
    title: "Gamma",
    body: "no link",
    updatedAt: "2026-06-01T00:00:00.000Z",
  });
  const delta = source({
    id: "delta",
    title: "Delta",
    body: "[Alpha](/Alpha)",
    updatedAt: "2026-12-01T00:00:00.000Z",
  });
  const epsilon = source({
    id: "epsilon",
    title: "Epsilon",
    body: "[Alpha](/Alpha)",
    updatedAt: "2026-02-01T00:00:00.000Z",
  });
  const rows = [alpha, beta, gamma, delta, epsilon];
  const byTitle = new Map(rows.map((row) => [row.title, row]));
  const links = relatedPageLinks(alpha, (title) => byTitle.get(title) ?? null, rows);
  assert.deepEqual(
    links.map((link) => [link.id, link.href, link.text]),
    [
      ["beta", "/Beta", "Beta"],
      ["gamma", "/Gamma", "Gamma"],
      ["delta", "/Delta", "Delta"],
      ["epsilon", "/Epsilon", "Epsilon"],
    ],
  );
});

test("a bookmark related page stays on this host", () => {
  const page = source({ id: "page", title: "Page", body: "[Save](/Save)", viewPath: "Page" });
  const save = source({ id: "save", title: "Save", body: "", viewPath: null });
  const links = relatedPageLinks(page, (title) => (title === "Save" ? save : null), [save]);
  assert.deepEqual(links, [{ id: "save", href: "/Save", text: "Save" }]);
});

test("two public rows with one title are not a related page", () => {
  const host = source({ id: "host", title: "Host", body: "[Twin](/Twin)" });
  const twins = [source({ id: "twin-a", title: "Twin" }), source({ id: "twin-b", title: "Twin" })];
  const links = relatedPageLinks(host, () => null, twins);
  assert.deepEqual(links, []);
});

test("stored rows list both directions and a past title", async () => {
  const sqlite = applyShippedMigrations();
  const database = drizzle(sqlite);
  const rows = [
    ["alpha", "Alpha", "[Beta](/Beta)\n[Gamma](/Gamma)", "2026-11-01T00:00:00.000Z"],
    ["beta", "Beta", "[Alpha](/Alpha)", "2026-01-01T00:00:00.000Z"],
    ["gamma", "Gamma", "plain", "2026-06-01T00:00:00.000Z"],
    ["delta", "Delta", "[Alpha](/Alpha)", "2026-12-01T00:00:00.000Z"],
    ["secret", "Secret", "outside", "2026-03-01T00:00:00.000Z"],
    ["renamed", "New", "kept", "2026-04-01T00:00:00.000Z"],
    ["linker", "Linker", "[Old](/Old)", "2026-05-01T00:00:00.000Z"],
  ] as const;
  for (const [id, title, body, updatedAt] of rows) {
    await commitEntry(database, {
      id,
      kind: "page",
      title,
      body,
      visibility: "public",
      createdAt: updatedAt,
      updatedAt,
      viewPath: title,
    });
  }
  await commitEntry(database, {
    id: "draft",
    kind: "page",
    title: "Draft",
    body: "[Alpha](/Alpha)",
    visibility: "draft",
    createdAt: "2026-07-01T00:00:00.000Z",
    updatedAt: "2026-07-01T00:00:00.000Z",
    viewPath: "Draft",
  });
  await database.insert(pastTitles).values({
    entryId: "renamed",
    title: "Old",
    recordedAt: "2026-04-01T00:00:00.000Z",
  });
  const alpha = await listRelatedPages(database, {
    id: "alpha",
    title: "Alpha",
    body: "[Beta](/Beta)\n[Gamma](/Gamma)\n```\n[Secret](/Secret)\n```",
  });
  assert.deepEqual(
    alpha.map((link) => link.text),
    ["Beta", "Gamma", "Delta"],
  );
  const linker = await listRelatedPages(database, {
    id: "linker",
    title: "Linker",
    body: "[Old](/Old)",
  });
  assert.deepEqual(linker, [{ id: "renamed", href: "/New", text: "New" }]);
  sqlite.close();
});

test("an empty page lists each public source once, newest first", () => {
  const links = emptyPageLinks([
    source({
      id: "older",
      title: "Older",
      viewPath: "Older",
      updatedAt: "2026-01-01T00:00:00.000Z",
    }),
    source({ id: "newer", title: "Newer", viewPath: null, updatedAt: "2026-06-01T00:00:00.000Z" }),
    source({ id: "newer", title: "Newer", viewPath: null, updatedAt: "2026-06-01T00:00:00.000Z" }),
    source({ id: "tie-a", title: "", viewPath: "Tie", updatedAt: "2026-06-01T00:00:00.000Z" }),
  ]);
  assert.deepEqual(
    links.map((link) => link.id),
    ["tie-a", "newer", "older"],
  );
  assert.equal(links[1]?.href, "/Newer");
  assert.equal(links[0]?.text, "https://weblog.yamanoku.net/e/tie-a");
});

test("stored edges for a missing title list public sources and skip a draft", async () => {
  const sqlite = applyShippedMigrations();
  const database = drizzle(sqlite);
  await commitEntry(database, {
    id: "alpha",
    kind: "page",
    title: "Alpha",
    body: "[Luma Note](/Luma_Note)",
    visibility: "public",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    viewPath: "Alpha",
  });
  await commitEntry(database, {
    id: "beta",
    kind: "page",
    title: "Beta",
    body: "[Luma Note](/Luma_Note)",
    visibility: "public",
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
    viewPath: "Beta",
  });
  await commitEntry(database, {
    id: "draft",
    kind: "page",
    title: "Draft",
    body: "[Luma Note](/Luma_Note)",
    visibility: "draft",
    createdAt: "2026-07-01T00:00:00.000Z",
    updatedAt: "2026-07-01T00:00:00.000Z",
    viewPath: null,
  });
  await database.insert(edges).values([
    { sourceId: "alpha", writtenTitle: "Luma Note", targetId: null },
    { sourceId: "alpha", writtenTitle: "Luma Note", targetId: null },
    { sourceId: "beta", writtenTitle: "Luma Note", targetId: null },
    { sourceId: "draft", writtenTitle: "Luma Note", targetId: null },
  ]);
  const links = await listEmptyPageSources(database, "Luma_Note");
  assert.deepEqual(
    links.map((link) => [link.text, link.href]),
    [
      ["Beta", "/Beta"],
      ["Alpha", "/Alpha"],
    ],
  );
  assert.deepEqual(await listEmptyPageSources(database, "Nobody"), []);
  assert.equal(await publicComparisonKeyHeld(database, "Luma_Note"), false);
  assert.equal(await publicComparisonKeyHeld(database, "Alpha"), true);
  sqlite.close();
});

test("the sample catalog opens a missing title from morning-note", () => {
  const links = catalogEmptyPageLinks("missing-title");
  assert.deepEqual(
    links.map((link) => link.text),
    ["morning-note"],
  );
  assert.equal(links[0]?.href, "/morning-note");
  assert.deepEqual(catalogEmptyPageLinks("nobody-wrote-this"), []);
  const loader = readFileSync(join(rootDir, "pages/[title].server.ts"), "utf8");
  assert.match(loader, /return emptyTitlePage\(c, title, owner, hostRole, related\)/);
  const page = readFileSync(join(rootDir, "pages/[title].svelte"), "utf8");
  assert.match(page, /label: "トップ"/);
  assert.match(page, /label: requestedTitle, current: true/);
  assert.match(page, /encodeURIComponent\(requestedTitle\)/);
  assert.equal(loader.includes("missingTitleResponse"), false);
});

test("the sample catalog links articles to each other and the entry pages render the list", () => {
  const links = catalogRelatedPages({
    id: "entry-article-20261121",
    title: "見出しはページに一つ",
    body: "[morning-note](/morning-note)",
  });
  assert.equal(
    links.some((link) => link.text === "morning-note" && link.href === "/morning-note"),
    true,
  );
  assert.equal(
    links.some((link) => link.id === "entry-article-20261121"),
    false,
  );
  const title = readFileSync(join(rootDir, "pages/[title].svelte"), "utf8");
  const canonical = readFileSync(join(rootDir, "pages/e/[id].svelte"), "utf8");
  const section = readFileSync(join(rootDir, "ui/related-pages.svelte"), "utf8");
  assert.match(title, /<RelatedPages links=\{related\} \/>/);
  assert.match(canonical, /<RelatedPages links=\{related\} \/>/);
  assert.match(section, /関連ページ/);
  assert.match(section, /id="related-pages-list"/);
  assert.match(section, /page-list/);
  assert.equal(section.includes("dads-"), false);
  assert.match(section, /links\.slice\(0, visibleLimit\)/);
  assert.equal(section.includes("until-found"), false);
  assert.equal(section.includes("onbeforematch"), false);
  assert.match(section, /残り\{restCount\}件を表示/);
  assert.match(section, /aria-disabled=\{expanded \? "true" : undefined\}/);
  const home = readFileSync(join(rootDir, "pages/index.svelte"), "utf8");
  assert.equal(home.includes("関連ページ"), false);
});

function relatedLink(index: number) {
  return { id: `id-${index}`, href: `/Page-${index}`, text: `Page ${index}` };
}

test("related pages show at most 10 links until the rest button is present in the html", () => {
  const ten = render(RelatedPages, {
    props: { links: Array.from({ length: 10 }, (_, index) => relatedLink(index + 1)) },
  });
  assert.equal(ten.body.includes("関連ページ"), true);
  assert.equal(ten.body.includes("hidden"), false);
  assert.equal(ten.body.includes("件を表示"), false);
  assert.equal((ten.body.match(/href="\/Page-/g) ?? []).length, 10);

  const twelve = render(RelatedPages, {
    props: { links: Array.from({ length: 12 }, (_, index) => relatedLink(index + 1)) },
  });
  assert.equal((twelve.body.match(/href="\/Page-/g) ?? []).length, 10);
  assert.equal(twelve.body.includes('href="/Page-11"'), false);
  assert.equal(twelve.body.includes('href="/Page-12"'), false);
  assert.equal(twelve.body.includes("hidden"), false);
  assert.match(twelve.body, /残り2件を表示/);
  assert.match(twelve.body, /aria-expanded="false"/);
  assert.match(twelve.body, /aria-controls="related-pages-list"/);
  assert.equal(twelve.body.includes("aria-disabled"), false);
});
