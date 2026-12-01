import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, eq, inArray, sql } from "void/db";
import {
  createdIsInSet,
  edgesFitOneStatement,
  importedKind,
  isEmptyImportBody,
  isOmittedNippoSummary,
  normalizeImportedTitle,
  planAction,
  writeWouldExceedAllowance,
  type PageOutcome,
  type PlanAction,
} from "../domain/cosense-import.ts";
import { isReservedTitle } from "../domain/catalog.ts";
import { pageLinkTitles } from "../domain/related-pages.ts";
import { articlePathTitle } from "../domain/public-article.ts";
import {
  edges,
  entries,
  importWalk,
  importWalkProject,
  importWriteTally,
  ownerToken,
  pastTitles,
  pathRedirects,
} from "../db/schema.ts";
import { tokenMatches } from "./owner-token.ts";

export type ImportDatabase = BetterSQLite3Database;

type BatchDatabase = ImportDatabase & {
  batch?: (queries: readonly object[]) => Promise<unknown>;
  transaction?: (run: (tx: ImportDatabase) => Promise<void>) => Promise<void>;
};

export type ImportWalkState = {
  finished: boolean;
  lastCompletedPageId: string | null;
};

export type ImportPageInput = {
  cosensePageId: string;
  title: string;
  sourceUpdatedAt: number;
  body: string | null;
  sourceCreatedAt?: number;
  advanceCursor: boolean;
};

export class ImportStoreError extends Error {
  constructor(readonly code: "store_allowance" | "store_unavailable") {
    super(code);
  }
}

type EntryRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  visibility: string;
  bookmarkUrl: string | null;
  publishedAt: string | null;
  viewPath: string | null;
  lastImportedBody: string | null;
  sourceUpdatedAt: number | null;
};

function utcDate(now: Date): string {
  return now.toISOString().slice(0, 10);
}

// The stored value is the SHA-256 of the token string, as hex or base64url.
export async function importTokenMatches(stored: string, token: string): Promise<boolean> {
  return tokenMatches(stored, token);
}

export async function readImportWalk(database: ImportDatabase): Promise<ImportWalkState> {
  const rows = await database.select().from(importWalk).where(eq(importWalk.project, importWalkProject));
  const row = rows[0];
  if (!row) return { finished: false, lastCompletedPageId: null };
  return {
    finished: row.finished === 1,
    lastCompletedPageId: row.lastCompletedPageId ?? null,
  };
}

export async function authorizeImport(database: ImportDatabase, token: string): Promise<boolean> {
  const rows = await database.select({ hash: ownerToken.hash }).from(ownerToken);
  const hash = rows[0]?.hash;
  if (!hash) return false;
  return importTokenMatches(hash, token);
}

async function entryByPageId(database: ImportDatabase, cosensePageId: string): Promise<EntryRow | null> {
  const rows = await database.select().from(entries).where(eq(entries.cosensePageId, cosensePageId));
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    visibility: row.visibility,
    bookmarkUrl: row.bookmarkUrl ?? null,
    publishedAt: row.publishedAt,
    viewPath: row.viewPath ?? null,
    lastImportedBody: row.lastImportedBody ?? null,
    sourceUpdatedAt: row.sourceUpdatedAt ?? null,
  };
}

export async function planImportPages(
  database: ImportDatabase,
  pages: { cosensePageId: string; sourceUpdatedAt: number }[],
): Promise<{ cosensePageId: string; action: PlanAction }[]> {
  const ids = pages.map((page) => page.cosensePageId);
  const rows = ids.length === 0
    ? []
    : await database
        .select({
          cosensePageId: entries.cosensePageId,
          body: entries.body,
          lastImportedBody: entries.lastImportedBody,
          sourceUpdatedAt: entries.sourceUpdatedAt,
        })
        .from(entries)
        .where(inArray(entries.cosensePageId, ids));
  const byId = new Map(rows.flatMap((row) => (row.cosensePageId ? [[row.cosensePageId, row] as const] : [])));
  return pages.map((page) => {
    const row = byId.get(page.cosensePageId);
    return {
      cosensePageId: page.cosensePageId,
      action: planAction(
        row
          ? {
              body: row.body,
              lastImportedBody: row.lastImportedBody ?? null,
              sourceUpdatedAt: row.sourceUpdatedAt ?? null,
            }
          : null,
        page.sourceUpdatedAt,
      ),
    };
  });
}

