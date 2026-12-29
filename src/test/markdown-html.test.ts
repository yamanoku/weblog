import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import { test } from "vitest";
import { markdownToHtml } from "../domain/markdown-html.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));

const markdown = [
  "# Heading",
  "",
  "- item",
  "- another item",
  "",
  "[example](https://example.com/path)",
  "",
  "```",
  "const value = 1;",
  "```",
  "",
].join("\n");

test("article markdown becomes html and raw html stays text", () => {
  const html = markdownToHtml(markdown);
  assert.match(html, /<h1>Heading<\/h1>/);
  assert.match(html, /<ul><li>item<\/li><li>another item<\/li><\/ul>/);
  assert.match(html, /<a href="https:\/\/example.com\/path">example<\/a>/);
  assert.match(html, /<pre><code>const value = 1;<\/code><\/pre>/);
  assert.equal(html.includes("<h1>Heading</h1>\n<ul>"), true);

  const written = markdownToHtml("## 実際に\r\nどういう感じで出るのかテスト");
  assert.match(written, /<h2>実際に<\/h2>/);
  assert.match(written, /<p>どういう感じで出るのかテスト<\/p>/);

  const hostile = markdownToHtml("<script>alert(1)</script>\n\n[click](javascript:alert(1))");
  assert.equal(hostile.includes("<script>"), false);
  assert.match(hostile, /&lt;script&gt;/);
  assert.equal(hostile.includes("javascript:"), true);
  assert.equal(hostile.includes('href="javascript:'), false);

  const image = markdownToHtml("![pixel](/note-images/abc)\n\n![](javascript:alert(1))");
  assert.match(image, /<img src="\/note-images\/abc" alt="pixel">/);
  assert.equal(image.includes('src="javascript:'), false);

  const titled = markdownToHtml(
    "[Astroの内部で使われるかもしれない Hono JSX の可能性 by ケンジ/kenji | プロポーザル | Hono Conference 2025 [honoconf](/honoconf) - fortee.jp](https://fortee.jp/honoconf-2025/proposal/1a516dd7-8f53-4b29-95df-d400bc553812)",
  );
  assert.match(
    titled,
    /<a href="https:\/\/fortee\.jp\/honoconf-2025\/proposal\/1a516dd7-8f53-4b29-95df-d400bc553812">Astroの内部で使われるかもしれない Hono JSX の可能性 by ケンジ\/kenji \| プロポーザル \| Hono Conference 2025 honoconf - fortee\.jp<\/a>/,
  );
  assert.equal(titled.includes('href="/honoconf"'), false);
  assert.equal(titled.includes("](https://fortee.jp"), false);

  const discussion = markdownToHtml(
    "[Support JSX syntax for Astro components · withastro roadmap · Discussion [716](/716) · GitHub](https://github.com/withastro/roadmap/discussions/716#discussioncomment-14062964)",
  );
  assert.match(
    discussion,
    /<a href="https:\/\/github\.com\/withastro\/roadmap\/discussions\/716#discussioncomment-14062964">Support JSX syntax for Astro components · withastro roadmap · Discussion 716 · GitHub<\/a>/,
  );
  assert.equal(discussion.includes('href="/716"'), false);

  const brackets = markdownToHtml("[see [note] here](https://example.com/a)");
  assert.match(brackets, /<a href="https:\/\/example\.com\/a">see \[note\] here<\/a>/);

  const rule = markdownToHtml(
    "before\n---\nafter\n\n  ----  \n\n> kept\n> ---\n> still\n\n```\n---\n```\n\n`---`\n\nsee --- this\n\n--\n\n***\n\n- ---\n\n| a |\n---\n| b |",
  );
  assert.equal(rule.includes("<p>before</p>\n<hr>\n<p>after</p>"), true);
  assert.equal(rule.includes("<hr>\n<p>after</p>\n<hr>"), true);
  assert.match(rule, /<blockquote><p>kept<\/p><hr><p>still<\/p><\/blockquote>/);
  assert.match(rule, /<pre><code>---<\/code><\/pre>/);
  assert.match(rule, /<p><code>---<\/code><\/p>/);
  assert.match(rule, /<p>see --- this<\/p>/);
  assert.match(rule, /<p>--<\/p>/);
  assert.match(rule, /<p>\*\*\*<\/p>/);
  assert.match(rule, /<ul><li>---<\/li><\/ul>/);
  assert.match(rule, /<table>/);
  assert.equal(rule.split("<hr>").length, 4);

  const nested = markdownToHtml("- outer\n  - inner\n\n> quoted\n\n~~gone~~");
  assert.match(nested, /<ul><li>outer<ul><li>inner<\/li><\/ul><\/li><\/ul>/);
  assert.match(nested, /<blockquote><p>quoted<\/p><\/blockquote>/);
  assert.match(nested, /<del>gone<\/del>/);
});

