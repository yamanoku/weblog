import { HTTPException } from "hono/http-exception";
import { deliverableEntries } from "../domain/catalog.ts";
import { cardBodyExcerpt } from "../domain/card-excerpt.ts";
import { feedCards, feedNextHref, feedPageSize, parseFeedCursor } from "../domain/feed-page.ts";
import { defineHandler } from "void";
import { editArticleDatabase } from "../store/edit-article.ts";
import { listPublicFeedPage, type PublicEntryRow } from "../store/entries.ts";
import { readsDevCatalog } from "../store/read-source.ts";

export const loader = defineHandler(async (c) => {
  c.header("cache-control", "no-store");
  const cursor = parseFeedCursor(c.req.query("before"), c.req.query("before_id"));
  if (cursor === undefined) {
    throw new HTTPException(400, {
      res: new Response("invalid_cursor", {
        status: 400,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      }),
    });
  }
  let rows: PublicEntryRow[];
  let hasMore: boolean;
  if (readsDevCatalog()) {
    const all = deliverableEntries()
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
      .filter(
        (entry) => !entry.kind || ["article", "diary", "note", "bookmark"].includes(entry.kind),
      );
    const remaining = cursor
      ? all.filter(
          (entry) =>
            entry.updatedAt < cursor.before ||
            (entry.updatedAt === cursor.before && entry.id < cursor.beforeId),
        )
      : all;
    rows = remaining.slice(0, feedPageSize);
    hasMore = remaining.length > feedPageSize;
  } else {
    ({ rows, hasMore } = await listPublicFeedPage(editArticleDatabase(), cursor));
  }
  const cards = feedCards(rows).map((card) => ({
    ...card,
    excerpt: cardBodyExcerpt(card.body, card.kind),
  }));
  return {
    documentTitle: "フィード - weblog.yamanoku.net",
    cards,
    nextHref: feedNextHref(`${new URL(c.req.url).origin}/feed`, rows.at(-1), hasMore),
  };
});
