import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, desc, eq } from "void/db";
import { deliveryRecords, entries } from "../db/schema.ts";
import { isReservedTitle } from "../domain/catalog.ts";
import {
  bookmarkFromEditForm,
  bookmarkUpdateFromEditForm,
  type BookmarkCreateForm,
  type BookmarkEditForm,
} from "../domain/edit-bookmark.ts";
import { articlePathTitle } from "../domain/public-article.ts";
import { entryImagesWithoutShare, type EntryImageDraft } from "../domain/entry-image.ts";
import { replaceEntryImages, type EntryImageObjects } from "./entry-images.ts";
import { deleteStoredEntryRows } from "./remove-entry.ts";
import { readStoredEntry, type StoredEntry } from "./entries.ts";
import { applyDayDiary, planDayDiary } from "./day-diary.ts";

export type OwnerBookmark = {
  id: string;
  title: string;
  bookmarkUrl: string;
  visibility: string;
  viewPath: string | null;
  updatedAt: string;
};

export type BookmarkImageError = "image_type" | "image_alt_length" | "image_store" | "og_image";

export type BookmarkEditResult =
  | { entry: StoredEntry }
  | {
      error:
        | "not_found"
        | "missing_title"
        | "missing_bookmark_url"
        | "invalid_visibility"
        | BookmarkImageError;
    };

const failingObjects: EntryImageObjects = {
  async put() {
    throw new Error("image store is missing");
  },
  async delete() {},
};

export async function listBookmarksForEdit(
  database: BetterSQLite3Database,
): Promise<OwnerBookmark[]> {
  const rows = await database
    .select()
    .from(entries)
    .where(eq(entries.kind, "bookmark"))
    .orderBy(desc(entries.createdAt), desc(entries.id));
  return rows.flatMap((row) => {
    if (!row.bookmarkUrl) return [];
    return [
      {
        id: row.id,
        title: row.title,
        bookmarkUrl: row.bookmarkUrl,
        visibility: row.visibility,
        viewPath: row.viewPath,
        updatedAt: row.updatedAt,
      },
    ];
  });
}

export async function submitBookmarkFromEdit(
  database: BetterSQLite3Database,
  form: BookmarkCreateForm,
  images: EntryImageDraft[] | null = null,
  objects: EntryImageObjects | null = null,
): Promise<
  | StoredEntry
  | {
      error:
        | "missing_title"
        | "missing_bookmark_url"
        | "invalid_visibility"
        | "invalid_posted_date"
        | BookmarkImageError;
    }
> {
  const bookmark = bookmarkFromEditForm(form);
  if ("error" in bookmark) return bookmark;
  const now = new Date().toISOString();
  const stamped = bookmark.postedAt ?? now;
  const id = crypto.randomUUID();
  const plan = await planDayDiary(database, {
    kind: "bookmark",
    visibility: bookmark.visibility,
    createdAt: stamped,
    cosensePageId: null,
    inReplyToId: null,
  });
  const values = {
    id,
    kind: "bookmark" as const,
    title: bookmark.title,
    body: bookmark.body,
    visibility: bookmark.visibility,
    bookmarkUrl: bookmark.bookmarkUrl,
    publishedAt: bookmark.visibility === "public" ? stamped : null,
    createdAt: stamped,
    updatedAt: now,
    viewPath: await bookmarkViewPath(database, id, bookmark.title, bookmark.visibility),
  };
  if (images) {
    const written = await replaceEntryImages(
      database,
      id,
      entryImagesWithoutShare(images),
      objects ?? failingObjects,
      [database.insert(entries).values(values)],
    );
    if ("error" in written) {
      if (written.error === "image_store" && written.committed) {
        await deleteStoredEntryRows(database, id, "bookmark", now, false, objects);
      }
      return { error: written.error };
    }
  } else {
    await database.insert(entries).values(values);
  }
  await applyDayDiary(database, plan, now);
  const saved = await readStoredEntry(database, id);
  if (!saved) throw new Error("entry was not stored");
  return saved;
}