test("half-width parentheses in a written URL are encoded and only there", () => {
  const link = markdownToHtml("[Foo (bar)](https://en.wikipedia.org/wiki/Baz_(qux))");
  assert.match(
    link,
    /<a href="https:\/\/en\.wikipedia\.org\/wiki\/Baz_%28qux%29">Foo \(bar\)<\/a>/,
  );
  assert.equal(link.includes("</a>)"), false);
  assert.equal(markdownToHtml("[Foo (bar)](https://example.com/ok)").includes("%28"), false);

  const image = markdownToHtml("![alt (x)](https://example.com/a(b))");
  assert.match(image, /<img src="https:\/\/example\.com\/a%28b%29" alt="alt \(x\)">/);

  const linked = markdownToHtml(
    "[![alt (x)](https://example.com/i(1).png)](https://example.com/p(2))",
  );
  assert.match(
    linked,
    /<a href="https:\/\/example\.com\/p%282%29"><img src="https:\/\/example\.com\/i%281%29\.png" alt="alt \(x\)"><\/a>/,
  );

  const path = markdownToHtml("[Title (v2)](/Title_(v2))");
  assert.match(path, /<a href="\/Title_%28v2%29">Title \(v2\)<\/a>/);

  const spaced = markdownToHtml("[a](http://x y)");
  assert.match(spaced, /<a href="http:\/\/x%20y">a<\/a>/);

  const pathSpace = markdownToHtml("[Vue Fes Japan 2026](/Vue Fes Japan 2026)");
  assert.match(pathSpace, /<a href="\/Vue%20Fes%20Japan%202026">Vue Fes Japan 2026<\/a>/);

  const imageSpace = markdownToHtml("![shot](/Vue Fes Japan 2026/a b.png)");
  assert.match(imageSpace, /<img src="\/Vue%20Fes%20Japan%202026\/a%20b.png" alt="shot">/);

  // A paragraph joins its lines with one space, so a destination wrapped across
  // lines is one URL. A written tab is not part of a URL and leaves the text.
  const wrapped = markdownToHtml("[a](/x\ny)");
  assert.match(wrapped, /<a href="\/x%20y">a<\/a>/);

  const tabbed = markdownToHtml("[a](/x\ty)");
  assert.equal(tabbed.includes("<a"), false);
  assert.match(tabbed, /\[a\]\(\/x/);
});

test("ordered list lines become an ol and keep the first number", () => {
  const html = markdownToHtml(
    [
      "1. first",
      "2. second",
      "  1. nested",
      "3. > quoted",
      "4. ```",
      "kept",
      "```",
      "5. <b>raw</b>",
      "6. code:js",
      "  1. const n = 1;",
      "",
      "3. third",
      "4. fourth",
      "  8. inner",
      "",
      "0. zero",
      "",
      "01. padded",
      "",
      "03. also",
      "",
      "1) item",
      "",
      "1.item",
      "",
      "1234567890. ten",
      "",
      " 1. odd",
      "",
      "```",
      "1. kept",
      "```",
      "",
      "`1. kept`",
      "",
      "1. one",
      "",
      "5. five",
      "- bullet",
      "2. after",
      "- parent",
      "  1. child",
    ].join("\n"),
  );
  assert.equal(
    html.includes(
      "<ol><li>first</li><li>second<ol><li>nested</li></ol></li><li><blockquote><p>quoted</p></blockquote></li><li><pre><code>kept</code></pre></li><li>&lt;b&gt;raw&lt;/b&gt;</li><li><pre><code>const n = 1;</code></pre></li></ol>",
    ),
    true,
  );
  assert.equal(
    html.includes(
      '<ol start="3"><li>third</li><li>fourth<ol start="8"><li>inner</li></ol></li></ol>',
    ),
    true,
  );
  assert.equal(html.includes('<ol start="0"><li>zero</li></ol>'), true);
  assert.equal(html.includes("<ol><li>padded</li></ol>"), true);
  assert.equal(html.includes('<ol start="3"><li>also</li></ol>'), true);
  assert.equal(html.includes("<ol><li>item</li>"), false);
  assert.match(html, /<p>1\) item<\/p>/);
  assert.match(html, /<p>1\.item<\/p>/);
  assert.match(html, /<p>1234567890\. ten<\/p>/);
  assert.match(html, /<p> 1\. odd<\/p>/);
  assert.match(html, /<pre><code>1\. kept<\/code><\/pre>/);
  assert.match(html, /<p><code>1\. kept<\/code><\/p>/);
  assert.equal(
    html.includes(
      '<ol><li>one</li></ol>\n<ol start="5"><li>five</li></ol>\n<ul><li>bullet</li></ul>\n<ol start="2"><li>after</li></ol>',
    ),
    true,
  );
  assert.match(html, /<ul><li>parent<ol><li>child<\/li><\/ol><\/li><\/ul>/);
  assert.equal(html.includes("value="), false);
});

test("public article pages render markdown and the edit form keeps the source", () => {
  const home = readFileSync(join(rootDir, "pages/index.svelte"), "utf8");
  assert.equal(home.includes("cardBodyExcerpt"), false);
  assert.equal(home.includes("{@html"), false);
  assert.equal(home.includes("entry.images"), false);
  for (const path of ["pages/[title].svelte", "pages/e/[id].svelte"]) {
    const page = readFileSync(join(rootDir, path), "utf8");
    assert.match(
      page,
      /markdownToHtml\(\s*entry\.body,\s*entry\.gyazo \?\? \{\},\s*entry\.speakerdeck \?\? \{\},\s*entry\.icons \?\? \{\},\s*entry\.createdAt,\s*entry\.title,\s*entry\.scrapbox \?\? \{\},?\s*\)/,
    );
    assert.match(page, /\{@html/);
    assert.match(
      page,
      /\{#if entry\.kind === "bookmark"\}\s*<div class="entry-images">\s*\{#each entry\.images \?\? \[\] as image \(image\.href\)\}/,
    );
  }
  const edit = readFileSync(join(rootDir, "pages/edit/[id].svelte"), "utf8");
  assert.equal(edit.includes("{@html"), false);
  assert.match(edit, /<textarea\b[^>]*name="body"/);
});
