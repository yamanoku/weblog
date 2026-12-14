import type { PublicEntryRow } from "../store/entries.ts";

export const feedPageSize = 10;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export type FeedCursor = { before: string; beforeId: string };

export function parseFeedCursor(
  before: string | undefined,
  beforeId: string | undefined,
): FeedCursor | null | undefined {
  if (before === undefined && beforeId === undefined) return null;
  const validId =
    beforeId !== undefined && (uuid.test(beforeId) || /^entry-[a-z0-9-]+$/.test(beforeId));
  if (!before || before.length > 40 || /\s/.test(before) || !validId) return undefined;
  return { before, beforeId };
}

export function feedNextHref(
  path: string,
  last: PublicEntryRow | undefined,
  hasMore: boolean,
): string | null {
  if (!last || !hasMore) return null;
  const query = new URLSearchParams({ before: last.updatedAt, before_id: last.id });
  return `${path}?${query.toString()}`;
}

export function feedCards(rows: PublicEntryRow[]) {
  return rows.map((entry) => ({
    id: entry.id,
    href: `/e/${encodeURIComponent(entry.id)}`,
    title: entry.title || `https://weblog.yamanoku.net/e/${entry.id}`,
    kind: entry.kind,
    updatedAt: entry.updatedAt,
    body: entry.body,
    bookmarkUrl: entry.kind === "bookmark" ? entry.bookmarkUrl : null,
  }));
}
