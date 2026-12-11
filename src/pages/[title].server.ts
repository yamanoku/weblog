import { HTTPException } from "hono/http-exception";
import {
  catalogEmptyPageLinks,
  catalogRelatedPages,
  catalogSameDayLinks,
  isReservedTitle,
  publicEntryByTitle,
} from "../domain/catalog.ts";
import { isDatedDiaryTitle } from "../domain/home-calendar.ts";
import { articleShare } from "../domain/article-share.ts";
import { publicAbsoluteHref, publicDocumentTitle } from "../domain/public-article.ts";
import { defineHandler } from "void";
import { verifiedOwner } from "../middleware/01.access.ts";
import { editArticleDatabase } from "../store/edit-article.ts";
import { articleOgImageId, entryImageViews } from "../store/entry-images.ts";
import { resolveSpeakerDeckPlayers } from "../domain/speakerdeck.ts";
import { gyazoIndexForBody } from "../store/gyazo-objects.ts";
import { pageIconsForBody } from "../store/page-icons.ts";
import {
  listSameDayLinks,
  publicComparisonKeyHeld,
  readPublicEntryByPath,
  readPublicPathRedirect,
} from "../store/entries.ts";
import { listEmptyPageSources, listRelatedPages } from "../store/related-pages.ts";
import { readsDevCatalog } from "../store/read-source.ts";

function editableKind(kind: string | undefined): boolean {
  return kind === "article" || kind === "diary" || kind === "bookmark" || kind === "page";
}

function missingTitleResponse(): Response {
  return new Response(
    "<!doctype html><html lang=\"ja\"><meta charset=\"utf-8\"><title>見つかりません</title><p>見つかりません</p>",
    {
      status: 404,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-cache",
      },
    },
  );
}

function emptyTitlePage(
  c: { header: (name: string, value: string) => void },
  title: string,
  owner: boolean,
  related: { id: string; href: string; text: string }[],
) {
  if (owner) {
    c.header("cache-control", "private, no-store");
    c.header("vary", "Cookie");
  }
  return {
    entry: null,
    owner,
    headTitle: publicDocumentTitle({ title }),
    requestedTitle: title,
    sameDay: [],
    related,
    share: null,
  };
}

const shippedFiles = new Set(["default-og-image.png", "og-image-weblog.png", "manifest.webmanifest"]);

// The title page matches one path segment before static assets. These reserved
// names are files in public/, so the asset binding returns them.
async function shippedFile(
  env: unknown,
  url: string,
  title: string,
): Promise<Response | null> {
  if (!shippedFiles.has(title)) return null;
  if (!env || typeof env !== "object" || !("ASSETS" in env)) return null;
  const assets = (env as { ASSETS?: { fetch?: (input: Request) => Promise<Response> } }).ASSETS;
  if (!assets?.fetch) return null;
  const response = await assets.fetch(new Request(url, { method: "GET" }));
  if (!response.ok) return null;
  return response;
}

export const loader = defineHandler(async (c) => {
  const title = c.req.param("title") ?? "";
  if (isReservedTitle(title)) {
    const file = await shippedFile(c.env, c.req.url, title);
    if (file) return file;
    throw new HTTPException(404, { message: "Not a title" });
  }
  // Local `vp dev` has no Access login. A deployed title page includes the link only for the owner.
  const owner = readsDevCatalog() || (await verifiedOwner(c));
  if (readsDevCatalog()) {
    const entry = publicEntryByTitle(title);
    if (!entry) {
      const related = catalogEmptyPageLinks(title);
      if (related.length === 0) throw new HTTPException(404, { res: missingTitleResponse() });
      return emptyTitlePage(c, title, owner, related);
    }
    if (owner && editableKind(entry.kind)) {
      c.header("cache-control", "private, no-store");
      c.header("vary", "Cookie");
    }
    return {
      entry,
      owner,
      headTitle: publicDocumentTitle(entry),
      requestedTitle: "",
      sameDay: isDatedDiaryTitle(entry) ? catalogSameDayLinks(entry.title) : [],
      related: catalogRelatedPages(entry),
      share: articleShare(entry, null),
    };
  }
  const entry = await readPublicEntryByPath(editArticleDatabase(), title);
  if (!entry) {
    const redirect = await readPublicPathRedirect(editArticleDatabase(), title);
    if (redirect) {
      c.header("cache-control", "no-cache");
      return c.redirect(publicAbsoluteHref(redirect), 301);
    }
    if (await publicComparisonKeyHeld(editArticleDatabase(), title)) {
      throw new HTTPException(404, { res: missingTitleResponse() });
    }
    const related = await listEmptyPageSources(editArticleDatabase(), title);
    if (related.length === 0) throw new HTTPException(404, { res: missingTitleResponse() });
    return emptyTitlePage(c, title, owner, related);
  }
  if (owner && editableKind(entry.kind)) {
    c.header("cache-control", "private, no-store");
    c.header("vary", "Cookie");
  }
  const images =
    entry.kind === "bookmark"
      ? ((await entryImageViews(editArticleDatabase(), [entry.id])).get(entry.id) ?? [])
      : [];
  const gyazo = await gyazoIndexForBody(editArticleDatabase(), entry.body);
  const icons =
    entry.kind === "note" ? {} : await pageIconsForBody(editArticleDatabase(), entry.body);
  const speakerdeck =
    entry.kind === "note"
      ? {}
      : await resolveSpeakerDeckPlayers([entry.body, entry.bookmarkUrl ?? ""]);
  return {
    entry: { ...entry, images, gyazo, speakerdeck, icons },
    owner,
    headTitle: publicDocumentTitle(entry),
    sameDay: isDatedDiaryTitle(entry)
      ? await listSameDayLinks(editArticleDatabase(), entry.title)
      : [],
    related: await listRelatedPages(editArticleDatabase(), entry),
    share: articleShare(
      entry,
      entry.kind === "article" ? await articleOgImageId(editArticleDatabase(), entry.id) : null,
    ),
  };
});
