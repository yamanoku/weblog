import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import { test } from "vitest";
import {
  deliverableEntries,
  entryById,
  isReservedTitle,
  publicArticles,
  publicEntries,
  publicEntryByTitle,
  reservedTitles,
} from "../domain/catalog.ts";

const source = new URL("..", import.meta.url);
const root = new URL("../..", import.meta.url);
const rootDir = fileURLToPath(source);

function readRoot(path: string) {
  return readFileSync(join(rootDir, path), "utf8");
}

const required = ["svelte", "@void/svelte", "void"];
const rejected = ["@void/react", "@void/vue", "@void/solid", "@sveltejs/adapter-cloudflare"];

type PackageManifest = {
  scripts: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

function readJson(path: string): PackageManifest {
  return JSON.parse(readFileSync(new URL(path, root), "utf8")) as PackageManifest;
}

function declaredNames(manifest: PackageManifest) {
  const sections = [
    "dependencies",
    "devDependencies",
    "optionalDependencies",
    "peerDependencies",
  ] as const;
  return sections.flatMap((section) => Object.keys(manifest[section] ?? {}));
}

function walk(dir: string, files: string[] = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git" || name === ".void" || name === "dist") {
      continue;
    }
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      walk(path, files);
    } else {
      files.push(path);
    }
  }
  return files;
}

const appSourceRoots = ["pages", "middleware", "access", "domain", "store", "db"].map(
  (name) => new URL(`${name}/`, source),
);

