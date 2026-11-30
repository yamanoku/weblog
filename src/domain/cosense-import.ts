// Decisions for one Cosense page. This module does not read Cosense or D1.

export const COSENSE_CREATED_CUTOFF = 1795149524;
export const IMPORT_DAILY_WRITE_MAX = 100_000;
export const IMPORT_PLAN_LIMIT = 80;

export type PlanAction = "skip" | "local_edit" | "fetch";

export type PageOutcome =
  | "created"
  | "replaced"
  | "unchanged"
  | "local_edit"
  | "need_body"
  | "empty_body"
  | "edges_too_large"
  | "missing_title"
  | "outside_target";

export type StoredImportPage = {
  body: string;
  lastImportedBody: string | null;
  sourceUpdatedAt: number | null;
};

// skip: the snapshot matches and the list time is not newer.
// local_edit: the snapshot is missing or the body differs. A newer source stays out.
// fetch: no entry, or the snapshot matches and the list time is newer.
export function planAction(entry: StoredImportPage | null, sourceUpdatedAt: number): PlanAction {
  if (!entry) return "fetch";
  if (entry.lastImportedBody === null || entry.body !== entry.lastImportedBody) return "local_edit";
  if (entry.sourceUpdatedAt === null || sourceUpdatedAt > entry.sourceUpdatedAt) return "fetch";
  return "skip";
}

export function normalizeImportedTitle(title: string): string {
  return title.trim().replace(/\s+/g, " ");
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
