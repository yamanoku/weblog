import assert from "node:assert/strict";
import { test } from "vitest";
import { shareEntry } from "../domain/entry-share.ts";

const entry = { title: "記事タイトル", url: "https://weblog.yamanoku.net/e/entry-1" };

test("Web Share receives only the title and canonical URL", async () => {
  let received: unknown;
  const result = await shareEntry(
    {
      share: async (data) => {
        received = data;
      },
    },
    entry.title,
    entry.url,
  );
  assert.equal(result, "shared");
  assert.deepEqual(received, entry);
});

test("a user cancellation is not treated as an error", async () => {
  const result = await shareEntry(
    {
      share: async () => {
        throw new DOMException("cancelled", "AbortError");
      },
      clipboard: {
        writeText: async () => {
          throw new Error("must not copy");
        },
      },
    },
    entry.title,
    entry.url,
  );
  assert.equal(result, "cancelled");
});

test("without Web Share, the canonical URL is copied", async () => {
  let copied = "";
  const result = await shareEntry(
    {
      clipboard: {
        writeText: async (text) => {
          copied = text;
        },
      },
    },
    entry.title,
    entry.url,
  );
  assert.equal(result, "copied");
  assert.equal(copied, entry.url);
});

test("a rejected share or clipboard write reports failure", async () => {
  assert.equal(
    await shareEntry(
      {
        share: async () => {
          throw new Error("denied");
        },
      },
      entry.title,
      entry.url,
    ),
    "failed",
  );
  assert.equal(
    await shareEntry(
      {
        clipboard: {
          writeText: async () => {
            throw new Error("denied");
          },
        },
      },
      entry.title,
      entry.url,
    ),
    "failed",
  );
});

test("the page component exposes the section, button, and live status", async () => {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const source = await readFile(join(process.cwd(), "src/ui/entry-share.svelte"), "utf8");
  assert.match(source, /<section class="entry-share"/);
  assert.match(source, /type="button" onclick=\{shareEntry\}/);
  assert.match(source, /role="status" aria-live="polite"/);
  assert.doesNotMatch(source, /entry-share-links|calendarHref|previousHref|nextHref/);
  const titlePage = await readFile(join(process.cwd(), "src/pages/[title].svelte"), "utf8");
  assert.match(
    titlePage,
    /isDatedDiaryTitle\(entry\)[\s\S]*href=\{`\/\?month=\$\{entry\.title\.slice\(0, 7\)\}`\}/,
  );
  assert.match(
    titlePage,
    /entry-share-links[\s\S]*href=\{adjacentDiaries\.previous\}[\s\S]*href=\{adjacentDiaries\.next\}[\s\S]*<EntryShare/,
  );
  const loader = await readFile(join(process.cwd(), "src/pages/[title].server.ts"), "utf8");
  assert.match(loader, /adjacentDiaryHref\(entry\.title, -1/);
  assert.match(loader, /adjacentDiaryHref\(entry\.title, 1/);
});
