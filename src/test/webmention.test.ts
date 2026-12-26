import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { test } from "vitest";
import { documentCsp, documentCspWithReply } from "../domain/document-csp.ts";
import { publicHost, publicOrigin, writeOrigin } from "../domain/hosts.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("the showing component declares the endpoint and loads the rendering", () => {
  const page = read("../ui/webmentions.svelte");
  assert.match(page, /<link rel="webmention" href=\{endpoint\} \/>/);
  assert.match(page, /https:\/\/webmention\.io\/\$\{publicHost\}\/webmention/);
  assert.match(page, /href="https:\/\/webmention\.io\/assets\/webmention-render\.css"/);
  assert.match(page, /src="https:\/\/webmention\.io\/js\/webmention-render\.js" defer/);
  assert.match(page, /data-webmention-target=\{target\}/);
  assert.match(page, /useReading\(\)/);
  assert.ok(page.includes("reading && target !== null"));
});

test("the showing component takes no html opt-in, no api override, and no limit", () => {
  const page = read("../ui/webmentions.svelte");
  assert.doesNotMatch(page, /data-webmention-html/);
  assert.doesNotMatch(page, /data-webmention-api/);
  assert.doesNotMatch(page, /data-webmention-limit/);
  assert.doesNotMatch(page, /wm-property/);
});

test("the endpoint username is the public host", () => {
  assert.equal(publicHost, "weblog.yamanoku.net");
  assert.equal(
    `https://webmention.io/${publicHost}/webmention`,
    "https://webmention.io/weblog.yamanoku.net/webmention",
  );
  assert.equal(publicOrigin, "https://weblog.yamanoku.net");
});

test("the title document mounts the showing after its body with the canonical URL", () => {
  const page = read("../pages/[title].svelte");
  assert.match(page, /import Webmentions from "\.\.\/ui\/webmentions\.svelte"/);
  assert.ok(
    page.includes("<Webmentions target={`${publicOrigin}/e/${entry.id}`} />"),
    "the target is the canonical URL, never the reading path",
  );
  const body = page.indexOf("<SameDay links={sameDay} />");
  const showing = page.indexOf("<Webmentions");
  assert.ok(showing > 0 && body > showing, "the showing comes after the body");
  assert.doesNotMatch(page, /data-webmention-target/);
});

test("the canonical document mounts the showing once for the thread and skips drafts", () => {
  const page = read("../pages/e/[id].svelte");
  assert.match(page, /import Webmentions from "\.\.\/\.\.\/ui\/webmentions\.svelte"/);
  assert.ok(page.includes("<Webmentions target={threadShare?.url ?? null} />"));
  assert.ok(
    page.includes("<Webmentions target={draft ? null : `${publicOrigin}/e/${entry.id}`} />"),
    "a draft never mounts the showing",
  );
  assert.equal(page.match(/<Webmentions/g)?.length, 2);
  const each = page.indexOf("{/each}");
  const threadShowing = page.indexOf("<Webmentions");
  assert.ok(threadShowing > each, "the thread shows after the notes");
});

test("faces without showing never mount it", () => {
  for (const path of ["../pages/layout.svelte", "../pages/feed.svelte", "../pages/index.svelte"]) {
    const page = read(path);
    assert.doesNotMatch(page, /[Ww]ebmention/, `${path} stays free of webmention`);
  }
});

test("the document CSP grants webmention.io, login status, and author avatars", () => {
  assert.ok(documentCsp.startsWith("default-src 'none'"));
  assert.ok(documentCsp.includes("script-src 'self' https://webmention.io"));
  assert.ok(documentCsp.includes("style-src 'self' https://webmention.io"));
  assert.ok(documentCsp.includes(`connect-src 'self' https://webmention.io ${writeOrigin}`));
  assert.ok(documentCsp.includes("img-src 'self' https:"));
  assert.ok(documentCsp.includes("media-src 'self'"));
  assert.ok(documentCsp.includes("frame-src https://www.youtube-nocookie.com"));
  assert.ok(documentCsp.includes("base-uri 'none'"));
  assert.ok(documentCsp.endsWith("form-action 'none'"));
  assert.ok(documentCsp.includes("avatars.webmention.io") === false);
  assert.ok(documentCspWithReply.endsWith("form-action /edit"));
  assert.equal(
    documentCspWithReply.replace("form-action /edit", "form-action 'none'"),
    documentCsp,
  );
});

