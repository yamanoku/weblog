import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import { test } from "vitest";
import { markdownToHtml } from "../domain/markdown-html.ts";
import { firstPageIcon } from "../domain/page-icon.ts";
import { gyazoContentType } from "../domain/gyazo.ts";
import {
  collectScrapboxFileMentions,
  heldScrapboxProjectName,
  parseScrapboxFilePath,
  parseScrapboxFileUrl,
  scrapboxFileContentType,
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

  const mov = markdownToHtml("[https://scrapbox.io/files/abc.mov]", {}, {}, {}, null, null, {
    abc: ["mov"],
  });
  assert.match(mov, /<video controls src="https:\/\/weblog\.yamanoku\.net\/files\/abc\.mov"/);
  assert.equal(mov.includes("<a href"), false);
  assert.equal(mov.includes("<img"), false);

  const movBare = markdownToHtml("https://scrapbox.io/files/abc.mov", {}, {}, {}, null, null, {
    abc: ["mov"],
  });
  assert.match(
    movBare,
    /^<p><video controls src="https:\/\/weblog\.yamanoku\.net\/files\/abc\.mov"/,
  );

  const movDoubled = markdownToHtml(
    "[[https://scrapbox.io/files/abc.mov]]",
    {},
    {},
    {},
    null,
    null,
    { abc: ["mov"] },
  );
  assert.match(
    movDoubled,
    /<video controls src="https:\/\/weblog\.yamanoku\.net\/files\/abc\.mov"/,
  );
  assert.equal(movDoubled.includes("[["), false);

  const movFenced = markdownToHtml(
    "```\n[https://scrapbox.io/files/abc.mov]\n```",
    {},
    {},
    {},
    null,
    null,
    { abc: ["mov"] },
  );
  assert.equal(movFenced.includes("<video"), false);
  assert.match(movFenced, /scrapbox\.io\/files\/abc\.mov/);

  const movUnindexed = markdownToHtml("[https://scrapbox.io/files/abc.mov]");
  assert.equal(movUnindexed.includes("<video"), false);
  assert.match(movUnindexed, /\[https:\/\/scrapbox\.io\/files\/abc\.mov\]/);

  const pdf = markdownToHtml("[https://scrapbox.io/files/abc.pdf]", {}, {}, {}, null, null, {
    abc: ["pdf"],
  });
  assert.match(pdf, /<a href="https:\/\/weblog\.yamanoku\.net\/files\/abc\.pdf">/);
  assert.equal(pdf.includes("<img"), false);
  assert.equal(pdf.includes("<audio"), false);
});

test("an indexed scrapbox audio url is a controllable audio element on this host", () => {
  const source = "[https://scrapbox.io/files/abc.wav]";
  const html = markdownToHtml(source, {}, {}, {}, null, null, { abc: ["wav"] });
  assert.equal(
    html,
    `<p><audio controls preload="none" loading="lazy" src="${scrapboxFileOrigin}/files/abc.wav"></audio></p>`,
  );
  assert.equal(html.includes("autoplay"), false);
  assert.equal(source, "[https://scrapbox.io/files/abc.wav]");

  const mp3 = markdownToHtml("[https://scrapbox.io/files/abc.MP3]", {}, {}, {}, null, null, {
    abc: ["mp3"],
  });
  assert.match(mp3, /<audio controls preload="none" loading="lazy" src="[^"]+\/files\/abc\.mp3">/);

  const linked = markdownToHtml(
    "[https://scrapbox.io/files/abc.m4a https://example.com/watch]",
    {},
    {},
    {},
    null,
    null,
    { abc: ["m4a"] },
  );
  assert.match(
    linked,
    /<a href="https:\/\/example\.com\/watch"><audio controls preload="none" loading="lazy" src="[^"]+\/files\/abc\.m4a"><\/audio><\/a>/,
  );

  const fenced = markdownToHtml(
    "```\n[https://scrapbox.io/files/abc.wav]\n```",
    {},
    {},
    {},
    null,
    null,
    { abc: ["wav"] },
  );
  assert.equal(fenced.includes("<audio"), false);
  assert.match(fenced, /scrapbox\.io\/files\/abc\.wav/);

  const missing = markdownToHtml("[https://scrapbox.io/files/abc.wav]");
  assert.equal(missing.includes("<audio"), false);
  assert.match(missing, /\[https:\/\/scrapbox\.io\/files\/abc\.wav\]/);

  const webm = markdownToHtml("[https://scrapbox.io/files/abc.webm]", {}, {}, {}, null, null, {
    abc: ["webm"],
  });
  assert.equal(webm.includes("<audio"), false);
  assert.match(webm, /<a href="https:\/\/weblog\.yamanoku\.net\/files\/abc\.webm">/);
});

test("a scrapbox audio byte response uses the audio type, not a stored label", () => {
  assert.equal(scrapboxFileContentType("wav", "text/html"), "audio/wav");
  assert.equal(scrapboxFileContentType("WAV", "image/svg+xml"), "audio/wav");
  assert.equal(scrapboxFileContentType("mp3", null), "audio/mpeg");
  assert.equal(scrapboxFileContentType("m4a", "application/octet-stream"), "audio/mp4");
  assert.equal(scrapboxFileContentType("ogg", null), "audio/ogg");
  assert.equal(scrapboxFileContentType("mov", "text/html"), "video/quicktime");
  assert.equal(scrapboxFileContentType("MOV", null), "video/quicktime");
  assert.equal(scrapboxFileContentType("pdf", "text/html"), "application/octet-stream");
  assert.equal(gyazoContentType("wav", "audio/wav"), "application/octet-stream");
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
