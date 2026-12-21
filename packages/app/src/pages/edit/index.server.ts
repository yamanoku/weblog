import { HTTPException } from "hono/http-exception";
import { defineHandler } from "void";
import { ValidationError } from "void/handler";
import { articleDeleteId, diaryDeleteId } from "../../domain/edit-article.ts";
import { bookmarkDeleteId } from "../../domain/edit-bookmark.ts";
import { requestHostRole, saveLocation } from "../../domain/hosts.ts";
import { savedEntryHref } from "../../domain/public-article.ts";
import { noteBodyField, noteDeleteId, replyToField } from "../../domain/edit-note.ts";
import { entryImagesFromField } from "../../domain/entry-image.ts";
import { noteImageAlt, noteImageFromField } from "../../domain/note-image.ts";
import { noteImageObjects } from "../../store/note-image-object.ts";
import { deleteBookmarkFromEdit, submitBookmarkFromEdit } from "../../store/edit-bookmark.ts";
import {
  editArticleDatabase,
  deleteArticleFromEdit,
  deleteDiaryFromEdit,
  submitArticleFromEdit,
  submitDiaryFromEdit,
} from "../../store/edit-article.ts";
import {
  deleteNoteFromEdit,
  submitNoteFromEdit,
  submitReplyFromEdit,
} from "../../store/edit-note.ts";

function saveTarget(
  c: { req: { header: (name: string) => string | undefined } },
  entry: { id: string; visibility: string; viewPath?: string | null },
): string {
  const role = requestHostRole(c.req.header("x-forwarded-host") ?? c.req.header("host"));
  return saveLocation(entry, role, savedEntryHref);
}

function postedText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

async function postedRecord(c: {
  req: {
    header: (name: string) => string | undefined;
    json: () => Promise<unknown>;
    parseBody: () => Promise<Record<string, unknown>>;
  };
}): Promise<{ posted: Record<string, unknown>; json: boolean }> {
  const type = (c.req.header("content-type") ?? "").toLowerCase();
  if (type.includes("application/json")) {
    const payload = await c.req.json().catch(() => null);
    const posted =
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)
        : {};
    return { posted, json: true };
  }
  return { posted: await c.req.parseBody(), json: false };
}

function imageFailure(error: string): never {
  if (error === "image_store") throw new HTTPException(503, { message: "store_unavailable" });
  throw new ValidationError({ entryImages: error });
}

export const loader = defineHandler(async () => ({}));

