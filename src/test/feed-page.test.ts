import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { test } from "vitest";
import { feedCursorHref, parseFeedCursor } from "../domain/feed-page.ts";
import type { PublicEntryRow } from "../store/entries.ts";

const entry: PublicEntryRow = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  title: "タイトル",
  kind: "article",
  body: "本文",
  bookmarkUrl: null,
  publishedAt: "2026-11-01T00:00:00.000Z",
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-02T00:00:00.000Z",
};

test("feed cursors require one paired timestamp and id", () => {
  assert.equal(parseFeedCursor(undefined, undefined, undefined, undefined), null);
  assert.deepEqual(parseFeedCursor(entry.updatedAt, entry.id, undefined, undefined), {
    direction: "before",
    value: entry.updatedAt,
    id: entry.id,
  });
  assert.deepEqual(parseFeedCursor(undefined, undefined, entry.updatedAt, entry.id), {
    direction: "after",
    value: entry.updatedAt,
    id: entry.id,
  });
  assert.equal(parseFeedCursor(entry.updatedAt, undefined, undefined, undefined), undefined);
  assert.equal(parseFeedCursor(undefined, entry.id, undefined, undefined), undefined);
  assert.equal(parseFeedCursor("bad time", entry.id, undefined, undefined), undefined);
  assert.equal(parseFeedCursor(entry.updatedAt, "not-an-id", undefined, undefined), undefined);
  assert.equal(parseFeedCursor(entry.updatedAt, entry.id, entry.updatedAt, entry.id), undefined);
});

test("each feed card is one link containing its content, including bookmark URL text", () => {
  const page = readFileSync(new URL("../pages/feed.svelte", import.meta.url), "utf8");
  assert.ok(page.includes('<Link class="feed-card__link" href={card.href}>'));
  assert.doesNotMatch(page, /feed-meta|kindLabels/);
  assert.ok(page.includes("<h2>{card.title}</h2>"));
  assert.ok(page.includes("{#if card.bookmarkUrl}<p>{card.bookmarkUrl}</p>"));
  assert.doesNotMatch(page, /<a class="dads-link" href=\{card\.bookmarkUrl\}>/);
});

test("the feed breadcrumb links back to the home page", () => {
  const page = readFileSync(new URL("../pages/feed.svelte", import.meta.url), "utf8");
  assert.match(page, /import Breadcrumb from "\.\.\/ui\/breadcrumb\.svelte"/);
  assert.match(page, /\{ href: "\/", label: "トップ" \}/);
  assert.match(page, /\{ href: "\/feed", label: "フィード", current: true \}/);
  assert.match(page, /<Link[^>]*href="\/"[^>]*>カレンダービューに切り替える<\/Link>/);
});

test("cursor links use the requested direction and visible row", () => {
  assert.equal(
    feedCursorHref("/feed", entry, "before"),
    "/feed?before=2026-11-02T00%3A00%3A00.000Z&before_id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  );
  assert.equal(
    feedCursorHref("/feed", entry, "after"),
    "/feed?after=2026-11-02T00%3A00%3A00.000Z&after_id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  );
  assert.equal(feedCursorHref("/feed", undefined, "before"), null);
});
