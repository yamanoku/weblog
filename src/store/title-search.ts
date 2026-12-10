import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, count, desc, eq, isNull, sql } from "void/db";
import { entries } from "../db/schema.ts";
import { catalogSearchRows } from "../domain/catalog.ts";
import {
  titleSearchSlice,
  type TitleSearchSource,
} from "../domain/title-search.ts";
import { editArticleDatabase } from "./edit-article.ts";
import { readsDevCatalog } from "./read-source.ts";

export type TitleSearchDatabase = BetterSQLite3Database;

const searchWhere = (term: string) =>
  and(
    eq(entries.visibility, "public"),
    sql`${entries.kind} IN ('article', 'diary', 'note', 'bookmark')`,
    isNull(entries.inReplyToId),
    sql`instr(${entries.title}, ${term}) > 0`,
  );

export async function searchPublicTitles(
  database: TitleSearchDatabase,
  term: string,
  limit: number,
  offset: number,
  countRows = true,
): Promise<{ total: number; rows: TitleSearchSource[] }> {
  const where = searchWhere(term);
  const counted = countRows
    ? await database.select({ total: count() }).from(entries).where(where)
    : [];
  const total = Number(counted[0]?.total ?? 0);
  const rows = await database
    .select({
      id: entries.id,
      title: entries.title,
      kind: entries.kind,
      visibility: entries.visibility,
      viewPath: entries.viewPath,
      updatedAt: entries.updatedAt,
      inReplyToId: entries.inReplyToId,
    })
    .from(entries)
    .where(where)
    .orderBy(desc(entries.updatedAt), desc(entries.id))
    .limit(limit)
    .offset(offset);
  return { total, rows };
}

export async function loadTitleSearch(
  term: string,
  limit: number,
  offset: number,
  countRows = true,
): Promise<{ total: number; rows: TitleSearchSource[] }> {
  if (readsDevCatalog()) return titleSearchSlice(catalogSearchRows(), term, limit, offset);
  return searchPublicTitles(editArticleDatabase(), term, limit, offset, countRows);
}
