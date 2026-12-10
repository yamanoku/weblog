import { URL } from "node:url";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import {
  applyXEmbedHeight,
  renderXPosts,
  xEmbedHeight,
  type XEmbedDocument,
  type XEmbedEvent,
  type XEmbedFrame,
} from "../ui/x-embeds.ts";

const xOrigin = "https://platform.twitter.com";

function resize(height: unknown): unknown {
  return {
    "twttr.embed": {
      jsonrpc: "2.0",
      method: "twttr.private.resize",
      id: "embed-0",
      params: [{ height }],
    },
  };
}

test("an x embed height is accepted only from x's frame", () => {
  assert.equal(xEmbedHeight(resize(320.2)), 321);
  assert.equal(xEmbedHeight(resize(9000)), 4000);
  assert.equal(xEmbedHeight(resize(0)), null);
  assert.equal(xEmbedHeight(resize(-1)), null);
  assert.equal(xEmbedHeight(resize("320")), null);
  assert.equal(
    xEmbedHeight({ "twttr.embed": { method: "twttr.private.rendered", params: [{ height: 10 }] } }),
    null,
  );
  assert.equal(xEmbedHeight({ source: "weblog-x-embed", height: 10 }), null);
  assert.equal(xEmbedHeight(null), null);
  const frame: XEmbedFrame = { contentWindow: { id: "frame" }, style: { height: "" } };
  const other: XEmbedFrame = { contentWindow: { id: "other" }, style: { height: "" } };
  const event: XEmbedEvent = { origin: xOrigin, source: frame.contentWindow, data: resize(180) };
  applyXEmbedHeight([frame, other], event);
  assert.equal(frame.style.height, "180px");
  assert.equal(other.style.height, "");
  applyXEmbedHeight([frame], { origin: xOrigin, source: {}, data: resize(10) });
  assert.equal(frame.style.height, "180px");
  applyXEmbedHeight([frame], {
    origin: "https://weblog.yamanoku.net",
    source: frame.contentWindow,
    data: resize(10),
  });
  assert.equal(frame.style.height, "180px");
  applyXEmbedHeight([frame], { origin: "null", source: frame.contentWindow, data: resize(10) });
  assert.equal(frame.style.height, "180px");
});

test("the parent listens for the frame height and does not load widgets.js", () => {
  const frames: XEmbedFrame[] = [];
  const listeners: Array<(event: XEmbedEvent) => void> = [];
  const doc: XEmbedDocument = {
    querySelectorAll() {
      return frames;
    },
  };
  const view = {
    document: doc,
    addEventListener(_type: "message", listener: (event: XEmbedEvent) => void) {
      listeners.push(listener);
    },
  };
  renderXPosts(doc, view);
  renderXPosts(doc, view);
  assert.equal(listeners.length, 1);
  const frame: XEmbedFrame = { contentWindow: { id: "frame" }, style: { height: "" } };
  frames.push(frame);
  listeners[0]?.({ origin: xOrigin, source: frame.contentWindow, data: resize(240) });
  assert.equal(frame.style.height, "240px");
  const source = readFileSync(new URL("../ui/x-embeds.ts", import.meta.url), "utf8");
  assert.equal(source.includes("widgets.js"), false);
  assert.equal(source.includes("createElement"), false);
});

test("the public shell scans x posts after the page is idle", () => {
  const layout = readFileSync(new URL("../pages/layout.svelte", import.meta.url), "utf8");
  assert.match(layout, /useNavigation\(\)/);
  assert.match(layout, /navigation\.state !== "idle"/);
  assert.match(layout, /renderXPosts\(\)/);
  assert.equal(layout.includes("widgets.js"), false);
});
