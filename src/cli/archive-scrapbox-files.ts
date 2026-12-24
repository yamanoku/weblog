// Lists scrapbox.io/files written on https://scrapbox.io/yamanoku/ and, unless
// --list-only, copies files whose project is yamanoku into gyazo-archives.
// searchFullText returns at most 100 pages and ignores skip, so this walks listPages.

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  collectScrapboxFileMentions,
  heldScrapboxProjectName,
  scrapboxAudioContentTypes,
  scrapboxObjectKey,
  type ScrapboxFileMention,
} from "../domain/scrapbox-file.ts";

const projectUrl = "https://scrapbox.io/yamanoku/";
const databaseId = "3ca9f890-f6a1-4bdd-973d-e3a72b0004f3";
const bucketName = "gyazo-archives";
const listOnly = process.argv.includes("--list-only");
const fromFlag = process.argv.indexOf("--from");
const fromPath = fromFlag === -1 ? null : process.argv[fromFlag + 1];

type PageMeta = { title: string; image?: string | null };
type FileInfo = {
  projectName?: string;
  contentType?: string;
  size?: number;
  originalname?: string;
  id?: string;
};

function run(
  command: string,
  args: string[],
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}

async function cosense(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return run("cosense", args);
}

async function listPages(): Promise<PageMeta[]> {
  const pages: PageMeta[] = [];
  for (let skip = 0; ; skip += 1000) {
    const result = await cosense([
      "listPages",
      projectUrl,
      "--limit",
      "1000",
      "--skip",
      String(skip),
    ]);
    if (result.code !== 0) throw new Error(result.stderr || result.stdout);
    const payload = JSON.parse(result.stdout) as { pages?: PageMeta[] };
    const batch = payload.pages ?? [];
    pages.push(...batch);
    if (batch.length < 1000) break;
  }
  return pages;
}

async function readPageText(title: string): Promise<string> {
  const result = await cosense(["readPage", `${projectUrl}${encodeURIComponent(title)}`]);
  if (result.code !== 0) throw new Error(result.stderr || result.stdout);
  const payload = JSON.parse(result.stdout) as { lines?: { text?: string }[] };
  return (payload.lines ?? []).map((line) => line.text ?? "").join("\n");
}

async function mapPool<T>(items: readonly T[], size: number, task: (item: T) => Promise<void>) {
  let cursor = 0;
  async function worker() {
    for (;;) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      if (!item) return;
      await task(item);
    }
  }
  await Promise.all(Array.from({ length: size }, () => worker()));
}

async function fileInfo(
  url: string,
): Promise<{ held: boolean; reason: string; info: FileInfo | null }> {
  const result = await cosense(["readFileInfo", url]);
  if (result.code !== 0) {
    return { held: false, reason: "unavailable", info: null };
  }
  const info = JSON.parse(result.stdout) as FileInfo;
  if (!heldScrapboxProjectName(info.projectName)) {
    return { held: false, reason: "not_held", info };
  }
  return { held: true, reason: "held", info };
}

function contentTypeFor(extension: string): string {
  const types: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    mp4: "video/mp4",
    mov: "video/quicktime",
  };
  return scrapboxAudioContentTypes[extension] ?? types[extension] ?? "application/octet-stream";
}

async function upload(url: string, mention: ScrapboxFileMention): Promise<void> {
  if (!mention.extension) throw new Error(`missing extension: ${url}`);
  const directory = await mkdtemp(join(tmpdir(), "scrapbox-file-"));
  const path = join(directory, `${mention.fileId}.${mention.extension}`);
  try {
    const downloaded = await cosense(["downloadFile", url, path]);
    if (downloaded.code !== 0) throw new Error(downloaded.stderr || downloaded.stdout);
    const key = scrapboxObjectKey(mention.fileId, mention.extension);
    const put = await run("cf", [
      "r2",
      "objects",
      "put",
      key,
      "--bucket-name",
      bucketName,
      "--file",
      path,
      "--content-type",
      contentTypeFor(mention.extension),
    ]);
    if (put.code !== 0) throw new Error(put.stderr || put.stdout);
    const sql = `INSERT OR REPLACE INTO scrapbox_objects (file_id, extension, object_key) VALUES ('${mention.fileId}', '${mention.extension}', '${key}')`;
    const d1 = await run("cf", ["d1", "query", databaseId, "--sql", sql]);
    if (d1.code !== 0) throw new Error(d1.stderr || d1.stdout);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

type ListedFile = {
  url: string;
  fileId: string;
  extension: string | null;
  pages: string[];
  contentType?: string | null;
  size?: number | null;
  originalname?: string | null;
};

let files: ListedFile[] = [];
let ignored: { url: string; reason: string; pages: string[] }[] = [];
if (fromPath) {
  const payload = JSON.parse(readFileSync(fromPath, "utf8")) as {
    files?: ListedFile[];
    ignored?: { url: string; reason: string; pages: string[] }[];
  };
  files = payload.files ?? [];
  ignored = payload.ignored ?? [];
} else {
  const pages = await listPages();
  const texts = new Map<string, string>();
  await mapPool(pages, 4, async (page) => {
    texts.set(page.title, await readPageText(page.title));
  });
  const mentions = collectScrapboxFileMentions(
    pages.map((page) => ({
      title: page.title,
      text: texts.get(page.title) ?? "",
      image: page.image,
    })),
  );
  for (const mention of mentions) {
    const checked = await fileInfo(mention.url);
    if (!checked.held) {
      ignored.push({ url: mention.url, reason: checked.reason, pages: mention.pages });
      continue;
    }
    files.push({
      url: mention.url,
      fileId: mention.fileId,
      extension: mention.extension,
      pages: mention.pages,
      contentType: checked.info?.contentType ?? null,
      size: checked.info?.size ?? null,
      originalname: checked.info?.originalname ?? null,
    });
  }
}
const listing = { project: projectUrl, files, ignored };
process.stdout.write(`${JSON.stringify(listing, null, 2)}\n`);
if (listOnly) process.exit(0);

const failed: { url: string; error: string }[] = [];
let copied = 0;
await mapPool(files, 3, async (file) => {
  try {
    await upload(file.url, {
      url: file.url,
      fileId: file.fileId,
      extension: file.extension,
      pages: file.pages,
    });
    copied += 1;
    if (copied % 10 === 0) process.stderr.write(`copied ${copied}/${files.length}\n`);
  } catch (error) {
    failed.push({ url: file.url, error: error instanceof Error ? error.message : "upload_failed" });
  }
});
if (failed.length > 0) {
  process.stderr.write(`${JSON.stringify({ failed }, null, 2)}\n`);
  process.exit(1);
}
