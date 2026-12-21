import type { PublicEntryRow } from "../store/entries.ts";

export const feedPageSize = 10;
export const feedKinds = ["diary", "article", "bookmark", "note", "page"] as const;
export type FeedKind = (typeof feedKinds)[number];
export type FeedKindSelection =
  | { status: "all" }
  | { status: "kind"; kind: FeedKind }
  | { status: "rejected" };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export type FeedCursor = { direction: "before" | "after"; value: string; id: string };

export function parseFeedCursor(
  before: string | undefined,
  beforeId: string | undefined,
  after: string | undefined,
  afterId: string | undefined,
): FeedCursor | null | undefined {
  const hasBefore = before !== undefined || beforeId !== undefined;
  const hasAfter = after !== undefined || afterId !== undefined;
  if (!hasBefore && !hasAfter) return null;
  if (hasBefore === hasAfter) return undefined;
  const direction = hasBefore ? "before" : "after";
  const value = hasBefore ? before : after;
  const id = hasBefore ? beforeId : afterId;
  const validId = id !== undefined && (uuid.test(id) || /^entry-[a-z0-9-]+$/.test(id));
  if (!value || value.length > 40 || /\s/.test(value) || !validId) return undefined;
  return { direction, value, id };
}

export function parseFeedKind(values: string[]): FeedKindSelection {
  if (values.length === 0) return { status: "all" };
  const [kind] = values;
  if (values.length === 1 && kind !== undefined && (feedKinds as readonly string[]).includes(kind))
    return { status: "kind", kind: kind as FeedKind };
  return { status: "rejected" };
}

export function feedCursorHref(
  path: string,
  last: PublicEntryRow | undefined,
  direction: "before" | "after",
  kind?: FeedKind,
): string | null {
  if (!last) return null;
  const query = new URLSearchParams();
  if (kind) query.set("kind", kind);
  query.set(direction, last.updatedAt);
  query.set(`${direction}_id`, last.id);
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
