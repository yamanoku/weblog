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

test("an x embed height is accepted only from the matching frame", () => {
  assert.equal(xEmbedHeight({ source: "weblog-x-embed", height: 320.2 }), 321);
  assert.equal(xEmbedHeight({ source: "weblog-x-embed", height: 5000 }), 2000);
  assert.equal(xEmbedHeight({ source: "other", height: 10 }), null);
  assert.equal(xEmbedHeight({ source: "weblog-x-embed", height: -1 }), null);
  const frame: XEmbedFrame = { contentWindow: { id: "frame" }, style: { height: "" } };
  const other: XEmbedFrame = { contentWindow: { id: "other" }, style: { height: "" } };
  const event: XEmbedEvent = {
    source: frame.contentWindow,
    data: { source: "weblog-x-embed", height: 180 },
  };
  applyXEmbedHeight([frame, other], event);
  assert.equal(frame.style.height, "180px");
  assert.equal(other.style.height, "");
  applyXEmbedHeight([frame], { source: {}, data: { source: "weblog-x-embed", height: 10 } });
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
  listeners[0]?.({ source: frame.contentWindow, data: { source: "weblog-x-embed", height: 240 } });
  assert.equal(frame.style.height, "240px");
});

test("the public shell scans x posts after the page is idle", () => {
  const layout = readFileSync(new URL("../pages/layout.svelte", import.meta.url), "utf8");
  assert.match(layout, /useNavigation\(\)/);
  assert.match(layout, /navigation\.state !== "idle"/);
  assert.match(layout, /renderXPosts\(\)/);
  assert.equal(layout.includes("widgets.js"), false);
});
