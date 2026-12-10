import { URL } from "node:url";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const script = readFileSync(new URL("../extension.js", import.meta.url), "utf8");

type ChromeTab = { url?: string; title?: string };

function loadClicks(): { click: (tab: ChromeTab) => void; opened: string[] } {
  const opened: string[] = [];
  let click: (tab: ChromeTab) => void = () => {
    throw new Error("click listener missing");
  };
  const chrome = {
    action: {
      onClicked: {
        addListener(listener: (tab: ChromeTab) => void) {
          click = listener;
        },
      },
    },
    tabs: {
      create(options: { url: string }) {
        opened.push(options.url);
      },
    },
  };
  const context = vm.createContext({ window: {}, chrome, encodeURIComponent });
  vm.runInContext(script, context, { filename: "extension.js" });
  return { click, opened };
}

test("a toolbar click opens the bookmark form and does not write an entry", () => {
  const clip = loadClicks();
  clip.click({ title: "Example article", url: "https://example.com/articles/noticed" });
  assert.equal(clip.opened.length, 1);
  const target = new URL(clip.opened[0] ?? "");
  assert.equal(target.origin, "https://weblog.yamanoku.net");
  assert.equal(target.pathname, "/new");
  assert.equal(target.searchParams.get("title"), "Example article");
  assert.equal(target.searchParams.get("url"), "https://example.com/articles/noticed");
  assert.equal(JSON.stringify(clip.opened).includes("token"), false);
});

test("a toolbar click on a non-http tab opens no form", () => {
  const clip = loadClicks();
  clip.click({ title: "Extensions", url: "chrome://extensions" });
  clip.click({ title: "Empty" });
  assert.deepEqual(clip.opened, []);
});
