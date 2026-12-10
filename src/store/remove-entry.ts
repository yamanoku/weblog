import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, eq } from "void/db";
import { edges, entries, noteImages, pastTitles, pathRedirects, tombstones } from "../db/schema.ts";
import { runBatch } from "./write-batch.ts";

type RemovableObjects = {
  delete(id: string): Promise<void>;
};

// One D1 batch removes the entry and the rows that belong to it.
// Object bytes follow that commit. A failed object delete does not fail the entry delete.
export async function deleteStoredEntryRows(
  database: BetterSQLite3Database,
  id: string,
  kind: string,
  deletedAt: string,
  delivered: boolean,
  objects: RemovableObjects | null,
): Promise<void> {
  const images = await database
    .select({ id: noteImages.id })
    .from(noteImages)
    .where(eq(noteImages.entryId, id));
  const statements: object[] = [
    database.delete(edges).where(eq(edges.sourceId, id)),
    database.delete(pastTitles).where(eq(pastTitles.entryId, id)),
    database.delete(pathRedirects).where(eq(pathRedirects.entryId, id)),
    database.delete(noteImages).where(eq(noteImages.entryId, id)),
    database.delete(entries).where(and(eq(entries.id, id), eq(entries.kind, kind))),
  ];
  if (delivered) statements.push(database.insert(tombstones).values({ entryId: id, deletedAt }));
  await runBatch(database, statements);
  if (!objects) return;
  for (const image of images) await objects.delete(image.id).catch(() => undefined);
}
