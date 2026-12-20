import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, eq, inArray } from "void/db";
import { scrapboxObjects } from "../db/schema.ts";
import { scrapboxFileIds } from "../domain/scrapbox-file.ts";

const idChunk = 80;

export async function scrapboxExtensions(
  database: BetterSQLite3Database,
  ids: string[],
): Promise<Record<string, string[]>> {
  const found = new Map<string, Set<string>>();
  for (let start = 0; start < ids.length; start += idChunk) {
    const chunk = ids.slice(start, start + idChunk);
    if (chunk.length === 0) continue;
    const rows = await database
      .select({ fileId: scrapboxObjects.fileId, extension: scrapboxObjects.extension })
      .from(scrapboxObjects)
      .where(inArray(scrapboxObjects.fileId, chunk));
    for (const row of rows) {
      const extensions = found.get(row.fileId) ?? new Set<string>();
      extensions.add(row.extension);
      found.set(row.fileId, extensions);
    }
  }
  return Object.fromEntries([...found].map(([id, extensions]) => [id, [...extensions]]));
}

export async function scrapboxIndexForBody(
  database: BetterSQLite3Database,
  body: string,
): Promise<Record<string, string[]>> {
  return scrapboxExtensions(database, scrapboxFileIds(body));
}

export async function readScrapboxObject(
  database: BetterSQLite3Database,
  fileId: string,
  extension: string,
): Promise<{ objectKey: string } | null> {
  const rows = await database
    .select({ objectKey: scrapboxObjects.objectKey })
    .from(scrapboxObjects)
    .where(and(eq(scrapboxObjects.fileId, fileId), eq(scrapboxObjects.extension, extension)));
  return rows[0] ?? null;
}
