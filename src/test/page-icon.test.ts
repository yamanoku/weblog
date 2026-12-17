import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { test } from "vitest";
import { entries, gyazoObjects } from "../db/schema.ts";
import { markdownToHtml } from "../domain/markdown-html.ts";
import {
  archivedPageIconKey,
  firstPageIcon,
  iconTitles,
  pageIconSrc,
} from "../domain/page-icon.ts";
import { pageIconsForBody } from "../store/page-icons.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const copilotId = "81fa38a548179c43f8adb8e77d686803";
const copilotSrc = `https://weblog.yamanoku.net/gyazo/${copilotId}.png`;

function applyShippedMigrations() {
  const directory = join(rootDir, "db/migrations");
  const files = readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const sqlite = new Database(":memory:");
  for (const name of files) {
    const statements = readFileSync(join(directory, name), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0);
    for (const statement of statements) sqlite.exec(statement);
  }
  return drizzle(sqlite);
}

test("icon titles skip code, and the first image file is the page icon", () => {
  assert.deepEqual(
    iconTitles("see [Copilot.icon] and [Copilot.icon]\n`[GitHub.icon]`\n```\n[Hidden.icon]\n```"),
    ["Copilot"],
  );
  assert.deepEqual(firstPageIcon(`[https://gyazo.com/${copilotId}]`), {
    kind: "gyazo",
    imageId: copilotId,
    extension: null,
  });
  assert.deepEqual(
    firstPageIcon(`![](https://pbs.twimg.com/media/x.jpg)\n[https://gyazo.com/${copilotId}]`),
    {
      kind: "file",
      src: "https://pbs.twimg.com/media/x.jpg",
    },
  );
  assert.deepEqual(firstPageIcon("![pixel](/note-images/abc)"), {
    kind: "file",
    src: "/note-images/abc",
  });
  assert.equal(
    firstPageIcon(`![](https://example.com/clip.mp4)\n[https://gyazo.com/${copilotId}]`),
    null,
  );
  assert.equal(firstPageIcon("```\nhttps://gyazo.com/hidden\n```\nno image"), null);
  assert.equal(pageIconSrc({ imageId: copilotId, extension: null }, ["png", "mp4"]), copilotSrc);
  assert.equal(pageIconSrc({ imageId: copilotId, extension: null }, ["png", "jpg"]), null);
  assert.equal(pageIconSrc({ imageId: copilotId, extension: "png" }, ["jpg"]), null);
});

test("a resolved page icon is an image from the gyazo archive", () => {
  const icons = { Copilot: { href: "/Copilot", src: copilotSrc } };
  const html = markdownToHtml("see [Copilot.icon] now", {}, {}, icons);
  assert.match(
    html,
    new RegExp(
      `<a href="/Copilot"><img class="page-icon" src="${copilotSrc}" alt="Copilot" width="20" height="20" loading="lazy"></a>`,
    ),
  );
  assert.equal(markdownToHtml("[Missing.icon]", {}, {}, icons).includes("<img"), false);
  assert.match(markdownToHtml("[Missing.icon]", {}, {}, icons), /\[Missing\.icon\]/);
  assert.equal(
    markdownToHtml("```\n[Copilot.icon]\n```", {}, {}, icons).includes("page-icon"),
    false,
  );
  assert.match(
    markdownToHtml("`[Copilot.icon]`", {}, {}, icons),
    /<code>\[Copilot\.icon\]<\/code>/,
  );
  const nested = markdownToHtml("- parent\n  - [Copilot.icon]\n", {}, {}, icons);
  assert.match(nested, /<ul><li>parent<ul><li><a href="\/Copilot"><img class="page-icon"/);
});

test("a public page icon uses the first gyazo image and the archive index", async () => {
  const database = applyShippedMigrations();
  const now = "2026-11-23T00:00:00.000Z";
  await database.insert(entries).values({
    id: "page-copilot",
    kind: "page",
    title: "Copilot",
    body: `[https://gyazo.com/${copilotId}]`,
    visibility: "public",
    createdAt: now,
    updatedAt: now,
    viewPath: "Copilot",
  });
  await database.insert(entries).values({
    id: "page-draft",
    kind: "page",
    title: "Draft Icon",
    body: `[https://gyazo.com/${copilotId}]`,
    visibility: "draft",
    createdAt: now,
    updatedAt: now,
    viewPath: null,
  });
  await database.insert(entries).values({
    id: "page-other",
    kind: "page",
    title: "Photo",
    body: `![](https://pbs.twimg.com/media/x.jpg)\n[https://gyazo.com/${copilotId}]`,
    visibility: "public",
    createdAt: now,
    updatedAt: now,
    viewPath: "Photo",
  });
  await database.insert(gyazoObjects).values([
    { imageId: copilotId, extension: "png", objectKey: `${copilotId}.png` },
    { imageId: copilotId, extension: "mp4", objectKey: `${copilotId}.mp4` },
  ]);
  const icons = await pageIconsForBody(
    database,
    "use [Copilot.icon] and [Draft Icon.icon] and [Photo.icon] and [Absent.icon]",
  );
  assert.deepEqual(icons, {
    Copilot: { href: "/Copilot", src: copilotSrc },
    Photo: { href: "/Photo", src: "https://pbs.twimg.com/media/x.jpg" },
  });
  const title = readFileSync(join(rootDir, "pages/[title].server.ts"), "utf8");
  const canonical = readFileSync(join(rootDir, "pages/e/[id].server.ts"), "utf8");
  assert.match(title, /pageIconsForBody/);
  assert.match(canonical, /pageIconsForBody/);
});

test("a shipped icon is used when no public entry has that title", async () => {
  const database = applyShippedMigrations();
  assert.equal(
    archivedPageIconKey(copilotId, "png"),
    "916c3640-cadb-40b0-a2da-8e61ec874755-25/81fa38a548179c43f8adb8e77d686803.png",
  );
  assert.equal(archivedPageIconKey(copilotId, "jpg"), null);
  const seeded = await pageIconsForBody(
    database,
    "[Copilot.icon] and [ChatGPT 4o.icon] and [Unknown.icon]",
  );
  assert.equal(seeded.Copilot?.href, "/Copilot");
  assert.equal(seeded.Copilot?.src, copilotSrc);
  assert.equal(seeded["ChatGPT 4o"]?.href, "/ChatGPT_4o");
  assert.equal(seeded.Unknown, undefined);
  const yamanoku = await pageIconsForBody(database, "[yamanoku.icon]");
  assert.equal(yamanoku.yamanoku?.href, "/yamanoku");
  assert.equal(
    yamanoku.yamanoku?.src,
    "https://weblog.yamanoku.net/gyazo/809a6f523937838d9ba5eaf20717feee.png",
  );
  const now = "2026-11-23T00:00:00.000Z";
  await database.insert(entries).values({
    id: "page-kept",
    kind: "page",
    title: "Copilot",
    body: "no image file",
    visibility: "public",
    createdAt: now,
    updatedAt: now,
    viewPath: "Copilot",
  });
  assert.deepEqual(await pageIconsForBody(database, "[Copilot.icon]"), {});
});