export const actions = {
  default: defineHandler(async (c) => {
    const { posted, json } = await postedRecord(c);
    const images = json ? await entryImagesFromField(posted.entryImages) : null;
    if (images && "error" in images) imageFailure(images.error);
    const result = await submitArticleFromEdit(
      editArticleDatabase(),
      {
        title: postedText(posted.title),
        body: postedText(posted.body),
        visibility: postedText(posted.visibility),
        posted: postedText(posted.posted),
      },
      images && "images" in images ? images.images : null,
      noteImageObjects,
    );
    if ("error" in result) {
      if (result.error === "invalid_posted_date") {
        throw new ValidationError({ posted: result.error });
      }
      if (result.error === "empty_body" || result.error === "invalid_visibility") {
        throw new HTTPException(422, { message: result.error });
      }
      imageFailure(result.error);
    }
    return c.redirect(saveTarget(c, result));
  }),
  diary: defineHandler(async (c) => {
    const { posted, json } = await postedRecord(c);
    const images = json ? await entryImagesFromField(posted.entryImages) : null;
    if (images && "error" in images) imageFailure(images.error);
    const result = await submitDiaryFromEdit(
      editArticleDatabase(),
      {
        title: postedText(posted.title),
        body: postedText(posted.body),
        visibility: postedText(posted.visibility),
      },
      images && "images" in images ? images.images : null,
      noteImageObjects,
    );
    if ("error" in result) {
      if (result.error === "empty_body" || result.error === "invalid_visibility") {
        throw new HTTPException(422, { message: result.error });
      }
      imageFailure(result.error);
    }
    return c.redirect(saveTarget(c, result));
  }),
  note: defineHandler(async (c) => {
    const type = (c.req.header("content-type") ?? "").toLowerCase();
    // parseBody reads form posts only. The note form sends JSON, which parseBody turns into {}.
    const payload = type.includes("application/json")
      ? await c.req.json().catch(() => null)
      : await c.req.parseBody();
    const image = await noteImageFromField(
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? (payload as { noteImage?: unknown }).noteImage
        : undefined,
    );
    if ("error" in image) throw new ValidationError({ noteBody: image.error });
    const posted = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
    const alt = noteImageAlt(
      (posted as { noteImageAlt?: unknown }).noteImageAlt,
      image.image !== null,
    );
    if ("error" in alt) throw new ValidationError({ noteImageAlt: alt.error });
    const result = await submitNoteFromEdit(
      editArticleDatabase(),
      noteBodyField(payload),
      image.image,
      image.image ? noteImageObjects : null,
      alt.alt,
    );
    if ("error" in result) {
      if (result.error === "image_store") {
        throw new HTTPException(503, { message: "store_unavailable" });
      }
      throw new ValidationError({ noteBody: result.error });
    }
    return c.redirect(saveTarget(c, { id: result.id, visibility: "public", viewPath: null }));
  }),
  reply: defineHandler(async (c) => {
    const type = (c.req.header("content-type") ?? "").toLowerCase();
    const payload = type.includes("application/json")
      ? await c.req.json().catch(() => null)
      : await c.req.parseBody();
    const result = await submitReplyFromEdit(
      editArticleDatabase(),
      noteBodyField(payload),
      replyToField(payload),
    );
    if ("error" in result) {
      if (result.error === "empty_body") return c.redirect(`/e/${result.id}?refused=empty_body`);
      throw new HTTPException(404, { message: "not_found" });
    }
    return c.redirect(saveTarget(c, { id: result.id, visibility: "public", viewPath: null }));
  }),
  deleteDiary: defineHandler(async (c) => {
    const posted = await c.req.parseBody();
    const target = diaryDeleteId(posted);
    if ("error" in target) throw new HTTPException(404, { message: "not_found" });
    const result = await deleteDiaryFromEdit(
      editArticleDatabase(),
      target.id,
      new Date().toISOString(),
      noteImageObjects,
    );
    if ("error" in result) throw new HTTPException(404, { message: "not_found" });
  }),
  deleteArticle: defineHandler(async (c) => {
    const posted = await c.req.parseBody();
    const target = articleDeleteId(posted);
    if ("error" in target) throw new HTTPException(404, { message: "not_found" });
    const result = await deleteArticleFromEdit(
      editArticleDatabase(),
      target.id,
      new Date().toISOString(),
      noteImageObjects,
    );
    if ("error" in result) throw new HTTPException(404, { message: "not_found" });
  }),
  deleteNote: defineHandler(async (c) => {
    const posted = await c.req.parseBody();
    const target = noteDeleteId(posted);
    if ("error" in target) throw new HTTPException(404, { message: "not_found" });
    const result = await deleteNoteFromEdit(
      editArticleDatabase(),
      target.id,
      undefined,
      noteImageObjects,
    );
    if ("error" in result) throw new HTTPException(404, { message: "not_found" });
  }),
  bookmark: defineHandler(async (c) => {
    const { posted, json } = await postedRecord(c);
    const images = json ? await entryImagesFromField(posted.entryImages) : null;
    if (images && "error" in images) imageFailure(images.error);
    const result = await submitBookmarkFromEdit(
      editArticleDatabase(),
      {
        title: postedText(posted.title),
        body: postedText(posted.body),
        bookmarkUrl: postedText(posted.bookmarkUrl),
        visibility: postedText(posted.visibility),
        posted: postedText(posted.posted),
      },
      images && "images" in images ? images.images : null,
      noteImageObjects,
    );
    if ("error" in result) {
      if (result.error === "invalid_posted_date") {
        throw new ValidationError({ posted: result.error });
      }
      if (
        result.error === "image_store" ||
        result.error === "image_type" ||
        result.error === "image_alt_length" ||
        result.error === "og_image"
      ) {
        imageFailure(result.error);
      }
      throw new HTTPException(422, { message: result.error });
    }
    return c.redirect(saveTarget(c, result));
  }),
  deleteBookmark: defineHandler(async (c) => {
    const posted = await c.req.parseBody();
    const target = bookmarkDeleteId(posted);
    if ("error" in target) throw new HTTPException(404, { message: "not_found" });
    const result = await deleteBookmarkFromEdit(
      editArticleDatabase(),
      target.id,
      new Date().toISOString(),
      noteImageObjects,
    );
    if ("error" in result) throw new HTTPException(404, { message: "not_found" });
  }),
};
