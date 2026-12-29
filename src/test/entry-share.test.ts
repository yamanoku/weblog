import assert from "node:assert/strict";
import { render } from "svelte/server";
import { test } from "vitest";
import TitlePage from "../pages/[title].svelte";
import CanonicalPage from "../pages/e/[id].svelte";
import EntryShareLinks from "../ui/entry-share-links.svelte";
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
  const navigation = await readFile(join(process.cwd(), "src/ui/entry-share-links.svelte"), "utf8");
  assert.match(navigation, /<nav class="entry-share-links" aria-label=\{ariaLabel\}>/);
  assert.match(navigation, /href=\{`\/\?month=\$\{entry\.title\.slice\(0, 7\)\}`\}/);
  assert.match(navigation, /href=\{adjacentDiaries\.previous\}/);
  assert.match(navigation, /href=\{adjacentDiaries\.next\}/);
  for (const path of ["src/pages/[title].server.ts", "src/pages/e/[id].server.ts"]) {
    const loader = await readFile(join(process.cwd(), path), "utf8");
    assert.match(loader, /adjacentDiaryHref\([^,]+, -1/);
    assert.match(loader, /adjacentDiaryHref\([^,]+, 1/);
  }
});

test("a dated diary shows the same navigation below its title and above sharing", () => {
  for (const page of [TitlePage, CanonicalPage]) {
    const { body } = render(page, {
      props: {
        entry: {
          id: "entry-1",
          title: "2026-12-19",
          kind: "diary",
          body: "本文",
          createdAt: null,
        },
        adjacentDiaries: { previous: "/2026-12-18", next: "/2026-12-20" },
      },
    });
    assert.equal((body.match(/class="entry-share-links"/g) ?? []).length, 2);
    assert.equal((body.match(/href="\/\?month=2026-12"/g) ?? []).length, 2);
    assert.equal((body.match(/href="\/2026-12-18"/g) ?? []).length, 2);
    assert.equal((body.match(/href="\/2026-12-20"/g) ?? []).length, 2);

    const heading = body.indexOf('class="entry-heading"');
    const titleEnd = body.indexOf("</h1>", heading);
    const upper = body.indexOf('aria-label="日付の移動（上部）"');
    const content = body.indexOf('class="entry-body e-content"');
    const lower = body.indexOf('aria-label="日付の移動（下部）"');
    const share = body.indexOf('class="entry-share"');
    assert.ok(heading >= 0 && titleEnd >= 0 && titleEnd < upper && upper < content);
    assert.ok(content < lower && lower < share);
  }
});

test("date navigation keeps the existing conditions for links and entry kinds", () => {
  const adjacentDiaries = { previous: null, next: "/2026-12-20" };
  const { body } = render(EntryShareLinks, {
    props: {
      entry: { title: "2026-12-19", kind: "diary" },
      adjacentDiaries,
      ariaLabel: "日付の移動（上部）",
    },
  });
  assert.doesNotMatch(body, />前日</);
  assert.match(body, /href="\/2026-12-20">翌日</);

  for (const entry of [
    { title: "2026-12-19", kind: "article" },
    { title: "2026-12-32", kind: "diary" },
  ]) {
    const result = render(EntryShareLinks, {
      props: { entry, adjacentDiaries, ariaLabel: "日付の移動（上部）" },
    });
    assert.doesNotMatch(result.body, /entry-share-links|カレンダーを見る|翌日/);
  }
});
