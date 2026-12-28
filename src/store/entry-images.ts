import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, asc, eq, inArray } from "void/db";
import { noteImages } from "../db/schema.ts";
import { noteImagePath, type NoteImageBytes } from "../domain/note-image.ts";
import { runBatch } from "./write-batch.ts";

export type EntryImageObjects = {
  put(id: string, image: NoteImageBytes): Promise<void>;
  delete(id: string): Promise<void>;
};

export type EntryImageView = {
  href: string;
  alt: string;
};

type EntryImageWrite = {
  id: string;
  alt: string;
  image: NoteImageBytes | null;
  og: boolean;
};

export type EntryImageWriteResult =
  | { ok: true }
  | { error: "image_type" | "og_image" }
  | { error: "image_store"; committed: boolean };

export async function entryImageViews(
  database: BetterSQLite3Database,
  ids: string[],
): Promise<Map<string, EntryImageView[]>> {
  const views = new Map<string, EntryImageView[]>();
  if (ids.length === 0) return views;
  const rows = await database
    .select({
      id: noteImages.id,
      entryId: noteImages.entryId,
      altText: noteImages.altText,
    })
    .from(noteImages)
    .where(inArray(noteImages.entryId, ids))
    .orderBy(asc(noteImages.position), asc(noteImages.id));
  for (const row of rows) {
    const list = views.get(row.entryId) ?? [];
    list.push({ href: noteImagePath(row.id), alt: row.altText });
    views.set(row.entryId, list);
  }
  return views;
}

export async function entryImagesForEdit(
  database: BetterSQLite3Database,
  entryId: string,
): Promise<{ id: string; alt: string; og: boolean }[]> {
  const rows = await database
    .select({ id: noteImages.id, altText: noteImages.altText, ogImage: noteImages.ogImage })
    .from(noteImages)
    .where(eq(noteImages.entryId, entryId))
    .orderBy(asc(noteImages.position), asc(noteImages.id));
  return rows.map((row) => ({ id: row.id, alt: row.altText, og: row.ogImage === 1 }));
}

export async function articleOgImageId(
  database: BetterSQLite3Database,
  entryId: string,
): Promise<string | null> {
  const rows = await database
    .select({ id: noteImages.id })
    .from(noteImages)
    .where(and(eq(noteImages.entryId, entryId), eq(noteImages.ogImage, 1)))
    .limit(1);
  return rows[0]?.id ?? null;
}

// Replaces the entry's images in the given order. A new id needs bytes.
// Bytes on an id this entry already owns are refused before any write.
// alongside runs in that same batch, so the entry row and the image rows commit together.
export async function replaceEntryImages(
  database: BetterSQLite3Database,
  entryId: string,
  images: EntryImageWrite[],
  objects: EntryImageObjects,
  alongside: readonly object[] = [],
): Promise<EntryImageWriteResult> {
  if (images.filter((image) => image.og).length > 1) return { error: "og_image" };
  const current = await database.select().from(noteImages).where(eq(noteImages.entryId, entryId));
  const owned = new Map(current.map((row) => [row.id, row]));
  for (const image of images) {
    if (!owned.has(image.id)) {
      const taken = await database.select().from(noteImages).where(eq(noteImages.id, image.id));
      if (taken.length > 0 || !image.image) return { error: "image_type" };
    }
  }
  if (images.some((image) => image.image && owned.has(image.id))) return { error: "image_type" };
  const fresh = images.filter((image) => image.image);
  try {
    for (const image of fresh) {
      if (image.image) await objects.put(image.id, image.image);
    }
  } catch {
    for (const image of fresh) await objects.delete(image.id).catch(() => undefined);
    return { error: "image_store", committed: false };
  }
  const keep = new Set(images.map((image) => image.id));
  const removed = current.filter((row) => !keep.has(row.id));
  const statements: object[] = [];
  for (const [position, image] of images.entries()) {
    const previous = owned.get(image.id);
    const bytes = image.image && !previous ? image.image : null;
    const values = {
      id: image.id,
      entryId,
      position,
      mediaType: bytes?.mediaType ?? previous?.mediaType ?? "",
      byteLength: bytes?.bytes.byteLength ?? previous?.byteLength ?? 0,
      altText: image.alt,
      ogImage: image.og ? 1 : 0,
    };
    statements.push(
      previous
        ? database.update(noteImages).set(values).where(eq(noteImages.id, image.id))
        : database.insert(noteImages).values(values),
    );
  }
  for (const row of removed) {
    statements.push(database.delete(noteImages).where(eq(noteImages.id, row.id)));
  }
  const transactional = typeof (database as { batch?: unknown }).batch === "function";
  try {
    await runBatch(database, [...alongside, ...statements]);
  } catch {
    for (const image of fresh) await objects.delete(image.id).catch(() => undefined);
    return { error: "image_store", committed: !transactional };
  }
  for (const row of removed) await objects.delete(row.id).catch(() => undefined);
  return { ok: true };
}

// One stored image row by image id. The public and owner image routes read it.
export async function readStoredImage(
  database: BetterSQLite3Database,
  id: string,
): Promise<{ entryId: string; mediaType: string } | null> {
  const found = await database.select().from(noteImages).where(eq(noteImages.id, id));
  const row = found[0];
  if (!row) return null;
  return { entryId: row.entryId, mediaType: row.mediaType };
}
