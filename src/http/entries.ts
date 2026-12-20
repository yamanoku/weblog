import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { eq } from "void/db";
import { deliveryRecords, entries, edges, ownerToken } from "../db/schema.ts";
import {
  deleteArticleFromEdit,
  deleteDiaryFromEdit,
  editArticleDatabase,
} from "../store/edit-article.ts";
import { deleteBookmarkFromEdit } from "../store/edit-bookmark.ts";
import { deleteNoteFromEdit } from "../store/edit-note.ts";
import { hasTombstone, readStoredEntry } from "../store/entries.ts";
import { deleteStoredEntryRows } from "../store/remove-entry.ts";
import { noteImageObjects } from "../store/note-image-object.ts";
import {
  listOwnerEntryRows,
  writeOwnerEntry,
  type OwnerEntryInput,
} from "../store/owner-entry-api.ts";
import { tokenMatches } from "../store/owner-token.ts";

type Request = { header(name: string): string | undefined; json(): Promise<unknown>; url: string };
const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (status: number, value?: unknown) =>
  new Response(value === undefined ? null : JSON.stringify(value), { status, headers: HEADERS });
const fail = (status: number, error: string) => json(status, { error });
async function authorize(request: Request, db: BetterSQLite3Database): Promise<boolean> {
  const token = /^Bearer (.+)$/.exec(request.header("authorization") ?? "")?.[1];
  if (!token) return false;
  const rows = await db.select({ hash: ownerToken.hash }).from(ownerToken);
  return !!rows[0]?.hash && tokenMatches(rows[0].hash, token);
}
function entryPayload(row: any, edgeRows: any[] = []) {
  return {
    id: row.id,
    canonicalUrl: `https://weblog.yamanoku.net/e/${row.id}`,
    viewPath: row.viewPath ? `/${encodeURIComponent(row.viewPath)}` : null,
    kind: row.kind,
    title: row.title,
    body: row.body,
    visibility: row.visibility,
    bookmarkUrl: row.bookmarkUrl ?? null,
    publishedAt: row.publishedAt ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    edges: edgeRows.map((edge) => ({ title: edge.writtenTitle, targetId: edge.targetId ?? null })),
  };
}
async function readEntry(id: string, db: BetterSQLite3Database) {
  const row = await readStoredEntry(db, id);
  if (!row) return null;
  return entryPayload(row, await db.select().from(edges).where(eq(edges.sourceId, id)));
}
function apiInput(value: unknown): OwnerEntryInput | Response {
  if (!value || typeof value !== "object" || Array.isArray(value)) return fail(422, "invalid_kind");
  const input = value as Record<string, unknown>;
  if (typeof input.kind !== "string") return fail(422, "invalid_kind");
  if (input.visibility !== "draft" && input.visibility !== "public")
    return fail(422, "invalid_visibility");
  if (input.title !== undefined && typeof input.title !== "string")
    return fail(422, "missing_title");
  if (input.body !== undefined && typeof input.body !== "string") return fail(422, "empty_body");
  if (input.bookmarkUrl !== undefined && typeof input.bookmarkUrl !== "string")
    return fail(422, "missing_bookmark_url");
  if (input.posted !== undefined && typeof input.posted !== "string")
    return fail(422, "invalid_posted_date");
  return {
    kind: input.kind,
    title: input.title as string | undefined,
    body: input.body as string | undefined,
    visibility: input.visibility,
    bookmarkUrl: input.bookmarkUrl as string | undefined,
    posted: input.posted as string | undefined,
  };
}
async function authResponse(request: Request, db: BetterSQLite3Database): Promise<Response | null> {
  try {
    return (await authorize(request, db)) ? null : fail(401, "unauthorized");
  } catch {
    return fail(503, "store_unavailable");
  }
}
function writeFailure(name: string) {
  if (name === "not_found") return fail(404, "not_found");
  return [
    "missing_title",
    "missing_bookmark_url",
    "invalid_kind",
    "invalid_visibility",
    "empty_body",
    "edges_too_large",
    "invalid_posted_date",
  ].includes(name)
    ? fail(422, name)
    : fail(503, "store_unavailable");
}
export async function getOwnerEntry(request: Request, id: string, db = editArticleDatabase()) {
  const auth = await authResponse(request, db);
  if (auth) return auth;
  try {
    const item = await readEntry(id, db);
    return item ? json(200, item) : fail(404, "not_found");
  } catch {
    return fail(503, "store_unavailable");
  }
}
export async function listOwnerEntries(request: Request, db = editArticleDatabase()) {
  const auth = await authResponse(request, db);
  if (auth) return auth;
  try {
    const url = new URL(request.url),
      kind = url.searchParams.get("kind"),
      visibility = url.searchParams.get("visibility");
    if (kind && !(["article", "diary", "note", "bookmark", "page"] as string[]).includes(kind))
      return fail(422, "invalid_kind");
    if (visibility && visibility !== "draft" && visibility !== "public")
      return fail(422, "invalid_visibility");
    const result = await listOwnerEntryRows(db, {
      kind,
      visibility,
      cursor: url.searchParams.get("cursor"),
    });
    if ("error" in result) return fail(422, result.error ?? "invalid_cursor");
    const data = await Promise.all(
      result.rows.map(async (row) =>
        entryPayload(row, await db.select().from(edges).where(eq(edges.sourceId, row.id))),
      ),
    );
    return json(200, {
      entries: data,
      ...(result.nextCursor ? { nextCursor: result.nextCursor } : {}),
    });
  } catch {
    return fail(503, "store_unavailable");
  }
}
async function write(request: Request, id: string | null, db: BetterSQLite3Database) {
  const auth = await authResponse(request, db);
  if (auth) return auth;
  const input = apiInput(await request.json().catch(() => null));
  if (input instanceof Response) return input;
  try {
    const result = await writeOwnerEntry(db, id, input);
    if ("error" in result) return writeFailure(result.error);
    return json(id ? 200 : 201, await readEntry(result.id, db));
  } catch {
    return fail(503, "store_unavailable");
  }
}
export function createOwnerEntry(request: Request, db = editArticleDatabase()) {
  return write(request, null, db);
}
export function replaceOwnerEntry(request: Request, id: string, db = editArticleDatabase()) {
  return write(request, id, db);
}
export async function deleteOwnerEntry(request: Request, id: string, db = editArticleDatabase()) {
  const auth = await authResponse(request, db);
  if (auth) return auth;
  try {
    const item = await readStoredEntry(db, id);
    if (!item || (await hasTombstone(db, id))) return fail(404, "not_found");
    if (
      item.kind === "article" ||
      item.kind === "diary" ||
      item.kind === "bookmark" ||
      item.kind === "note"
    ) {
      const deleted =
        item.kind === "article"
          ? await deleteArticleFromEdit(db, id, undefined, noteImageObjects)
          : item.kind === "diary"
            ? await deleteDiaryFromEdit(db, id, undefined, noteImageObjects)
            : item.kind === "bookmark"
              ? await deleteBookmarkFromEdit(db, id, undefined, noteImageObjects)
              : await deleteNoteFromEdit(db, id, undefined, noteImageObjects);
      if ("error" in deleted) return fail(404, "not_found");
    } else {
      const delivered = await db
        .select()
        .from(deliveryRecords)
        .where(eq(deliveryRecords.entryId, id));
      await deleteStoredEntryRows(
        db,
        id,
        item.kind,
        new Date().toISOString(),
        delivered.length > 0,
        noteImageObjects,
      );
    }
    return json(204);
  } catch {
    return fail(503, "store_unavailable");
  }
}
