import { HTTPException } from "hono/http-exception";
import { deliverableEntries, publicEntries } from "../domain/catalog.ts";
import { cardBodyExcerpt } from "../domain/card-excerpt.ts";
import {
  feedCards,
  feedCursorHref,
  feedPageSize,
  parseFeedCursor,
  parseFeedKind,
  type FeedKind,
} from "../domain/feed-page.ts";
import { defineHandler } from "void";
import { editArticleDatabase } from "../store/edit-article.ts";
import { listPublicFeedPage, type PublicEntryRow } from "../store/entries.ts";
import { readsDevCatalog } from "../store/read-source.ts";

export const loader = defineHandler(async (c) => {
  c.header("cache-control", "no-store");
  const cursor = parseFeedCursor(
    c.req.query("before"),
    c.req.query("before_id"),
    c.req.query("after"),
    c.req.query("after_id"),
  );
  if (cursor === undefined) {
    throw new HTTPException(400, {
      res: new Response("invalid_cursor", {
        status: 400,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      }),
    });
  }
  const selection = parseFeedKind(new URL(c.req.url).searchParams.getAll("kind"));
  const selectedKind: FeedKind | null = selection.status === "kind" ? selection.kind : null;
  if (selection.status === "rejected") {
    return {
      documentTitle: "フィード - weblog.yamanoku.net",
      cards: [],
      nextHref: null,
      previousHref: null,
      selectedKind,
      kindRejected: true,
    };
  }
  let rows: PublicEntryRow[];
  let hasMore: boolean;
  if (readsDevCatalog()) {
    const source = selectedKind === "page" ? publicEntries() : deliverableEntries();
    const all = source
      .map((entry) => ({
        id: entry.id,
        title: entry.title,
        kind: entry.kind,
        body: entry.body,
        bookmarkUrl: entry.bookmarkUrl ?? null,
        publishedAt: entry.publishedAt,
        createdAt: entry.createdAt ?? entry.publishedAt ?? "",
        updatedAt: entry.updatedAt ?? entry.publishedAt ?? "",
      }))
      .filter((entry) =>
        selectedKind === "page"
          ? entry.kind === "page"
          : ["article", "diary", "note", "bookmark"].includes(entry.kind) &&
            (selectedKind === null || entry.kind === selectedKind),
      );
    const remaining = cursor
      ? all.filter((entry) =>
          cursor.direction === "before"
            ? entry.updatedAt < cursor.value ||
              (entry.updatedAt === cursor.value && entry.id < cursor.id)
            : entry.updatedAt > cursor.value ||
              (entry.updatedAt === cursor.value && entry.id > cursor.id),
        )
      : all;
    const ordered = cursor?.direction === "after" ? [...remaining].reverse() : remaining;
    const selected = ordered.slice(0, feedPageSize);
    rows = cursor?.direction === "after" ? selected.reverse() : selected;
    hasMore = ordered.length > feedPageSize;
  } else {
    ({ rows, hasMore } = await listPublicFeedPage(editArticleDatabase(), cursor, selectedKind ?? undefined));
  }
  const cards = feedCards(rows).map((card) => ({
    ...card,
    excerpt: cardBodyExcerpt(card.body, card.kind),
  }));
  const base = `${new URL(c.req.url).origin}/feed`;
  return {
    documentTitle: "フィード - weblog.yamanoku.net",
    cards,
    nextHref:
      cursor?.direction === "after"
        ? feedCursorHref(base, rows.at(-1), "before", selectedKind ?? undefined)
        : feedCursorHref(base, hasMore ? rows.at(-1) : undefined, "before", selectedKind ?? undefined),
    previousHref:
      cursor?.direction === "after"
        ? feedCursorHref(base, hasMore ? rows[0] : undefined, "after", selectedKind ?? undefined)
        : cursor && rows.length > 0
          ? feedCursorHref(base, rows[0], "after", selectedKind ?? undefined)
          : null,
    selectedKind,
    kindRejected: false,
  };
});
