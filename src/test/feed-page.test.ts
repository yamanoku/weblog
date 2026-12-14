import assert from "node:assert/strict";
import { test } from "vitest";
import { feedNextHref, parseFeedCursor, type FeedCursor } from "../domain/feed-page.ts";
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

test("feed cursors require a paired timestamp and id", () => {
  assert.equal(parseFeedCursor(undefined, undefined), null);
  assert.deepEqual(parseFeedCursor(entry.updatedAt, entry.id), {
    before: entry.updatedAt,
    beforeId: entry.id,
  } satisfies FeedCursor);
  assert.equal(parseFeedCursor(entry.updatedAt, undefined), undefined);
  assert.equal(parseFeedCursor(undefined, entry.id), undefined);
  assert.equal(parseFeedCursor("bad time", entry.id), undefined);
  assert.equal(parseFeedCursor(entry.updatedAt, "not-an-id"), undefined);
});

test("next link uses the last visible row only when an extra row exists", () => {
  assert.equal(feedNextHref("/feed", entry, false), null);
  assert.equal(
    feedNextHref("/feed", entry, true),
    "/feed?before=2026-11-02T00%3A00%3A00.000Z&before_id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  );
});
