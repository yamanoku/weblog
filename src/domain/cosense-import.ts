// Decisions for one Cosense page. This module does not read Cosense or D1.

import { isRealDateTitle } from "./home-calendar.ts";

export const COSENSE_CREATED_CUTOFF = 1795149524;
export const IMPORT_DAILY_WRITE_MAX = 100_000;
export const IMPORT_PLAN_LIMIT = 80;

export type PlanAction = "skip" | "local_edit" | "fetch";

export type PageOutcome =
  | "created"
  | "replaced"
  | "unchanged"
  | "local_edit"
  | "local_edit_overwritten"
  | "need_body"
  | "empty_body"
  | "edges_too_large"
  | "missing_title"
  | "outside_target"
  | "summary_omitted";

export type StoredImportPage = {
  body: string;
  lastImportedBody: string | null;
  sourceUpdatedAt: number | null;
  kind: string;
  title: string;
};

// One run of the reconvert selection: a kind and a title prefix.
export type ReconvertSelection = {
  kind: "diary" | "article";
  titlePrefix: string;
};

export type ReconvertParse =
  | { ok: true; selection: ReconvertSelection | null; overwrite: boolean }
  | { ok: false };

// The stored entry the selection names: its kind and its stored title.
export function reconvertMatches(
  entry: Pick<StoredImportPage, "kind" | "title">,
  selection: ReconvertSelection,
): boolean {
  return entry.kind === selection.kind && entry.title.startsWith(selection.titlePrefix);
}

// The CLI flag is `--reconvert diary:2025-`, so the first colon splits the two parts.
export function parseReconvert(value: string): ReconvertSelection | null {
  const split = value.indexOf(":");
  if (split < 1) return null;
  const kind = value.slice(0, split);
  const titlePrefix = value.slice(split + 1);
  if (kind !== "diary" && kind !== "article") return null;
  if (titlePrefix.length === 0) return null;
  return { kind, titlePrefix };
}

// A request body carries the selection as an object, or carries none. The
// overwrite mark lives inside that object, so it cannot arrive unselected.
export function reconvertFromPayload(payload: unknown): ReconvertParse {
  if (payload === null || typeof payload !== "object") return { ok: false };
  if (!("reconvert" in payload)) return { ok: true, selection: null, overwrite: false };
  const value = (payload as { reconvert: unknown }).reconvert;
  if (value === null || value === undefined) return { ok: true, selection: null, overwrite: false };
  if (typeof value !== "object") return { ok: false };
  const kind = "kind" in value ? (value as { kind: unknown }).kind : null;
  const titlePrefix = "titlePrefix" in value ? (value as { titlePrefix: unknown }).titlePrefix : null;
  const overwrite = "overwrite" in value ? (value as { overwrite: unknown }).overwrite : false;
  if (kind !== "diary" && kind !== "article") return { ok: false };
  if (typeof titlePrefix !== "string" || titlePrefix.length === 0) return { ok: false };
  if (typeof overwrite !== "boolean") return { ok: false };
  return { ok: true, selection: { kind, titlePrefix }, overwrite };
}

// skip: the snapshot matches and the list time is not newer.
// local_edit: the snapshot is missing or the body differs. A newer source stays out.
// fetch: no entry, or the snapshot matches and the list time is newer.
// A matching reconvert selection fetches even when the list time is not newer.
// With the overwrite mark, a matching local edit fetches too.
export function planAction(
  entry: StoredImportPage | null,
  sourceUpdatedAt: number,
  selection: ReconvertSelection | null = null,
  overwrite = false,
): PlanAction {
  if (!entry) return "fetch";
  const selected = selection !== null && reconvertMatches(entry, selection);
  if (entry.lastImportedBody === null || entry.body !== entry.lastImportedBody)
    return overwrite && selected ? "fetch" : "local_edit";
  if (selected) return "fetch";
  if (entry.sourceUpdatedAt === null || sourceUpdatedAt > entry.sourceUpdatedAt) return "fetch";
  return "skip";
}

export function normalizeImportedTitle(title: string): string {
  return title.trim().replace(/\s+/g, " ");
}

// A real YYYY-MM-DD title is a diary. Any other imported title is an article.
export function importedKind(title: string): "diary" | "article" {
  return isRealDateTitle(title) ? "diary" : "article";
}

// These monthly pages keep writing other than the day list.
const keptMonthlyNippo = new Set([
  "nippo-2021-04",
  "nippo-2021-05",
  "nippo-2021-06",
  "nippo-2021-07",
  "nippo-2021-08",
  "nippo-2021-09",
  "nippo-2021-10",
  "nippo-2021-11",
  "nippo-2021-12",
  "nippo-2022-01",
  "nippo-2022-02",
]);

const monthlyNippo = /^nippo-\d{4}-(0[1-9]|1[0-2])$/;

// The home calendar lists the days, so a month page that is only that list is not stored.
export function isOmittedNippoSummary(title: string): boolean {
  return monthlyNippo.test(title) && !keptMonthlyNippo.has(title);
}

// A body of only whitespace is not empty. The empty string is empty.
export function isEmptyImportBody(body: string): boolean {
  return body === "";
}

export function createdIsInSet(created: number): boolean {
  return Number.isInteger(created) && created <= COSENSE_CREATED_CUTOFF;
}

// One SQL statement stays under 100 KB. The JSON of the edges is that statement's payload.
export function edgesFitOneStatement(edgeJson: string): boolean {
  return edgeJson.length <= 90_000;
}

export function writeWouldExceedAllowance(rowsWritten: number, estimate: number): boolean {
  return rowsWritten + estimate > IMPORT_DAILY_WRITE_MAX;
}

export type SearchTitle = { id: string; title: string; updated: number };

// search/titles is a JSON array. An object with a pages array is the same list.
export function titlesFromSearchBody(payload: unknown): SearchTitle[] {
  const pages = Array.isArray(payload)
    ? payload
    : payload !== null &&
        typeof payload === "object" &&
        Array.isArray((payload as { pages?: unknown }).pages)
      ? (payload as { pages: unknown[] }).pages
      : [];
  return pages.flatMap((page) => {
    if (page === null || typeof page !== "object") return [];
    const item = page as { id?: unknown; title?: unknown; updated?: unknown };
    if (typeof item.id !== "string" || item.id.length === 0) return [];
    if (typeof item.title !== "string" || item.title.length === 0) return [];
    if (!Number.isInteger(item.updated)) return [];
    return [{ id: item.id, title: item.title, updated: item.updated as number }];
  });
}
