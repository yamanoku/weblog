import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import { test } from "vitest";
import { markdownToHtml } from "../domain/markdown-html.ts";
import { firstPageIcon } from "../domain/page-icon.ts";
import {
  collectScrapboxFileMentions,
  heldScrapboxProjectName,
  parseScrapboxFilePath,
  parseScrapboxFileUrl,
  scrapboxFileIds,
  scrapboxFileOrigin,
  scrapboxObjectKey,
} from "../domain/scrapbox-file.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const one = { abc: ["png"] };

test("an indexed scrapbox file url becomes an image on this host", () => {
  const source = "[https://scrapbox.io/files/abc.png]";
  const html = markdownToHtml(source, {}, {}, {}, null, null, one);
  assert.equal(
    html,
    `<p><img src="${scrapboxFileOrigin}/files/abc.png" alt="https://scrapbox.io/files/abc.png"></p>`,
  );
  assert.equal(source, "[https://scrapbox.io/files/abc.png]");

  const doubled = markdownToHtml(
    "[[https://scrapbox.io/files/abc.png]]",
    {},
    {},
    {},
    null,
    null,
    one,
  );
  assert.match(doubled, /<img src="https:\/\/weblog\.yamanoku\.net\/files\/abc\.png"/);
  assert.equal(doubled.includes("[["), false);

  const video = markdownToHtml("[https://scrapbox.io/files/abc.mp4]", {}, {}, {}, null, null, {
    abc: ["mp4"],
  });
  assert.match(video, /<video controls src="https:\/\/weblog\.yamanoku\.net\/files\/abc\.mp4"/);

  const pdf = markdownToHtml("[https://scrapbox.io/files/abc.pdf]", {}, {}, {}, null, null, {
    abc: ["pdf"],
  });
  assert.match(pdf, /<a href="https:\/\/weblog\.yamanoku\.net\/files\/abc\.pdf">/);
  assert.equal(pdf.includes("<img"), false);
});

test("an unindexed scrapbox file url stays the written string", () => {
  const source = "[https://scrapbox.io/files/abc.png]";
  const html = markdownToHtml(source, { abc: ["png"] });
  assert.equal(html.includes("<img"), false);
  assert.match(html, /\[https:\/\/scrapbox\.io\/files\/abc\.png\]/);
  assert.equal(html.includes(scrapboxFileOrigin), false);

  const fenced = markdownToHtml(
    "```\n[https://scrapbox.io/files/abc.png]\n```",
    {},
    {},
    {},
    null,
    null,
    one,
  );
  assert.equal(fenced.includes("<img"), false);
  assert.match(fenced, /scrapbox\.io\/files\/abc\.png/);
});

test("a scrapbox file beside another url links the image to that url", () => {
  const source = "[https://scrapbox.io/files/abc.png https://example.com/watch]";
  const html = markdownToHtml(source, {}, {}, {}, null, null, one);
  assert.equal(
    html,
    `<p><a href="https://example.com/watch"><img src="${scrapboxFileOrigin}/files/abc.png" alt="https://scrapbox.io/files/abc.png"></a></p>`,
  );
});

test("the file list keeps yamanoku files and drops the rest", () => {
  const mentions = collectScrapboxFileMentions([
    {
      title: "2026-10-02",
      image: "https://scrapbox.io/files/aaa.png",
      text: "\t[https://scrapbox.io/files/bbb.jpg]\n\t[[https://scrapbox.io/files/ccc.mp4]]",
    },
  ]);
  assert.deepEqual(
    mentions.map((row) => row.fileId),
    ["aaa", "bbb", "ccc"],
  );
  assert.equal(heldScrapboxProjectName("yamanoku"), true);
  assert.equal(heldScrapboxProjectName("toukatsu-dev"), false);
  assert.equal(heldScrapboxProjectName(null), false);
  assert.equal(scrapboxObjectKey("abc", "png"), "scrapbox-files/abc.png");
  assert.deepEqual(parseScrapboxFileUrl("https://scrapbox.io/files/abc.PNG?w=1"), {
    fileId: "abc",
    extension: "png",
  });
  assert.equal(parseScrapboxFileUrl("https://scrapbox.io/yamanoku/abc.png"), null);
  assert.deepEqual(parseScrapboxFilePath("abc.PNG"), { fileId: "abc", extension: "png" });
  assert.equal(parseScrapboxFilePath("../abc.png"), null);
  assert.deepEqual(
    scrapboxFileIds(
      "```\nhttps://scrapbox.io/files/hidden.png\n```\nhttps://scrapbox.io/files/abc.png",
    ),
    ["abc"],
  );
  assert.equal(firstPageIcon("[https://scrapbox.io/files/abc.png]")?.kind, "scrapbox");
});

test("the files route reads one object and does not list the bucket", () => {
  const route = readFileSync(join(rootDir, "routes/files/[file].ts"), "utf8");
  assert.match(route, /c\.env\.GYAZO_BUCKET/);
  assert.match(route, /readScrapboxObject/);
  assert.match(route, /public, max-age=86400/);
  assert.match(route, /nosniff/);
  assert.match(route, /default-src 'none'/);
  assert.equal(route.includes(".list("), false);
  assert.equal(route.includes(".put("), false);
  const title = readFileSync(join(rootDir, "pages/[title].server.ts"), "utf8");
  const canonical = readFileSync(join(rootDir, "pages/e/[id].server.ts"), "utf8");
  assert.match(title, /scrapboxIndexForBody/);
  assert.match(canonical, /scrapboxIndexForBody/);
});
