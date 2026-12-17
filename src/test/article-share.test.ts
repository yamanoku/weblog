import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import { test } from "vitest";
import { articleShare, defaultArticleOgImageUrl, homeShare } from "../domain/article-share.ts";
import { articleDescriptionLimit } from "../domain/card-excerpt.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));

test("an article share card uses the chosen image or the default png", () => {
  const imageId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
  assert.deepEqual(
    articleShare(
      { id: imageId, title: "見出し", kind: "article", body: "![画素](/note-images/abc)\n\n本文" },
      imageId,
    ),
    {
      title: "見出し - weblog.yamanoku.net",
      url: `https://weblog.yamanoku.net/e/${imageId}`,
      image: `https://weblog.yamanoku.net/note-images/${imageId}`,
      description: "画素 本文",
      card: "summary_large_image",
    },
  );
  const long = "あ".repeat(articleDescriptionLimit + 20);
  const longShare = articleShare(
    { id: "plain", title: "見出し", kind: "article", body: long },
    null,
  );
  assert.equal(longShare?.description, "あ".repeat(articleDescriptionLimit));
  assert.equal([...(longShare?.description ?? "")].length, articleDescriptionLimit);
  assert.equal(longShare?.description?.includes("…"), false);
  assert.deepEqual(
    articleShare({ id: "plain", title: "見出し", kind: "article", body: "   \n" }, null),
    {
      title: "見出し - weblog.yamanoku.net",
      url: "https://weblog.yamanoku.net/e/plain",
      image: defaultArticleOgImageUrl,
      description: "",
      card: "summary",
    },
  );
  assert.equal(articleShare({ id: "day", title: "2026-11-21", kind: "diary" }, imageId), null);
  assert.equal(defaultArticleOgImageUrl, "https://weblog.yamanoku.net/default-og-image.png");
  assert.deepEqual(homeShare("2026年12月 - weblog.yamanoku.net", "/"), {
    title: "2026年12月 - weblog.yamanoku.net",
    url: "https://weblog.yamanoku.net/",
    image: "https://weblog.yamanoku.net/og-image-weblog.png",
    card: "summary_large_image",
  });
  assert.equal(
    homeShare("2026年10月 - weblog.yamanoku.net", "/?month=2026-10").url,
    "https://weblog.yamanoku.net/?month=2026-10",
  );
});

test("article html emits the share tags and only the article form offers the checkbox", () => {
  const share = readFileSync(join(rootDir, "ui/article-share.svelte"), "utf8");
  assert.match(share, /name="twitter:card"/);
  assert.match(share, /property="og:title"/);
  assert.match(share, /property="og:image"/);
  assert.match(share, /name="twitter:image"/);
  assert.match(share, /\{#if share\.description\}/);
  assert.match(share, /property="og:description"/);
  assert.match(share, /name="twitter:description" content=\{share\.description\}/);
  const title = readFileSync(join(rootDir, "pages/[title].svelte"), "utf8");
  const canonical = readFileSync(join(rootDir, "pages/e/[id].svelte"), "utf8");
  assert.match(title, /<ArticleShare \{share\} \/>/);
  assert.match(canonical, /<ArticleShare \{share\} \/>/);
  const home = readFileSync(join(rootDir, "pages/index.svelte"), "utf8");
  const homeTags = readFileSync(join(rootDir, "ui/home-share.svelte"), "utf8");
  assert.match(home, /<HomeShareTags \{share\} \/>/);
  assert.match(homeTags, /content="website"/);
  assert.match(homeTags, /content=\{share\.card\}/);
  assert.equal(homeTags.includes("og:description"), false);
  const titleLoader = readFileSync(join(rootDir, "pages/[title].server.ts"), "utf8");
  assert.match(titleLoader, /og-image-weblog\.png/);
  assert.match(titleLoader, /ASSETS/);
  const field = readFileSync(join(rootDir, "ui/entry-images-field.svelte"), "utf8");
  assert.match(field, /OG画像にする/);
  assert.match(field, /\{#if shareImage\}/);
  const create = readFileSync(join(rootDir, "pages/new/index.svelte"), "utf8");
  assert.match(create, /inputId="article-image"[\s\S]*shareImage=\{true\}/);
  assert.equal(create.includes('inputId="diary-image"\n            shareImage'), false);
  const edit = readFileSync(join(rootDir, "pages/edit/[id].svelte"), "utf8");
  assert.match(edit, /shareImage=\{entry\.kind === "article"\}/);
});
