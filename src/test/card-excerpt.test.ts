import assert from "node:assert/strict";
import { test } from "vitest";
import { cardBodyExcerpt, cardBodyLimit } from "../domain/card-excerpt.ts";

test("a home card keeps at most 100 characters of the body", () => {
  const body = "あ".repeat(cardBodyLimit);
  assert.equal(cardBodyExcerpt(body), body);
  assert.equal(cardBodyExcerpt(`${body}い`), `${body}…`);
  assert.equal([...cardBodyExcerpt(`${body}い`)].length, cardBodyLimit + 1);

  const spaced = cardBodyExcerpt("一行目\n\n二行目");
  assert.equal(spaced, "一行目 二行目");

  const article = cardBodyExcerpt(
    `# 見出し\n\n**太字**と[表示](https://example.com/${"x".repeat(80)})`,
  );
  assert.equal(article.startsWith("見出し 太字と表示"), true);
  assert.equal(article.includes("https://"), false);
  assert.equal(article.includes("**"), false);

  const page = cardBodyExcerpt("2025-01-01\n[大晦日](/大晦日) と [https://gyazo.com/abc]");
  assert.equal(page, "2025-01-01 大晦日 と [https://gyazo.com/abc]");

  const image = cardBodyExcerpt("![画素](/note-images/abc)\n\n本文");
  assert.equal(image, "画素 本文");
  assert.equal(cardBodyExcerpt("   \n"), "");
});
