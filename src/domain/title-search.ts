import { isReservedTitle } from "./catalog.ts";
import { titleSearchTerm, titleSearchTermLimit } from "./title-search-term.ts";

export { titleSearchTerm, titleSearchTermLimit };

export const titleSearchSuggestionLimit = 8;
export const titleSearchPageSize = 50;

const searchKinds = new Set(["article", "diary", "note", "bookmark"]);

export type TitleSearchSource = {
  id: string;
  title: string;
  kind: string;
  visibility: string;
  viewPath?: string | null;
  updatedAt?: string | null;
  publishedAt?: string | null;
  inReplyToId?: string | null;
};

export type TitleSearchItem = {
  title: string;
  href: string;
};

// A missing or non-numeric page is the first page.
export function titleSearchPage(raw: string | null | undefined): number {
  if (raw == null || raw === "") return 1;
  if (!/^[1-9]\d*$/.test(raw)) return 1;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value > 1_000_000) return 1;
  return value;
}

export function titleSearchPageCount(total: number, size: number): number {
  if (total <= 0) return 0;
  return Math.ceil(total / size);
}

export function searchEntryHref(entry: { id: string; viewPath?: string | null }): string {
  const path = entry.viewPath ?? "";
  if (path.length === 0 || isReservedTitle(path)) return `/e/${entry.id}`;
  return `/${encodeURIComponent(path)}`;
}

export function titleSearchResultsHref(term: string, page: number): string {
  const params = new URLSearchParams();
  params.set("q", term);
  if (page > 1) params.set("page", String(page));
  return `/search?${params.toString()}`;
}

function stamp(row: TitleSearchSource): string {
  return row.updatedAt ?? row.publishedAt ?? "";
}

export function matchingTitleRows(
  rows: readonly TitleSearchSource[],
  term: string,
): TitleSearchSource[] {
  return rows
    .filter(
      (row) =>
        row.visibility === "public" &&
        searchKinds.has(row.kind) &&
        row.inReplyToId == null &&
        row.title.includes(term),
    )
    .sort((left, right) => {
      const leftTime = stamp(left);
      const rightTime = stamp(right);
      if (leftTime !== rightTime) return leftTime < rightTime ? 1 : -1;
      if (left.id === right.id) return 0;
      return left.id < right.id ? 1 : -1;
    });
}

export function titleSearchSlice(
  rows: readonly TitleSearchSource[],
  term: string,
  limit: number,
  offset: number,
): { total: number; rows: TitleSearchSource[] } {
  const matched = matchingTitleRows(rows, term);
  return { total: matched.length, rows: matched.slice(offset, offset + limit) };
}

export function titleSearchItems(rows: readonly TitleSearchSource[]): TitleSearchItem[] {
  return rows.map((row) => ({ title: row.title, href: searchEntryHref(row) }));
}
