import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import { test } from "vitest";
import { markdownToHtml } from "../domain/markdown-html.ts";
import { mediaEmbedHtml } from "../domain/media-embed.ts";
import { clearSpeakerDeckMemory, resolveSpeakerDeckPlayers } from "../domain/speakerdeck.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));

test("a youtube or spotify link becomes an embed and the source url stays out of the frame", () => {
  const watch = markdownToHtml(
    "[https://www.youtube.com/watch?v=H6L21sxYXic&t=96s](https://www.youtube.com/watch?v=H6L21sxYXic&t=96s)",
  );
  assert.match(watch, /src="https:\/\/www\.youtube-nocookie\.com\/embed\/H6L21sxYXic\?start=96"/);
  assert.match(watch, /title="YouTube"/);
  assert.equal(watch.includes("<a "), false);
  assert.equal(watch.includes("t=96s"), false);

  const timed = markdownToHtml("https://youtu.be/izV1h6o3hgQ?t=3872");
  assert.match(timed, /src="https:\/\/www\.youtube-nocookie\.com\/embed\/izV1h6o3hgQ\?start=3872"/);

  const shorts = markdownToHtml("[short](https://www.youtube.com/shorts/csI5MHJ2fHo)");
  assert.match(shorts, /<span class="media-embed__label">short<\/span>/);
  assert.match(shorts, /title="short"/);
  assert.match(shorts, /\/embed\/csI5MHJ2fHo"/);

  const live = markdownToHtml("[live](https://www.youtube.com/live/OYZI8x1nTA1)");
  assert.match(live, /\/embed\/OYZI8x1nTA1"/);
  assert.match(live, /data-shape="video"/);

  const playlist = markdownToHtml(
    "[list](https://www.youtube.com/playlist?list=PLHsuZp6_Tsv9RZnyar7J7F8dpbHDwX5Uf)",
  );
  assert.match(playlist, /\/embed\/videoseries\?list=PLHsuZp6_Tsv9RZnyar7J7F8dpbHDwX5Uf"/);

  const track = markdownToHtml(
    "[https://open.spotify.com/intl-ja/track/6LqxXrRj27BMRh26IFueEg?si=72c0b2aea7d045c7](https://open.spotify.com/intl-ja/track/6LqxXrRj27BMRh26IFueEg?si=72c0b2aea7d045c7)",
  );
  assert.match(track, /src="https:\/\/open\.spotify\.com\/embed\/track\/6LqxXrRj27BMRh26IFueEg"/);
  assert.match(track, /data-shape="compact"/);
  assert.equal(track.includes("si="), false);

  const album = markdownToHtml("[album](https://open.spotify.com/album/0034RJKaIQVPPA581qxaif)");
  assert.match(album, /\/embed\/album\/0034RJKaIQVPPA581qxaif"/);
  assert.match(album, /data-shape="tall"/);

  const episode = mediaEmbedHtml("https://open.spotify.com/episode/0RV5CA9yu6GuBAs80nakTJ", null);
  assert.match(episode ?? "", /data-shape="compact"/);

  const code = markdownToHtml(
    "```\nhttps://www.youtube.com/watch?v=H6L21sxYXic\n```\n\n`https://youtu.be/ewaIgoshD8U`",
  );
  assert.equal(code.includes("<iframe"), false);
  assert.match(code, /https:\/\/www\.youtube\.com\/watch\?v=H6L21sxYXic/);
  assert.match(code, /https:\/\/youtu\.be\/ewaIgoshD8U/);

  const other = markdownToHtml(
    "[channel](https://www.youtube.com/@yamanoku)\n\n[site](https://example.com/)",
  );
  assert.equal(other.includes("<iframe"), false);
  assert.match(other, /<a href="https:\/\/www\.youtube\.com\/@yamanoku">channel<\/a>/);
  assert.match(other, /<a href="https:\/\/example\.com\/">site<\/a>/);

  const heading = readFileSync(join(rootDir, "ui/entry-heading.svelte"), "utf8");
  assert.match(heading, /mediaEmbedHtml\(href, null, speakerdeck, "eager", xPosts\)/);
  const headingEnd = heading.lastIndexOf("</div>");
  const embedHtml = heading.lastIndexOf("{@html embed}");
  assert.ok(headingEnd > 0 && embedHtml > headingEnd);
  const css = readFileSync(join(rootDir, "styles/site.css"), "utf8");
  assert.equal(css.includes(".entry-heading .media-embed"), false);
  for (const page of ["pages/[title].svelte", "pages/e/[id].svelte"]) {
    const source = readFileSync(join(rootDir, page), "utf8");
    assert.match(source, /speakerdeck=\{entry\.speakerdeck \?\? \{\}\}/);
    assert.match(source, /createdAt=\{entry\.createdAt\}/);
    assert.match(
      source,
      /markdownToHtml\(\s*entry\.body,\s*entry\.gyazo \?\? \{\},\s*entry\.speakerdeck \?\? \{\},\s*entry\.icons \?\? \{\},\s*entry\.createdAt,\s*entry\.title,\s*entry\.scrapbox \?\? \{\},?\s*\)/,
    );
  }
});

const ramen = "https://speakerdeck.com/kousukeosanai/20261121-techramen";
const ramenPlayer = "https://speakerdeck.com/player/de97b1c4eba540f7b4fc778aa0c57099";

test("a speaker deck link becomes the player iframe when the player address is known", () => {
  const players = { [ramen]: ramenPlayer };
  const labeled = markdownToHtml(`[資料](${ramen})`, {}, players);
  assert.match(labeled, new RegExp(`src="${ramenPlayer}"`));
  assert.match(labeled, /title="資料"/);
  assert.match(labeled, /data-shape="video"/);
  assert.match(labeled, /width="710"/);
  assert.match(labeled, /loading="lazy"/);
  assert.equal(labeled.includes("<a "), false);

  const slide = markdownToHtml(`[slide](${ramen}?slide=15)`, {}, players);
  assert.match(slide, new RegExp(`src="${ramenPlayer}\\?slide=15"`));

  const direct = markdownToHtml(ramenPlayer);
  assert.match(direct, new RegExp(`src="${ramenPlayer}"`));

  const www = markdownToHtml(
    `http://www.speakerdeck.com/kousukeosanai/20261121-techramen`,
    {},
    players,
  );
  assert.match(www, new RegExp(`src="${ramenPlayer}"`));

  const unknown = markdownToHtml(`[deck](${ramen})`);
  assert.match(unknown, new RegExp(`<a href="${ramen}">deck</a>`));
  assert.equal(unknown.includes("<iframe"), false);

  const profile = markdownToHtml("[profile](https://speakerdeck.com/kousukeosanai)", {}, players);
  assert.match(profile, /<a href="https:\/\/speakerdeck\.com\/kousukeosanai">profile<\/a>/);

  const code = markdownToHtml("```\n" + ramen + "\n```\n\n`" + ramen + "`", {}, players);
  assert.equal(code.includes("<iframe"), false);
  assert.match(code, new RegExp(ramen.replaceAll("/", "\\/")));
});

test("speaker deck oembed keeps only a player src on speakerdeck.com", async () => {
  clearSpeakerDeckMemory();
  let asked = "";
  const players = await resolveSpeakerDeckPlayers([`see ${ramen}.`], async (input) => {
    asked = String(input);
    return new Response(
      JSON.stringify({
        html: `<iframe src="${ramenPlayer}"></iframe><iframe src="https://evil.example/player/de97b1c4eba540f7b4fc778aa0c57099"></iframe>`,
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  });
  assert.match(asked, /https:\/\/speakerdeck\.com\/oembed\.json\?url=/);
  assert.match(asked, /kousukeosanai%2F20261121-techramen/);
  assert.equal(players[ramen], ramenPlayer);

  clearSpeakerDeckMemory();
  const refused = await resolveSpeakerDeckPlayers(
    [ramen],
    async () => new Response("no", { status: 500 }),
  );
  assert.deepEqual(refused, {});

  const profile = await resolveSpeakerDeckPlayers(
    ["https://speakerdeck.com/kousukeosanai"],
    async () => {
      throw new Error("profile urls are not asked");
    },
  );
  assert.deepEqual(profile, {});

  clearSpeakerDeckMemory();
  let failures = 0;
  const firstMiss = await resolveSpeakerDeckPlayers([ramen], async () => {
    failures += 1;
    return new Response("no", { status: 404 });
  });
  const secondMiss = await resolveSpeakerDeckPlayers([ramen], async () => {
    failures += 1;
    return new Response("no", { status: 404 });
  });
  assert.deepEqual(firstMiss, {});
  assert.deepEqual(secondMiss, {});
  assert.equal(failures, 1);
});

const xPost = "https://x.com/rbuckton/status/1922364558426911039";
const xCreated = "2026-11-26T15:00:00.000Z";
const xEarlier = "2026-11-26T14:59:59.999Z";

test("an x or twitter post embeds only for an entry created on or after 2026-11-27 in Tokyo", () => {
  const embedded = markdownToHtml(
    `[投稿](${xPost})\n\nhttps://twitter.com/yamanoku/status/20?s=20\n\nhttps://mobile.twitter.com/i/web/status/21\n\n[profile](https://x.com/yamanoku)\n\n\`https://x.com/jack/status/20\``,
    {},
    {},
    {},
    xCreated,
  );
  assert.match(embedded, new RegExp(`<a href="${xPost}">投稿</a>`));
  assert.equal(embedded.includes("Tweet.html?id=1922364558426911039"), false);
  assert.equal(embedded.includes('title="投稿"'), false);
  assert.equal(embedded.includes("media-embed__label"), false);
  assert.match(embedded, /Tweet\.html\?id=20&amp;/);
  assert.match(embedded, /Tweet\.html\?id=21&amp;/);
  assert.equal(embedded.includes("widgets.js"), false);
  assert.equal(embedded.includes("<script"), false);
  assert.equal(embedded.includes("srcdoc"), false);
  assert.equal(embedded.includes("sandbox"), false);
  assert.equal(embedded.includes("blockquote"), false);
  assert.equal(embedded.includes("<p><iframe"), false);
  assert.equal(embedded.includes("<p></p>"), false);
  const frames = embedded.match(/<iframe class="twitter-embed"[^>]*>/g) ?? [];
  assert.equal(frames.length > 0, true);
  assert.equal(
    frames.some((frame) => frame.includes("rbuckton") || frame.includes("s=20")),
    false,
  );
  assert.equal(embedded.includes("s=20"), false);
  assert.match(embedded, /<a href="https:\/\/x\.com\/yamanoku">profile<\/a>/);
  assert.match(embedded, /<code>https:\/\/x\.com\/jack\/status\/20<\/code>/);

  const earlier = markdownToHtml(`[投稿](${xPost})\n\n${xPost}`, {}, {}, {}, xEarlier);
  assert.equal(earlier.includes("twitter-embed"), false);
  assert.equal(earlier.includes("Tweet.html"), false);
  assert.match(earlier, new RegExp(`<a href="${xPost}">投稿</a>`));
  assert.match(earlier, new RegExp(xPost));

  const omitted = markdownToHtml(xPost);
  assert.equal(omitted.includes("twitter-embed"), false);

  const december = markdownToHtml(
    "https://x.com/SpidermanMovieJ/status/2128957608019341510?s=20",
    {},
    {},
    {},
    "2026-11-26T01:11:42.334Z",
    "2026-12-05",
  );
  assert.match(december, /Tweet\.html\?id=2128957608019341510&amp;/);
  assert.match(december, /twitter-embed/);
  assert.equal(december.includes("s=20"), false);

  const first = markdownToHtml(xPost, {}, {}, {}, null, "2026-12-01");
  assert.match(first, /twitter-embed/);

  const november = markdownToHtml(
    `[投稿](${xPost})\n\n${xPost}`,
    {},
    {},
    {},
    xEarlier,
    "2026-11-30",
  );
  assert.equal(november.includes("twitter-embed"), false);

  const invalid = markdownToHtml(xPost, {}, {}, {}, xEarlier, "2026-12-32");
  assert.equal(invalid.includes("twitter-embed"), false);

  const previousDecember = markdownToHtml(xPost, {}, {}, {}, xEarlier, "2025-12-01");
  assert.equal(previousDecember.includes("twitter-embed"), false);

  const official = mediaEmbedHtml(xPost, null, {}, "eager", true);
  assert.match(
    official ?? "",
    /<iframe class="twitter-embed" src="https:\/\/platform\.twitter\.com\/embed\/Tweet\.html\?id=1922364558426911039&amp;/,
  );
  assert.match(official ?? "", /title="X"/);
  assert.match(official ?? "", /loading="eager"/);
  assert.equal((official ?? "").includes("widgets.js"), false);
  assert.equal(mediaEmbedHtml(xPost, null, {}, "eager", false), null);
});
