import { isReservedTitle } from "./catalog.ts";
import { writeOrigin, type HostRole } from "./hosts.ts";

const documentHost = "weblog.yamanoku.net";

// A missing entry has no title to show. An empty title uses the canonical URL.
export function publicDocumentTitle(
  entry: { title?: string | null; id?: string | null } | null,
): string {
  const title = entry?.title?.trim() ?? "";
  if (title.length > 0) return `${title} - ${documentHost}`;
  if (entry?.id) return `https://${documentHost}/e/${entry.id}`;
  return documentHost;
}

// The title path is the title with spaces written as underscores.
export function articlePathTitle(title: string): string {
  return title.replaceAll(" ", "_");
}

export function publicArticleHref(article: { id: string; title: string }): string {
  const path = articlePathTitle(article.title);
  if (path.length === 0 || isReservedTitle(path)) return "/e/" + article.id;
  return "/" + encodeURIComponent(path);
}

// A missing title opens the article form with that path title already filled in.
// The public host cannot carry the write-host cookie, so its link is absolute.
export function missingTitleCreateHref(title: string, role: HostRole = "local"): string {
  const path = `/new?title=${encodeURIComponent(title)}`;
  if (role === "public") return `${writeOrigin}${path}`;
  return path;
}

// A public bookmark title opens the site URL. Other kinds stay on this host.
export function publicEntryHref(entry: {
  id: string;
  title: string;
  kind?: string;
  bookmarkUrl?: string | null;
}): string {
  const site = entry.kind === "bookmark" ? externalBookmarkHref(entry.bookmarkUrl) : null;
  if (site) return site;
  return publicArticleHref(entry);
}

export function externalBookmarkHref(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) return trimmed;
  return null;
}

// A public article is shown at /{title} when that path is its title path.
export function publicArticleMatchesPath(title: string, pathTitle: string): boolean {
  return articlePathTitle(title) === pathTitle;
}

// After a successful save, a public entry with a view path opens that path.
// A draft, a note, and a public entry with no view path open the canonical URL.
export function savedEntryHref(entry: {
  id: string;
  visibility: string;
  viewPath?: string | null;
}): string {
  const path = entry.viewPath ?? "";
  if (entry.visibility === "public" && path.length > 0) return `/${encodeURIComponent(path)}`;
  return `/e/${entry.id}`;
}

// A renamed public path sends the reader to the current view path, or the canonical URL.
export function publicAbsoluteHref(entry: { id: string; viewPath?: string | null }): string {
  const path = entry.viewPath ?? "";
  if (path.length > 0) return `https://${documentHost}/${encodeURIComponent(path)}`;
  return `https://${documentHost}/e/${entry.id}`;
}
