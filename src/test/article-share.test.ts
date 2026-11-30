import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vitest";
import { articleShare, defaultArticleOgImageUrl } from "../domain/article-share.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));

test("an article share card uses the chosen image or the default png", () => {
  const imageId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
  assert.deepEqual(
    articleShare({ id: imageId, title: "見出し", kind: "article" }, imageId),
    {
      title: "見出し - weblog.yamanoku.net",
      url: `https://weblog.yamanoku.net/e/${imageId}`,
      image: `https://weblog.yamanoku.net/note-images/${imageId}`,
      card: "summary_large_image",
    },
  );
  assert.deepEqual(articleShare({ id: "plain", title: "見出し", kind: "article" }, null), {
    title: "見出し - weblog.yamanoku.net",
    url: "https://weblog.yamanoku.net/e/plain",
    image: defaultArticleOgImageUrl,
    card: "summary",
  });
  assert.equal(articleShare({ id: "day", title: "2026-11-21", kind: "diary" }, imageId), null);
  assert.equal(defaultArticleOgImageUrl, "https://weblog.yamanoku.net/default-og-image.png");
});

test("article html emits the share tags and only the article form offers the checkbox", () => {
  const share = readFileSync(join(rootDir, "ui/article-share.svelte"), "utf8");
  assert.match(share, /name="twitter:card"/);
  assert.match(share, /property="og:title"/);
  assert.match(share, /property="og:image"/);
  assert.match(share, /name="twitter:image"/);
  assert.equal(share.includes("og:description"), false);
  assert.equal(share.includes("twitter:description"), false);
  const title = readFileSync(join(rootDir, "pages/[title].svelte"), "utf8");
  const canonical = readFileSync(join(rootDir, "pages/e/[id].svelte"), "utf8");
  assert.match(title, /<ArticleShare \{share\} \/>/);
  assert.match(canonical, /<ArticleShare \{share\} \/>/);
  const field = readFileSync(join(rootDir, "ui/entry-images-field.svelte"), "utf8");
  assert.match(field, /OG画像にする/);
  assert.match(field, /\{#if shareImage\}/);
  const create = readFileSync(join(rootDir, "pages/new/index.svelte"), "utf8");
  assert.match(create, /inputId="article-image"[\s\S]*shareImage=\{true\}/);
  assert.equal(create.includes('inputId="diary-image"\n            shareImage'), false);
  const edit = readFileSync(join(rootDir, "pages/edit/[id].svelte"), "utf8");
  assert.match(edit, /shareImage=\{entry\.kind === "article"\}/);
});
