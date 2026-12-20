export const editListPageSize = 10;

// A missing or non-numeric page is the first page.
export function editListPage(raw: string | null | undefined): number {
  if (raw == null || raw === "") return 1;
  if (!/^[1-9]\d*$/.test(raw)) return 1;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value > 1_000_000) return 1;
  return value;
}

export function editListHref(pathname: string, page: number): string {
  if (page <= 1) return pathname;
  return `${pathname}?page=${page}`;
}

export function editListView<T>(
  pathname: string,
  items: readonly T[],
  rawPage: string | null | undefined,
): {
  items: T[];
  page: number;
  pages: number;
  previousHref: string | null;
  nextHref: string | null;
  firstHref: string | null;
} {
  const page = editListPage(rawPage);
  const pages = items.length === 0 ? 0 : Math.ceil(items.length / editListPageSize);
  const rows =
    page <= pages ? items.slice((page - 1) * editListPageSize, page * editListPageSize) : [];
  return {
    items: rows,
    page,
    pages,
    previousHref: page > 1 && page <= pages ? editListHref(pathname, page - 1) : null,
    nextHref: page < pages ? editListHref(pathname, page + 1) : null,
    firstHref: pages > 0 && rows.length === 0 ? editListHref(pathname, 1) : null,
  };
}