test("the app manifest declares the Svelte Void packages", () => {
  const manifest = readJson("package.json");
  const names = declaredNames(manifest);
  for (const name of required) {
    assert.equal(names.includes(name), true, name);
  }
  for (const name of rejected) {
    assert.equal(names.includes(name), false, name);
  }
  assert.equal(names.includes("yama-normalize"), false);
  const layout = readRoot("pages/layout.svelte");
  assert.equal(layout.includes("yama-normalize"), false);
  assert.match(layout, /import ["']\.\.\/styles\/site\.css["']/);
  assert.match(
    layout,
    /face === "public" \? `\$\{writeOrigin\}\/login` : ownerVerified \? "\/mypage" : "\/login"/,
  );
  assert.match(layout, /face !== "public" && ownerVerified \? "マイページ" : "ログイン"/);
  assert.match(layout, /\{#if face !== "public" && ownerVerified\}/);
  assert.match(layout, /if \(face !== "public"\)/);
  assert.match(layout, /fetch\("\/login\/status"/);
  assert.match(layout, /aria-label="操作"/);
  assert.match(layout, /class="console-nav"/);
  assert.match(layout, />\s*マイページ\s*</);
  assert.match(layout, />新規作成</);
  assert.match(layout, />編集</);
  assert.match(layout, /label: "Diaries"/);
  assert.match(layout, /label: "Entries"/);
  assert.match(layout, /label: "Bookmarks"/);
  assert.match(layout, /class="console-subnav"/);
  assert.match(
    layout,
    /class="console-nav"[\s\S]*<\/nav>\s*<a class="console-public" href=\{publicOrigin\}>weblog\.yamanoku\.net<\/a>/,
  );
  assert.equal(layout.includes("console-foot"), false);
  assert.equal(layout.includes("console-account"), false);
  assert.equal(layout.includes("dads-"), false);
  assert.match(layout, /class="site-header"/);
  assert.match(layout, /class="site-bar"[\s\S]*class="site-brand"[\s\S]*class="site-nav"/);
  assert.match(layout, /class="site-tools"/);
  assert.equal(/class="site-tools"[\s\S]*class="site-nav"/.test(layout), false);
});

test("a narrow console opens the side nav as a drawer and keeps list tables horizontal", () => {
  const layout = readRoot("pages/layout.svelte");
  const drawer = readRoot("ui/console-drawer.ts");
  const css = readRoot("styles/console.css");
  const list = readRoot("ui/edit-list.svelte");
  assert.match(layout, /class="console-menu"/);
  assert.match(layout, /aria-controls="console-drawer"/);
  assert.match(layout, /aria-expanded="false"/);
  assert.match(layout, />\s*操作\s*</);
  assert.match(layout, /id="console-drawer"/);
  assert.match(layout, /aria-label="閉じる"/);
  assert.match(layout, /bindConsoleDrawer\(shell, window\)/);
  assert.equal(layout.includes("popover="), false);
  assert.match(drawer, /max-width: 48rem/);
  assert.match(drawer, /popover", "manual"/);
  assert.match(drawer, /hidePopover/);
  assert.match(drawer, /Escape/);
  assert.match(drawer, /inert = on/);
  assert.match(css, /scroll-snap-type: x mandatory/);
  assert.match(css, /console-drawer-ready .console-menu/);
  assert.match(css, /console-drawer-ready \.console-side:not\(:popover-open\)/);
  assert.match(css, /display: none;/);
  assert.match(layout, /console-navigate/);
  assert.equal(layout.includes("autofocus"), false);
  assert.equal(list.includes("container-type"), false);
  assert.equal(list.includes("@container"), false);
  assert.match(list, /overflow: auto/);
  assert.match(list, /max-inline-size: 0/);
  assert.match(list, /text-overflow: ellipsis/);
  assert.match(list, /white-space: nowrap/);
  assert.match(css, /\.console \.edit-list table/);
  assert.equal(/\.console \.edit-list table[\s\S]*inline-size: max-content/.test(css), false);
  assert.match(css, /\.console \.edit-list table \{[\s\S]*inline-size: 100%/);
});

test("Vite+ runs the app tasks and registers the Void Svelte plugins", () => {
  const manifest = readJson("package.json");
  for (const name of ["dev", "build", "preview", "test", "check"]) {
    assert.match(manifest.scripts[name], /^vp\s/);
  }
  const config = readFileSync(new URL("vite.config.ts", root), "utf8");
  assert.match(config, /from ["']vite-plus["']/);
  assert.match(config, /from ["']@void\/svelte\/plugin["']/);
  assert.match(config, /voidSvelte\s*\(/);
  assert.match(config, /voidPlugin\s*\(/);
  assert.match(config, /from ["']void["']/);
});

test("app source does not export ssr = false", () => {
  const files = [new URL("vite.config.ts", root).pathname];
  for (const dir of appSourceRoots) {
    try {
      files.push(...walk(dir.pathname));
    } catch (error: unknown) {
      const code =
        typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      if (code !== "ENOENT") throw error;
    }
  }
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.equal(/export\s+(?:const|let|var)\s+ssr\s*=\s*false\b/.test(source), false, file);
  }
});

test("pages render the shipped mock and leave reserved keys off the title entry", () => {
  const catalog = readRoot("domain/catalog.ts");
  assert.equal(catalog.includes("void/db"), false);
  assert.equal(/\bfrom\s+["']void["']/.test(catalog), false);
  assert.equal(catalog.includes("@void/svelte"), false);
  assert.equal(/\bfrom\s+["']svelte["']/.test(catalog), false);

  const deliverable = deliverableEntries();
  assert.equal(deliverable.length > 0, true);
  assert.equal(
    deliverable.some((entry) => entry.title === "index-only"),
    false,
  );
  assert.equal(
    publicEntries().some((entry) => entry.title === "index-only" && entry.kind === "page"),
    true,
  );
  const titles = publicEntries().map((entry) => entry.title);
  assert.equal(titles.includes("index-only"), true);
  assert.equal(titles.includes("draft-thought"), false);
  const articles = publicArticles();
  assert.equal(articles.length >= 11, true);
  assert.equal(
    articles.every((entry) => entry.kind === "article" && entry.visibility === "public"),
    true,
  );
  assert.equal(
    articles.some((entry) => entry.title === "morning-note"),
    true,
  );
  for (const article of articles) {
    for (const other of articles) {
      if (other.id === article.id) continue;
      const path = `/${other.title.replaceAll(" ", "_")}`;
      assert.equal(article.body.includes(`[${other.title}](${path})`), true, article.title);
      assert.equal(publicEntryByTitle(path.slice(1))?.id, other.id);
    }
  }
  const bookmarks = publicEntries().filter((entry) => entry.kind === "bookmark");
  assert.equal(bookmarks.length >= 12, true);
  assert.equal(
    bookmarks.every((entry) => entry.bookmarkUrl?.startsWith("https://")),
    true,
  );
  const updated = deliverable.map((entry) => entry.updatedAt ?? entry.publishedAt ?? "");
  assert.deepEqual(
    updated,
    [...updated].sort((left, right) => (left < right ? 1 : left > right ? -1 : 0)),
  );
  const sample = deliverable[0];
  if (!sample) throw new Error("deliverable catalog is empty");
  const found = publicEntryByTitle(sample.title);
  if (!found) throw new Error("deliverable title is missing");
  assert.equal(found.id, sample.id);
  assert.equal(publicEntryByTitle("missing-title"), null);
  const byId = entryById(sample.id);
  if (!byId) throw new Error("deliverable id is missing");
  assert.equal(byId.title, sample.title);
  assert.deepEqual(reservedTitles, [
    "e",
    "edit",
    "entries",
    "tokens",
    "feed",
    "feed.xml",
    "feed.json",
    "users",
    "gyazo",
    "files",
    "note-images",
    "new",
    "login",
    "search",
    ".well-known",
    "manifest.webmanifest",
    "default-og-image.png",
    "og-image-weblog.png",
  ]);
  for (const key of reservedTitles) {
    assert.equal(isReservedTitle(key), true);
  }
  assert.equal(isReservedTitle(sample.title), false);

  const titleLoader = readRoot("pages/[title].server.ts");
  assert.match(titleLoader, /domain\/catalog/);
  assert.match(titleLoader, /isReservedTitle/);
  const titlePage = readRoot("pages/[title].svelte");
  assert.match(titlePage, /requestedTitle/);
  assert.match(titlePage, /<RelatedPages links=\{related\} \/>/);
  assert.match(titlePage, /entry\.body/);
  const homeLoader = readRoot("pages/index.server.ts");
  assert.match(homeLoader, /catalogMonthHrefs/);
  assert.match(homeLoader, /readsDevCatalog\(/);
  assert.equal(existsSync(join(rootDir, "pages/pages.svelte")), false);
  assert.equal(existsSync(join(rootDir, "pages/pages.server.ts")), false);
  const editForm = readRoot("pages/edit/index.svelte");
  assert.equal(editForm.includes("href=\"/new\""), false);
  assert.equal(editForm.includes("useForm"), false);
  assert.match(readRoot("pages/layout.svelte"), /href="\/new"/);
  assert.equal(readRoot("pages/new/index.svelte").includes(">編集</Link>"), false);
  const newForm = readRoot("pages/new/index.svelte");
  assert.match(newForm, /useForm\("\/edit"/);
});

test("page files do not import void/db", () => {
  const pages = walk(new URL("pages/", source).pathname);
  assert.equal(pages.length > 0, true);
  for (const file of pages) {
    const source = readFileSync(file, "utf8");
    assert.equal(/(?:from\s+|import\s+)["']void\/db["']/.test(source), false, file);
    assert.equal(/import\s*\(\s*["']void\/db["']\s*\)/.test(source), false, file);
    assert.equal(/require\(\s*["']void\/db["']\s*\)/.test(source), false, file);
  }
});