async function tally(database: ImportDatabase, date: string): Promise<number> {
  const rows = await database.select().from(importWriteTally).where(eq(importWriteTally.utcDate, date));
  return rows[0]?.rowsWritten ?? 0;
}

async function edgeCount(database: ImportDatabase, sourceId: string): Promise<number> {
  const rows = await database
    .select({ total: sql<number>`count(*)` })
    .from(edges)
    .where(eq(edges.sourceId, sourceId));
  return Number(rows[0]?.total ?? 0);
}

async function resolveTargets(
  database: ImportDatabase,
  titles: string[],
): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  for (let index = 0; index < titles.length; index += 80) {
    const chunk = titles.slice(index, index + 80);
    const current = await database
      .select({ id: entries.id, title: entries.title })
      .from(entries)
      .where(and(eq(entries.visibility, "public"), inArray(entries.title, chunk)));
    for (const row of current) {
      if (!found.has(row.title)) found.set(row.title, row.id);
    }
  }
  const missing = titles.filter((title) => !found.has(title));
  for (let index = 0; index < missing.length; index += 80) {
    const chunk = missing.slice(index, index + 80);
    const past = await database
      .select({ id: entries.id, title: pastTitles.title })
      .from(pastTitles)
      .innerJoin(entries, eq(entries.id, pastTitles.entryId))
      .where(and(eq(entries.visibility, "public"), inArray(pastTitles.title, chunk)));
    for (const row of past) {
      if (!found.has(row.title)) found.set(row.title, row.id);
    }
  }
  return found;
}

async function viewPathFor(
  database: ImportDatabase,
  id: string,
  title: string,
): Promise<string | null> {
  const path = articlePathTitle(title);
  if (path.length === 0 || isReservedTitle(path)) return null;
  const taken = await database.select({ id: entries.id }).from(entries).where(eq(entries.viewPath, path));
  if (taken.some((row) => row.id !== id)) return null;
  const redirected = await database
    .select({ entryId: pathRedirects.entryId })
    .from(pathRedirects)
    .where(eq(pathRedirects.pathKey, path));
  if (redirected.some((row) => row.entryId !== id)) return null;
  return path;
}

function edgeJson(sourceTitles: string[], targets: Map<string, string>): string {
  return JSON.stringify(sourceTitles.map((title) => ({ t: title, id: targets.get(title) ?? null })));
}

type BatchPrepared = {
  stmt?: { bind: (...params: unknown[]) => unknown };
  getQuery: () => { sql: string; params: unknown[] };
  mapResult: (result: unknown, fromBatch: boolean) => unknown;
};

// D1's batch calls prepared.stmt.bind. db.run() is a raw query with getQuery and no stmt.
export function prepareBatchStatements(database: ImportDatabase, statements: readonly object[]): object[] {
  const session = (database as ImportDatabase & {
    session?: {
      prepareQuery?: (
        query: { sql: string; params: unknown[] },
        fields: undefined,
        method: "run",
        arrayMode: false,
      ) => BatchPrepared;
    };
  }).session;
  return statements.map((statement) => {
    const raw = statement as { getQuery?: () => { sql: string; params: unknown[] } };
    if (typeof raw.getQuery !== "function" || !session?.prepareQuery) return statement;
    const query = raw.getQuery();
    return { _prepare: () => session.prepareQuery!(query, undefined, "run", false) };
  });
}

async function runBatch(database: ImportDatabase, statements: object[]): Promise<void> {
  if (statements.length === 0) return;
  const batchDb = database as BatchDatabase;
  if (typeof batchDb.batch === "function") {
    await batchDb.batch(prepareBatchStatements(database, statements));
    return;
  }
  for (const statement of statements) await statement;
}

export async function commitImportPage(
  database: ImportDatabase,
  input: ImportPageInput,
  now = new Date(),
): Promise<PageOutcome> {
  const entry = await entryByPageId(database, input.cosensePageId);
  if (!entry) {
    if (input.sourceCreatedAt === undefined || !createdIsInSet(input.sourceCreatedAt)) return "outside_target";
    if (input.body === null) return "need_body";
    if (isEmptyImportBody(input.body)) return "empty_body";
    const title = normalizeImportedTitle(input.title);
    if (title.length === 0) return "missing_title";
    if (isOmittedNippoSummary(title)) return "summary_omitted";
    return writePage(database, null, input, title, now);
  }
  if (entry.lastImportedBody === null || entry.body !== entry.lastImportedBody) return "local_edit";
  if (entry.sourceUpdatedAt !== null && input.sourceUpdatedAt <= entry.sourceUpdatedAt) return "unchanged";
  if (input.body === null) return "need_body";
  if (isEmptyImportBody(input.body)) return "empty_body";
  const title = normalizeImportedTitle(input.title);
  if (title.length === 0) return "missing_title";
  return writePage(database, entry, input, title, now);
}

