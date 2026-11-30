import { articleDescription } from "./card-excerpt.ts";
import { noteImageCanonicalUrl } from "./note-image.ts";
import { publicDocumentTitle } from "./public-article.ts";

export const defaultArticleOgImageUrl = "https://weblog.yamanoku.net/default-og-image.png";

export type ArticleShare = {
  title: string;
  url: string;
  image: string;
  description: string;
  card: "summary" | "summary_large_image";
};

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
