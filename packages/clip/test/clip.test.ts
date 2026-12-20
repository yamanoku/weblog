import { URL } from "node:url";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const script = readFileSync(new URL("../extension.js", import.meta.url), "utf8");

type ClipOpen = { href: string } | { refusal: string };

type WeblogClip = {
  bookmarkFormHref: (page: unknown) => ClipOpen;
};

type ClipFixture = {
  title: string;
  url: string;
};

function loadClip(): WeblogClip {
  const window: { weblogClip?: WeblogClip } = {};
  const context = vm.createContext({ window, encodeURIComponent });
  vm.runInContext(script, context, { filename: "extension.js" });
  assert.equal("module" in context, false);
  assert.equal("require" in context, false);
  const clip = window.weblogClip;
  if (!clip) throw new Error("window.weblogClip missing");
  return clip;
}

function readFixture(name: string): ClipFixture {
  return JSON.parse(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), "utf8")) as ClipFixture;
}

function opened(result: ClipOpen): string {
  if (!("href" in result)) throw new Error("expected href");
  return result.href;
}

function refused(result: ClipOpen): string {
  if ("href" in result) throw new Error("expected refusal");
  return result.refusal;
}

test("the package opens the bookmark form from the toolbar", () => {
  const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.background.service_worker, "extension.js");
  assert.deepEqual(manifest.permissions, ["activeTab"]);
  assert.equal(manifest.action.default_title, "Clip to weblog");
  assert.equal(manifest.content_scripts, undefined);
  const clip = loadClip();
  assert.equal(typeof clip.bookmarkFormHref, "function");
});

test("the browser script does not name Node loaders", () => {
  assert.equal(/\brequire\b/.test(script), false);
  assert.equal(/\bmodule\b/.test(script), false);
});

for (const name of ["article", "tweet", "youtube"]) {
  test(`${name} page opens the bookmark form`, () => {
    const clip = loadClip();
    const fixture = readFixture(name);
    const href = opened(clip.bookmarkFormHref(fixture));
    const target = new URL(href);
    assert.equal(target.origin, "https://weblog.yamanoku.net");
    assert.equal(target.pathname, "/new");
    assert.equal(target.searchParams.get("title"), fixture.title);
    assert.equal(target.searchParams.get("url"), fixture.url);
    assert.equal(href.includes("token"), false);
  });

  test(`${name} page is stable across two opens`, () => {
    const clip = loadClip();
    const fixture = readFixture(name);
    const first = clip.bookmarkFormHref(fixture);
    const second = clip.bookmarkFormHref(fixture);
    assert.notEqual(first, second);
    assert.equal(opened(first), opened(second));
  });
}

test("title whitespace is normalized and extra fields stay out of the query", () => {
  const clip = loadClip();
  const href = opened(
    clip.bookmarkFormHref({
      title: "  Example   article \n",
      url: "  https://example.com/articles/noticed  ",
      body: "A paragraph the owner noticed.",
      author: "ignored",
    }),
  );
  const target = new URL(href);
  assert.equal(target.searchParams.get("title"), "Example article");
  assert.equal(target.searchParams.get("url"), "https://example.com/articles/noticed");
  assert.equal(href.includes("ignored"), false);
  assert.equal(href.includes("paragraph"), false);
});

test("an empty title still opens the form", () => {
  const clip = loadClip();
  const href = opened(clip.bookmarkFormHref({ title: "   ", url: "https://example.com/a" }));
  const target = new URL(href);
  assert.equal(target.searchParams.get("title"), "");
  assert.equal(target.searchParams.get("url"), "https://example.com/a");
});

test("a url outside http and https opens nothing", () => {
  const clip = loadClip();
  for (const page of [
    undefined,
    null,
    {},
    { url: "   " },
    { url: "javascript:alert(1)" },
    { url: "chrome://extensions" },
    { title: "Example", url: "ftp://example.com/a" },
  ]) {
    assert.equal(refused(clip.bookmarkFormHref(page)), "missing_bookmark_url");
  }
});
