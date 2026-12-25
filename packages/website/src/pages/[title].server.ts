import { HTTPException } from "hono/http-exception";
import {
  catalogEmptyPageLinks,
  catalogRelatedPages,
  catalogSameDayLinks,
  isReservedTitle,
  publicEntryByTitle,
} from "../domain/catalog.ts";
import { adjacentDateTitle, isDatedDiaryTitle } from "../domain/home-calendar.ts";
import { articleShare } from "../domain/article-share.ts";
import { setDocumentCsp } from "../domain/document-csp.ts";
import { editHrefFor, requestHostRole } from "../domain/hosts.ts";
import { publicAbsoluteHref, publicDocumentTitle } from "../domain/public-article.ts";
import { defineHandler } from "void";
import { verifiedOwner } from "../middleware/01.access.ts";
import { editArticleDatabase } from "../store/edit-article.ts";
import { articleOgImageId, entryImageViews } from "../store/entry-images.ts";
import { resolveSpeakerDeckPlayers } from "../domain/speakerdeck.ts";
import { gyazoIndexForBody } from "../store/gyazo-objects.ts";
import { scrapboxIndexForBody } from "../store/scrapbox-objects.ts";
import { pageIconsForBody } from "../store/page-icons.ts";
import {
  listSameDayLinks,
  readPublicEntryByPath,
  readPublicPathRedirect,
} from "../store/entries.ts";
import { listEmptyPageSources, listRelatedPages } from "../store/related-pages.ts";
import { readsDevCatalog } from "../store/read-source.ts";

async function adjacentDiaryHref(
  title: string,
  delta: -1 | 1,
  lookup: (
    date: string,
  ) => { kind: string; title: string } | null | Promise<{ kind: string; title: string } | null>,
): Promise<string | null> {
  const date = adjacentDateTitle(title, delta);
  if (!date) return null;
  const entry = await lookup(date);
  return entry?.kind === "diary" && entry.title === date ? `/${date}` : null;
}

function editableKind(kind: string | undefined): boolean {
  return kind === "article" || kind === "diary" || kind === "bookmark" || kind === "page";
}

function emptyTitlePage(
  c: { header: (name: string, value: string) => void },
  title: string,
  owner: boolean,
  hostRole: string,
  related: { id: string; href: string; text: string }[],
) {
  if (owner) {
    c.header("cache-control", "private, no-store");
    c.header("vary", "Cookie");
  }
  return {
    entry: null,
    owner,
    hostRole,
    editHref: null,
    headTitle: publicDocumentTitle({ title }),
    requestedTitle: title,
    sameDay: [],
    related,
    share: null,
  };
}

const shippedFiles = new Set([
  "default-og-image.png",
  "og-image-weblog.png",
  "manifest.webmanifest",
]);

// The title page matches one path segment before static assets. These reserved
// names are files in public/, so the asset binding returns them.
async function shippedFile(env: unknown, url: string, title: string): Promise<Response | null> {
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
  // The public host does not read the admin session. Local `vp dev` has no Access login.
  const hostRole = requestHostRole(c.req.header("x-forwarded-host") ?? c.req.header("host"));
  const owner = hostRole === "public" ? false : readsDevCatalog() || (await verifiedOwner(c));
  if (readsDevCatalog()) {
    const entry = publicEntryByTitle(title);
    if (!entry) {
      const related = catalogEmptyPageLinks(title);
      return emptyTitlePage(c, title, owner, hostRole, related);
    }
    if (owner && editableKind(entry.kind)) {
      c.header("cache-control", "private, no-store");
      c.header("vary", "Cookie");
    }
    if (hostRole !== "write") setDocumentCsp(c);
    return {
      entry,
      owner,
      hostRole,
      editHref: editHrefFor(entry.id, entry.kind, hostRole, owner),
      headTitle: publicDocumentTitle(entry),
      requestedTitle: "",
      sameDay: isDatedDiaryTitle(entry) ? catalogSameDayLinks(entry.title) : [],
      adjacentDiaries: isDatedDiaryTitle(entry)
        ? {
            previous: await adjacentDiaryHref(entry.title, -1, publicEntryByTitle),
            next: await adjacentDiaryHref(entry.title, 1, publicEntryByTitle),
          }
        : { previous: null, next: null },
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
    const related = await listEmptyPageSources(editArticleDatabase(), title);
    return emptyTitlePage(c, title, owner, hostRole, related);
  }
  if (owner && editableKind(entry.kind)) {
    c.header("cache-control", "private, no-store");
    c.header("vary", "Cookie");
  }
  if (hostRole !== "write") setDocumentCsp(c);
  const images =
    entry.kind === "bookmark"
      ? ((await entryImageViews(editArticleDatabase(), [entry.id])).get(entry.id) ?? [])
      : [];
  const gyazo = await gyazoIndexForBody(editArticleDatabase(), entry.body);
  const scrapbox =
    entry.kind === "note" ? {} : await scrapboxIndexForBody(editArticleDatabase(), entry.body);
  const icons =
    entry.kind === "note" ? {} : await pageIconsForBody(editArticleDatabase(), entry.body);
  const speakerdeck =
    entry.kind === "note"
      ? {}
      : await resolveSpeakerDeckPlayers([entry.body, entry.bookmarkUrl ?? ""]);
  return {
    entry: { ...entry, images, gyazo, scrapbox, speakerdeck, icons },
    owner,
    hostRole,
    editHref: editHrefFor(entry.id, entry.kind, hostRole, owner),
    headTitle: publicDocumentTitle(entry),
    sameDay: isDatedDiaryTitle(entry)
      ? await listSameDayLinks(editArticleDatabase(), entry.title)
      : [],
    adjacentDiaries: isDatedDiaryTitle(entry)
      ? {
          previous: await adjacentDiaryHref(entry.title, -1, (date) =>
            readPublicEntryByPath(editArticleDatabase(), date),
          ),
          next: await adjacentDiaryHref(entry.title, 1, (date) =>
            readPublicEntryByPath(editArticleDatabase(), date),
          ),
        }
      : { previous: null, next: null },
    related: await listRelatedPages(editArticleDatabase(), entry),
    share: articleShare(
      entry,
      entry.kind === "article" ? await articleOgImageId(editArticleDatabase(), entry.id) : null,
    ),
  };
});