async function writePage(
  database: ImportDatabase,
  entry: EntryRow | null,
  input: ImportPageInput,
  title: string,
  now: Date,
): Promise<PageOutcome> {
  const body = input.body ?? "";
  const id = entry?.id ?? crypto.randomUUID().toLowerCase();
  const stamp = now.toISOString();
  const titles = pageLinkTitles(body);
  const targets = await resolveTargets(database, [...new Set(titles)]);
  if (!targets.has(title)) targets.set(title, id);
  const payload = edgeJson(titles, targets);
  if (!edgesFitOneStatement(payload)) return "edges_too_large";
  const nextPath = await viewPathFor(database, id, title);
  const walk = await readImportWalk(database);
  const advance = input.advanceCursor && !walk.finished;
  const removedEdges = entry ? await edgeCount(database, id) : 0;
  const titleChanged = entry !== null && entry.title !== title;
  const redirect = entry?.viewPath && entry.viewPath !== nextPath ? 1 : 0;
  const estimate =
    1 + removedEdges + titles.length + (titleChanged ? 1 : 0) + redirect + (advance ? 1 : 0) + 1;
  const date = utcDate(now);
  if (writeWouldExceedAllowance(await tally(database, date), estimate)) {
    throw new ImportStoreError("store_allowance");
  }
  const statements: object[] = [];
  if (!entry) {
    statements.push(
      database.insert(entries).values({
        id,
        kind: importedKind(title),
        title,
        body,
        visibility: "public",
        bookmarkUrl: null,
        publishedAt: stamp,
        cosensePageId: input.cosensePageId,
        createdAt: stamp,
        updatedAt: stamp,
        viewPath: nextPath,
        lastImportedBody: body,
        sourceUpdatedAt: input.sourceUpdatedAt,
      }),
    );
  } else {
    statements.push(
      database
        .update(entries)
        .set({
          title,
          body,
          updatedAt: stamp,
          createdAt: stamp,
          viewPath: nextPath,
          lastImportedBody: body,
          sourceUpdatedAt: input.sourceUpdatedAt,
        })
        .where(eq(entries.id, id)),
    );
    statements.push(database.delete(edges).where(eq(edges.sourceId, id)));
    if (titleChanged) {
      statements.push(
        database
          .insert(pastTitles)
          .values({ entryId: id, title: entry.title, recordedAt: stamp })
          .onConflictDoNothing(),
      );
    }
    if (entry.viewPath && entry.viewPath !== nextPath) {
      statements.push(
        database
          .insert(pathRedirects)
          .values({ pathKey: entry.viewPath, entryId: id })
          .onConflictDoNothing(),
      );
    }
  }
  if (titles.length > 0) {
    statements.push(
      database.run(sql`
        insert into edges (source_id, written_title, target_id)
        select ${id}, json_extract(value, '$.t'), json_extract(value, '$.id')
        from json_each(${payload})
      `),
    );
  }
  if (advance) {
    statements.push(
      database
        .insert(importWalk)
        .values({
          project: importWalkProject,
          lastCompletedPageId: input.cosensePageId,
          finished: 0,
        })
        .onConflictDoUpdate({
          target: importWalk.project,
          set: { lastCompletedPageId: input.cosensePageId },
        }),
    );
  }
  statements.push(
    database
      .insert(importWriteTally)
      .values({ utcDate: date, rowsWritten: estimate })
      .onConflictDoUpdate({
        target: importWriteTally.utcDate,
        set: { rowsWritten: sql`${importWriteTally.rowsWritten} + ${estimate}` },
      }),
  );
  try {
    await runBatch(database, statements);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/daily/i.test(message) && /(write|read)/i.test(message)) {
      throw new ImportStoreError("store_allowance");
    }
    throw new ImportStoreError("store_unavailable");
  }
  return entry ? "replaced" : "created";
}

export async function finishImportWalk(database: ImportDatabase): Promise<void> {
  const walk = await readImportWalk(database);
  await database
    .insert(importWalk)
    .values({
      project: importWalkProject,
      lastCompletedPageId: walk.lastCompletedPageId,
      finished: 1,
    })
    .onConflictDoUpdate({
      target: importWalk.project,
      set: { finished: 1 },
    });
}

