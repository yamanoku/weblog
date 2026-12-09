import { URL } from "node:url";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import { renderXPosts, type XWidgetDocument, type XWidgetScript, type XWidgetView } from "../ui/x-embeds.ts";

const widgets = "https://platform.x.com/widgets.js";

function page(hasTweet: boolean): { doc: XWidgetDocument; view: XWidgetView; scripts: XWidgetScript[] } {
  const scripts: XWidgetScript[] = [];
  const view: XWidgetView = {};
  const doc: XWidgetDocument = {
    querySelector(selector) {
      if (selector === "blockquote.twitter-tweet") return hasTweet ? {} : null;
      if (selector === "script[data-x-embed-loader]") {
        return scripts.find((script) => script.loader) ?? null;
      }
      return null;
    },
    createElement() {
      const script: XWidgetScript = {
        async: false,
        src: "",
        loader: false,
        setAttribute(name) {
          if (name === "data-x-embed-loader") script.loader = true;
        },
      };
      return script;
    },
    body: {
      appendChild(script) {
        scripts.push(script);
      },
    },
  };
  return { doc, view, scripts };
}

test("an x post asks the loaded widget script to scan again", () => {
  const loaded = page(true);
  const calls: unknown[] = [];
  loaded.view.twttr = { widgets: { load: (root) => calls.push(root) } };
  renderXPosts(loaded.doc, loaded.view);
  assert.equal(calls.length, 1);
  assert.equal(loaded.scripts.length, 0);

  const queued = page(true);
  const seen: Array<() => void> = [];
  queued.view.twttr = { ready: (fn) => seen.push(fn) };
  renderXPosts(queued.doc, queued.view);
  assert.equal(seen.length, 1);
  assert.equal(queued.scripts.length, 0);
});

test("a page without the widget script loads it once and queues the scan", () => {
  const first = page(true);
  renderXPosts(first.doc, first.view);
  assert.equal(first.scripts.length, 1);
  assert.equal(first.scripts[0]?.src, widgets);
  assert.equal(first.scripts[0]?.async, true);
  assert.equal(first.view.twttr?._e?.length, 1);

  renderXPosts(first.doc, first.view);
  assert.equal(first.scripts.length, 1);
  assert.equal(first.view.twttr?._e?.length, 2);

  const empty = page(false);
  renderXPosts(empty.doc, empty.view);
  assert.equal(empty.scripts.length, 0);
  assert.equal(empty.view.twttr, undefined);
});

test("the public shell scans x posts after the page is idle", () => {
  const layout = readFileSync(new URL("../pages/layout.svelte", import.meta.url), "utf8");
  assert.match(layout, /useNavigation\(\)/);
  assert.match(layout, /navigation\.state !== "idle"/);
  assert.match(layout, /renderXPosts\(\)/);
});
