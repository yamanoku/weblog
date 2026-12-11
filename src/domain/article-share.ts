import { articleDescription } from "./card-excerpt.ts";
import { noteImageCanonicalUrl } from "./note-image.ts";
import { publicDocumentTitle } from "./public-article.ts";

export const defaultArticleOgImageUrl = "https://weblog.yamanoku.net/default-og-image.png";
export const homeOgImageUrl = "https://weblog.yamanoku.net/og-image-weblog.png";

export type ArticleShare = {
  title: string;
  url: string;
  image: string;
  description: string;
  card: "summary" | "summary_large_image";
};

export type HomeShare = {
  title: string;
  url: string;
  image: string;
  card: "summary_large_image";
};

// Share card for GET /. The image is the shipped site PNG. There is no description.
export function homeShare(title: string, path: string): HomeShare {
  return {
    title,
    url: `https://weblog.yamanoku.net${path}`,
    image: homeOgImageUrl,
    card: "summary_large_image",
  };
}

// One share card for an article. Other kinds get no tags. The image URL is absolute.
export function articleShare(
  entry: { id: string; title?: string | null; kind?: string | null; body?: string | null },
  imageId: string | null,
): ArticleShare | null {
  if (entry.kind !== "article") return null;
  const chosen = imageId ? noteImageCanonicalUrl(imageId) : null;
  return {
    title: publicDocumentTitle(entry),
    url: `https://weblog.yamanoku.net/e/${entry.id}`,
    image: chosen ?? defaultArticleOgImageUrl,
    description: articleDescription(entry.body ?? ""),
    card: chosen ? "summary_large_image" : "summary",
  };
}