export async function updateBookmarkFromEdit(
  database: BetterSQLite3Database,
  id: string,
  form: BookmarkEditForm,
  now = new Date().toISOString(),
  images: EntryImageDraft[] | null = null,
  objects: EntryImageObjects | null = null,
): Promise<BookmarkEditResult> {
  const found = await database.select().from(entries).where(eq(entries.id, id));
  const current = found[0];
  if (!current || current.kind !== "bookmark") return { error: "not_found" };
  const update = bookmarkUpdateFromEditForm(form);
  if ("error" in update) return update;
  const plan = await planDayDiary(database, {
    kind: current.kind,
    visibility: update.visibility,
    createdAt: current.createdAt,
    cosensePageId: current.cosensePageId,
    inReplyToId: current.inReplyToId,
  });
  const publishedAt =
    update.visibility === "public"
      ? current.visibility === "public" && current.publishedAt
        ? current.publishedAt
        : now
      : null;
  const viewPath = await bookmarkViewPath(database, id, update.title, update.visibility);
  const entryWrite = database
    .update(entries)
    .set({
      title: update.title,
      body: update.body,
      visibility: update.visibility,
      bookmarkUrl: update.bookmarkUrl,
      publishedAt,
      viewPath,
      updatedAt: now,
    })
    .where(and(eq(entries.id, id), eq(entries.kind, "bookmark")));
  if (images) {
    const written = await replaceEntryImages(
      database,
      id,
      entryImagesWithoutShare(images),
      objects ?? failingObjects,
      [entryWrite],
    );
    if ("error" in written) {
      if (written.error === "image_store" && written.committed) {
        await database
          .update(entries)
          .set({
            title: current.title,
            body: current.body,
            visibility: current.visibility,
            bookmarkUrl: current.bookmarkUrl,
            publishedAt: current.publishedAt,
            viewPath: current.viewPath,
            updatedAt: current.updatedAt,
          })
          .where(and(eq(entries.id, id), eq(entries.kind, "bookmark")));
      }
      return { error: written.error };
    }
  } else {
    await entryWrite;
  }
  const saved = await readStoredEntry(database, id);
  if (!saved) return { error: "not_found" };
  await applyDayDiary(database, plan, now);
  return { entry: saved };
}

export async function deleteBookmarkFromEdit(
  database: BetterSQLite3Database,
  id: string,
  deletedAt = new Date().toISOString(),
  objects: EntryImageObjects | null = null,
): Promise<{ ok: true } | { error: "not_found" }> {
  const current = await readStoredEntry(database, id);
  if (!current || current.kind !== "bookmark") return { error: "not_found" };
  const plan = await planDayDiary(database, {
    kind: current.kind,
    visibility: current.visibility,
    createdAt: current.createdAt,
    cosensePageId: await bookmarkCosensePageId(database, id),
    inReplyToId: current.inReplyToId,
  });
  if (plan) plan.allowCreate = false;
  const delivered = await database
    .select()
    .from(deliveryRecords)
    .where(eq(deliveryRecords.entryId, id));
  await deleteStoredEntryRows(database, id, "bookmark", deletedAt, delivered.length > 0, objects);
  await applyDayDiary(database, plan, deletedAt);
  return { ok: true };
}

async function bookmarkCosensePageId(
  database: BetterSQLite3Database,
  id: string,
): Promise<string | null> {
  const found = await database
    .select({ cosensePageId: entries.cosensePageId })
    .from(entries)
    .where(eq(entries.id, id));
  return found[0]?.cosensePageId ?? null;
}

async function bookmarkViewPath(
  database: BetterSQLite3Database,
  id: string,
  title: string,
  visibility: string,
): Promise<string | null> {
  if (visibility !== "public") return null;
  const path = articlePathTitle(title);
  if (path.length === 0 || isReservedTitle(path)) return null;
  const taken = await database.select().from(entries).where(eq(entries.viewPath, path));
  if (taken.some((row) => row.id !== id)) return null;
  return path;
}
