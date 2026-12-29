import { HTTPException } from "hono/http-exception";
import { defineHandler } from "void";
import {
  catalogRelatedPages,
  catalogSameDayLinks,
  entryById,
  publicEntryByTitle,
} from "../../domain/catalog.ts";
import { adjacentDiaryHref, isDatedDiaryTitle } from "../../domain/home-calendar.ts";
import { articleShare } from "../../domain/article-share.ts";
import { setDocumentCsp } from "../../domain/document-csp.ts";
import { editHrefFor, requestHostRole } from "../../domain/hosts.ts";
import { publicAbsoluteHref, publicDocumentTitle } from "../../domain/public-article.ts";
import { verifiedOwner } from "../../middleware/01.access.ts";
import { editArticleDatabase } from "../../store/edit-article.ts";
import { articleOgImageId, entryImageViews } from "../../store/entry-images.ts";
import { resolveSpeakerDeckPlayers } from "../../domain/speakerdeck.ts";
import { gyazoIndexForBody } from "../../store/gyazo-objects.ts";
import { scrapboxIndexForBody } from "../../store/scrapbox-objects.ts";
import { pageIconsForBody } from "../../store/page-icons.ts";
import {
  hasTombstone,
  listSameDayLinks,
  readPublicEntryByPath,
  readStoredEntry,
  type StoredEntry,
} from "../../store/entries.ts";
import { listRelatedPages } from "../../store/related-pages.ts";
import { readsDevCatalog } from "../../store/read-source.ts";

function editableKind(kind: string | undefined): boolean {
  return kind === "article" || kind === "diary" || kind === "bookmark" || kind === "page";
}

function datedDiaryLinks(entry: { kind: string; title: string } | null | undefined): string | null {
  if (!entry || !isDatedDiaryTitle(entry)) return null;
  return entry.title;
}

function privateOwner(c: { header: (name: string, value: string) => void }) {
  c.header("cache-control", "private, no-store");
  c.header("vary", "Cookie");
}

async function renderedEntry(stored: StoredEntry) {
  const images =
    stored.kind === "bookmark"
      ? ((await entryImageViews(editArticleDatabase(), [stored.id])).get(stored.id) ?? [])
      : [];
  const gyazo = await gyazoIndexForBody(editArticleDatabase(), stored.body);
  const scrapbox = await scrapboxIndexForBody(editArticleDatabase(), stored.body);
  const icons = await pageIconsForBody(editArticleDatabase(), stored.body);
  const speakerdeck = await resolveSpeakerDeckPlayers([stored.body, stored.bookmarkUrl ?? ""]);
  return {
    id: stored.id,
    title: stored.title,
    kind: stored.kind,
    body: stored.body,
    bookmarkUrl: stored.bookmarkUrl,
    createdAt: stored.createdAt,
    images,
    gyazo,
    scrapbox,
    icons,
    speakerdeck,
  };
}

export const loader = defineHandler(async (c) => {
  const id = c.req.param("id") ?? "";
  const hostRole = requestHostRole(c.req.header("x-forwarded-host") ?? c.req.header("host"));
  const owner = hostRole === "public" ? false : readsDevCatalog() || (await verifiedOwner(c));
  if (hostRole === "write" && !owner) {
    throw new HTTPException(404, { message: "Not found" });
  }
  if (readsDevCatalog()) {
    const entry = entryById(id);
    const showEdit = owner && editableKind(entry?.kind);
    if (showEdit || entry?.visibility === "draft") privateOwner(c);
    if (entry?.visibility === "public" && hostRole !== "write") setDocumentCsp(c);
    const date = datedDiaryLinks(entry);
    return {
      entry,
      owner: showEdit,
      editHref: editHrefFor(entry?.id ?? "", entry?.kind, hostRole, owner),
      draft: entry?.visibility === "draft",
      headTitle: publicDocumentTitle(entry),
      sameDay: date ? catalogSameDayLinks(date) : [],
      adjacentDiaries: date
        ? {
            previous: await adjacentDiaryHref(date, -1, publicEntryByTitle),
            next: await adjacentDiaryHref(date, 1, publicEntryByTitle),
          }
        : { previous: null, next: null },
      related: entry ? catalogRelatedPages(entry) : [],
      share: entry ? articleShare(entry, null) : null,
    };
  }
  const stored = await readStoredEntry(editArticleDatabase(), id);
  if (hostRole === "write" && stored && stored.visibility === "public") {
    return c.redirect(publicAbsoluteHref(stored), 302);
  }
  if (stored && (stored.visibility === "public" || (stored.visibility === "draft" && owner))) {
    const showEdit = owner && editableKind(stored.kind);
    if (showEdit || stored.visibility === "draft") privateOwner(c);
    if (stored.visibility === "public" && hostRole !== "write") setDocumentCsp(c);
    const date = datedDiaryLinks(stored);
    return {
      entry: await renderedEntry(stored),
      owner: showEdit,
      editHref: editHrefFor(stored.id, stored.kind, hostRole, owner),
      draft: stored.visibility === "draft",
      headTitle: publicDocumentTitle({ title: stored.title, id }),
      sameDay: date ? await listSameDayLinks(editArticleDatabase(), date) : [],
      adjacentDiaries: date
        ? {
            previous: await adjacentDiaryHref(date, -1, (adjacentDate) =>
              readPublicEntryByPath(editArticleDatabase(), adjacentDate),
            ),
            next: await adjacentDiaryHref(date, 1, (adjacentDate) =>
              readPublicEntryByPath(editArticleDatabase(), adjacentDate),
            ),
          }
        : { previous: null, next: null },
      related: await listRelatedPages(editArticleDatabase(), stored),
      share: articleShare(
        stored,
        stored.kind === "article" ? await articleOgImageId(editArticleDatabase(), stored.id) : null,
      ),
    };
  }
  if (await hasTombstone(editArticleDatabase(), id)) {
    throw new HTTPException(410, { message: "Gone" });
  }
  throw new HTTPException(404, { message: "Not found" });
});