test("the document responses of public entries carry the CSP", () => {
  const title = read("../pages/[title].server.ts");
  assert.match(title, /import \{ setDocumentCsp \} from "\.\.\/domain\/document-csp\.ts"/);
  assert.match(title, /if \(hostRole !== "write"\) setDocumentCsp\(c\)/);
  assert.equal(
    title.match(/setDocumentCsp\(c\)/g)?.length,
    2,
    "the dev catalog branch and the stored entry branch both carry it",
  );
  const emptyTitlePageBody = title.slice(
    title.indexOf("function emptyTitlePage"),
    title.indexOf("async function shippedFile"),
  );
  assert.doesNotMatch(emptyTitlePageBody, /setDocumentCsp/);

  const canonical = read("../pages/e/[id].server.ts");
  assert.match(
    canonical,
    /import \{ setDocumentCsp \} from "\.\.\/\.\.\/domain\/document-csp\.ts"/,
  );
  assert.equal(canonical.match(/setDocumentCsp\(c/g)?.length, 4);
  assert.ok(
    canonical.includes(
      'if (entry?.visibility === "public" && hostRole !== "write") setDocumentCsp(c)',
    ),
  );
  assert.ok(
    canonical.includes(
      'if (stored.visibility === "public" && hostRole !== "write") setDocumentCsp(c)',
    ),
  );
  assert.ok(
    canonical.includes('setDocumentCsp(c, hostRole !== "public" && owner)'),
    "a reply field widens form-action to /edit",
  );
  assert.ok(canonical.includes('setDocumentCsp(c, hostRole !== "public")'));
});

test("the image routes keep their own default-src none", () => {
  const gyazo = read("../../packages/website/src/routes/gyazo/[file].ts");
  assert.match(gyazo, /content-security-policy": "default-src 'none'/);
  assert.doesNotMatch(gyazo, /webmention/);
});

test("the shared head carries the rel=me link IndieLogin needs", () => {
  const config = read("../../void.config.ts");
  assert.match(config, /\{ rel: "me", href: "https:\/\/github\.com\/yamanoku" \}/);
});

test("entry markup carries the microformats a sender's link is verified against", () => {
  const title = read("../pages/[title].svelte");
  assert.ok(title.includes('entryClass("entry-article", entry.kind)} h-entry'));
  assert.ok(title.includes('class="entry-body e-content"'));
  assert.ok(title.includes('class="entry-body p-content"'));
  const canonical = read("../pages/e/[id].svelte");
  assert.ok(canonical.includes('class="entry-article h-entry"'));
  assert.equal(canonical.match(/entry-body e-content/g)?.length, 1);
  assert.ok(canonical.includes('class="entry-body p-content"'));
  assert.ok(canonical.includes('reading ? "u-url" : "dads-link u-url"'));
  assert.doesNotMatch(title, /<article class="entry-article">[\s\S]{0,40}h-entry/);
  const heading = read("../ui/entry-heading.svelte");
  assert.ok(heading.includes('reading ? "p-name" : "dads-heading__heading p-name"'));
});

test("the page carries an h-card so a received mention gets an author", () => {
  const layout = read("../pages/layout.svelte");
  assert.ok(layout.includes('<div class="h-card" hidden>'), "the card is hidden from view");
  assert.ok(layout.includes("<AuthorCard />"));
  const card = layout.indexOf('class="h-card"');
  const reading = layout.indexOf("<div class:reading>");
  assert.ok(card > 0 && reading > card, "the h-card is the first card on the page");
  const cardPart = read("../ui/author-card.svelte");
  assert.ok(cardPart.includes('<span class="p-name">Okuto Oyama</span>'));
  assert.ok(cardPart.includes('class="u-url" href={publicOrigin}'));
  assert.ok(cardPart.includes("src={`${publicOrigin}/icons/icon-192.png`}"));
  const title = read("../pages/[title].svelte");
  assert.ok(title.includes('<span class="p-author h-card" hidden><AuthorCard /></span>'));
  const canonical = read("../pages/e/[id].svelte");
  assert.equal(canonical.match(/p-author h-card/g)?.length, 2, "both entry and note carry it");
});

test("entry documents name their canonical URL so a mention files under it", () => {
  const title = read("../pages/[title].svelte");
  assert.ok(title.includes('<link rel="canonical" href={`${publicOrigin}/e/${entry.id}`} />'));
  const canonical = read("../pages/e/[id].svelte");
  assert.ok(canonical.includes('<link rel="canonical" href={threadShare.url} />'));
  assert.ok(
    canonical.includes("{:else if entry && !draft}") &&
      canonical.includes('<link rel="canonical" href={`${publicOrigin}/e/${entry.id}`} />'),
    "a draft names no canonical URL",
  );
});
