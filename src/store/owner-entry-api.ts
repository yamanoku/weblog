import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, desc, eq, sql } from "void/db";
import { edges, entries, pastTitles, pathRedirects } from "../db/schema.ts";
import { articlePathTitle } from "../domain/public-article.ts";
import { isReservedTitle } from "../domain/catalog.ts";
import { pageLinkTitles } from "../domain/related-pages.ts";
import { postedDateFromField } from "../domain/posted-date.ts";
import { applyDayDiary, planDayDiary } from "./day-diary.ts";
import { readStoredEntry, type StoredEntry } from "./entries.ts";
import { runBatch } from "./write-batch.ts";

export type OwnerEntryInput = {
  kind: string;
  title?: string;
  body?: string;
  visibility: string;
  bookmarkUrl?: string;
  posted?: string;
};
export type OwnerEntryWrite = StoredEntry | { error: string };
export const apiKinds = ["article", "diary", "note", "bookmark", "page"] as const;

function normalizeTitle(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}
function error(name: string): { error: string } {
  return { error: name };
}
function deliverable(kind: string, visibility: string): boolean {
  return visibility === "public" && ["article", "diary", "note", "bookmark"].includes(kind);
}
function edgePayload(titles: string[], targets: Map<string, string>): string {
  return JSON.stringify(titles.map((title) => ({ title, targetId: targets.get(title) ?? null })));
}
async function resolveTargets(
  database: BetterSQLite3Database,
  titles: string[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (!titles.length) return result;
  const current = await database
    .select({ id: entries.id, title: entries.title })
    .from(entries)
    .where(sql`${entries.title} IN (SELECT value FROM json_each(${JSON.stringify(titles)}))`);
  const currentByTitle = new Map<string, string[]>();
  for (const row of current)
    currentByTitle.set(row.title, [...(currentByTitle.get(row.title) ?? []), row.id]);
  for (const title of titles) {
    const matches = currentByTitle.get(title) ?? [];
    if (matches.length === 1) result.set(title, matches[0]!);
  }
  const unresolved = titles.filter((title) => !currentByTitle.has(title));
  if (unresolved.length) {
    const old = await database
      .select({
        entryId: pastTitles.entryId,
        title: pastTitles.title,
        recordedAt: pastTitles.recordedAt,
      })
      .from(pastTitles)
      .where(
        sql`${pastTitles.title} IN (SELECT value FROM json_each(${JSON.stringify(unresolved)}))`,
      );
    const grouped = new Map<string, typeof old>();
    for (const row of old) grouped.set(row.title, [...(grouped.get(row.title) ?? []), row]);
    for (const title of unresolved) {
      const candidates = grouped.get(title) ?? [];
      candidates.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
      if (
        candidates.length === 1 ||
        (candidates.length > 1 && candidates[0]?.recordedAt !== candidates[1]?.recordedAt)
      )
        result.set(title, candidates[0]!.entryId);
    }
  }
  return result;
}
function pathCandidate(title: string, visibility: string): string | null {
  if (visibility !== "public" || title === "") return null;
  const path = articlePathTitle(title);
  return path && !isReservedTitle(path) ? path : null;
}

export async function writeOwnerEntry(
  database: BetterSQLite3Database,
  id: string | null,
  input: OwnerEntryInput,
): Promise<OwnerEntryWrite> {
  if (!(apiKinds as readonly string[]).includes(input.kind)) return error("invalid_kind");
  if (input.visibility !== "draft" && input.visibility !== "public")
    return error("invalid_visibility");
  const current = id ? (await database.select().from(entries).where(eq(entries.id, id)))[0] : null;
  if (id && !current) return error("not_found");
  const title = input.kind === "note" ? "" : normalizeTitle(input.title ?? "");
  const body = input.body ?? "";
  const bookmarkUrl = input.kind === "bookmark" ? (input.bookmarkUrl ?? "").trim() : "";
  if (input.kind !== "note" && title === "") return error("missing_title");
  if (input.kind === "bookmark" && bookmarkUrl === "") return error("missing_bookmark_url");
  if (input.visibility === "public" && body === "" && input.kind !== "bookmark")
    return error("empty_body");
  let postedAt: string | null = null;
  if (!current && (input.kind === "article" || input.kind === "bookmark")) {
    const posted = postedDateFromField(input.posted);
    if ("error" in posted) return posted;
    postedAt = "at" in posted ? posted.at : null;
  }
  const now = new Date().toISOString();
  const entryId = current?.id ?? id ?? crypto.randomUUID().toLowerCase();
  const createdAt = current?.createdAt ?? postedAt ?? now;
  const wasDeliverable = current ? deliverable(current.kind, current.visibility) : false;
  const willDeliver =
    deliverable(input.kind, input.visibility) && !(input.kind === "note" && current?.inReplyToId);
  const publishedAt = willDeliver
    ? wasDeliverable && current?.publishedAt
      ? current.publishedAt
      : (postedAt ?? now)
    : null;
  const candidatePath = pathCandidate(title, input.visibility);
  const pathHolders = candidatePath
    ? await database
        .select({ id: entries.id })
        .from(entries)
        .where(eq(entries.viewPath, candidatePath))
    : [];
  const redirected = candidatePath
    ? await database
        .select({ entryId: pathRedirects.entryId })
        .from(pathRedirects)
        .where(eq(pathRedirects.pathKey, candidatePath))
    : [];
  const conflictHolders = pathHolders.filter((row) => row.id !== entryId);
  const redirectConflict = redirected.some((row) => row.entryId !== entryId);
  const viewPath = conflictHolders.length || redirectConflict ? null : candidatePath;
  const linkTitles = pageLinkTitles(body);
  const targets = await resolveTargets(database, [...new Set(linkTitles)]);
  const encodedEdges = edgePayload(linkTitles, targets);
  // Keep SQL plus its JSON bind payload under D1's 100 KB statement limit.
  if (encodedEdges.length > 90_000) return error("edges_too_large");
  const oldCanAffectDiary = current && (current.kind === "article" || current.kind === "bookmark");
  const diarySubject = oldCanAffectDiary
    ? current
    : { kind: input.kind, createdAt, cosensePageId: null, inReplyToId: null };
  const plan = await planDayDiary(database, {
    kind: diarySubject.kind,
    visibility: input.visibility,
    createdAt,
    cosensePageId: diarySubject.cosensePageId ?? null,
    inReplyToId: diarySubject.inReplyToId ?? null,
  });
  const statements: object[] = [];
  const keepReply = current?.kind === "note" && input.kind === "note";
  const row = {
    id: entryId,
    kind: input.kind,
    title,
    body,
    visibility: input.visibility,
    bookmarkUrl: bookmarkUrl || null,
    publishedAt,
    cosensePageId: current?.cosensePageId ?? null,
    createdAt,
    updatedAt: now,
    viewPath,
    lastImportedBody: current?.lastImportedBody ?? null,
    sourceUpdatedAt: current?.sourceUpdatedAt ?? null,
    inReplyToId: keepReply ? (current?.inReplyToId ?? null) : null,
    threadRootId: keepReply ? (current?.threadRootId ?? null) : null,
  };
  statements.push(
    current
      ? database.update(entries).set(row).where(eq(entries.id, entryId))
      : database.insert(entries).values(row),
  );
  statements.push(database.delete(edges).where(eq(edges.sourceId, entryId)));
  if (linkTitles.length) {
    const hasBatch =
      typeof (database as BetterSQLite3Database & { batch?: unknown }).batch === "function";
    if (hasBatch) {
      statements.push(
        database.run(
          sql`insert into edges (source_id, written_title, target_id) select ${entryId}, json_extract(value, '$.title'), json_extract(value, '$.targetId') from json_each(${encodedEdges})`,
        ),
      );
    } else {
      statements.push(
        database.insert(edges).values(
          linkTitles.map((writtenTitle) => ({
            sourceId: entryId,
            writtenTitle,
            targetId: targets.get(writtenTitle) ?? null,
          })),
        ),
      );
    }
  }
  if (current && current.title !== title)
    statements.push(
      database
        .insert(pastTitles)
        .values({ entryId, title: current.title, recordedAt: now })
        .onConflictDoNothing(),
    );
  if (current?.viewPath && current.viewPath !== viewPath) {
    statements.push(
      database
        .insert(pathRedirects)
        .values({ pathKey: current.viewPath, entryId })
        .onConflictDoUpdate({ target: pathRedirects.pathKey, set: { entryId } }),
    );
  }
  // A colliding candidate loses its path. Keep the former owner's redirect and clear its live path atomically.
  if (candidatePath && conflictHolders.length) {
    for (const holder of conflictHolders) {
      statements.push(
        database.update(entries).set({ viewPath: null }).where(eq(entries.id, holder.id)),
      );
      statements.push(
        database
          .insert(pathRedirects)
          .values({ pathKey: candidatePath, entryId: holder.id })
          .onConflictDoUpdate({ target: pathRedirects.pathKey, set: { entryId: holder.id } }),
      );
    }
  }
  try {
    await runBatch(database, statements);
  } catch {
    return error("store_unavailable");
  }
  if (plan) await applyDayDiary(database, plan, now);
  const saved = await readStoredEntry(database, entryId);
  return saved ?? error("store_unavailable");
}

export async function listOwnerEntryRows(
  database: BetterSQLite3Database,
  input: { kind?: string | null; visibility?: string | null; cursor?: string | null },
) {
  const conditions = [];
  if (input.kind) conditions.push(eq(entries.kind, input.kind));
  if (input.visibility) conditions.push(eq(entries.visibility, input.visibility));
  if (input.cursor) {
    let parsed: { updatedAt?: unknown; id?: unknown };
    try {
      parsed = JSON.parse(atob(input.cursor));
    } catch {
      return { error: "invalid_cursor" as const };
    }
    if (typeof parsed.updatedAt !== "string" || typeof parsed.id !== "string")
      return { error: "invalid_cursor" as const };
    conditions.push(
      sql`(${entries.updatedAt} < ${parsed.updatedAt} OR (${entries.updatedAt} = ${parsed.updatedAt} AND ${entries.id} < ${parsed.id}))`,
    );
  }
  const rows = await database
    .select()
    .from(entries)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(entries.updatedAt), desc(entries.id))
    .limit(51);
  return {
    rows: rows.slice(0, 50),
    nextCursor:
      rows.length > 50
        ? btoa(JSON.stringify({ updatedAt: rows[49]!.updatedAt, id: rows[49]!.id }))
        : undefined,
  };
}
