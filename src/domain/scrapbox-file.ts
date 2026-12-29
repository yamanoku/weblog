// Public HTML for a scrapbox.io/files URL. The stored body keeps the original URL.
// A file yamanoku does not hold is not in the index, so the HTML keeps that URL.

import { gyazoContentType } from "./gyazo.ts";

export type ScrapboxFileIndex = Readonly<Record<string, readonly string[]>>;

export const scrapboxFileOrigin = "https://weblog.yamanoku.net";
export const heldScrapboxProject = "yamanoku";
export const scrapboxObjectPrefix = "scrapbox-files";

const imageExtensions = new Set(["png", "jpg", "jpeg", "gif", "webp"]);

// Video containers. webm stays out: the host does not hold one that plays here.
const videoExtensions = new Set(["mp4", "mov"]);

// The files route answers a copied video with this type. `mp4` already has it
// through the Gyazo map. A stored label is not the response type.
const scrapboxVideoContentTypes: Readonly<Record<string, string>> = {
  mov: "video/quicktime",
};

// Extensions whose name is audio, not a container that is also video.
// webm, mp4, and mov stay out. wma is recognizable but browsers do not play it here.
export const scrapboxAudioContentTypes: Readonly<Record<string, string>> = {
  aac: "audio/aac",
  aif: "audio/aiff",
  aiff: "audio/aiff",
  flac: "audio/flac",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  oga: "audio/ogg",
  ogg: "audio/ogg",
  opus: "audio/opus",
  wav: "audio/wav",
  wave: "audio/wav",
};

export function isScrapboxAudioExtension(extension: string): boolean {
  return Object.hasOwn(scrapboxAudioContentTypes, extension);
}

// GET /files uses this map. A stored HTML or SVG label is not the response type.
export function scrapboxFileContentType(extension: string, stored?: string | null): string {
  const key = extension.toLowerCase();
  const video = scrapboxVideoContentTypes[key];
  return scrapboxAudioContentTypes[key] ?? video ?? gyazoContentType(extension, stored);
}

export function scrapboxObjectKey(fileId: string, extension: string): string {
  return `${scrapboxObjectPrefix}/${fileId}.${extension}`;
}

export function heldScrapboxProjectName(projectName: string | null | undefined): boolean {
  return projectName === heldScrapboxProject;
}

export function parseScrapboxFileUrl(
  value: string,
): { fileId: string; extension: string | null } | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.hostname.toLowerCase() !== "scrapbox.io") return null;
  const parts = url.pathname.split("/").filter((part) => part.length > 0);
  if (parts.length !== 2 || parts[0]?.toLowerCase() !== "files" || !parts[1]) return null;
  const extension = /^([\s\S]*?)\.([A-Za-z0-9]+)$/.exec(parts[1]);
  if (extension?.[1] && extension[2]) {
    return { fileId: extension[1], extension: extension[2].toLowerCase() };
  }
  if (!/^[A-Za-z0-9]+$/.test(parts[1])) return null;
  return { fileId: parts[1], extension: null };
}

export function parseScrapboxFilePath(file: string): { fileId: string; extension: string } | null {
  const match = /^([A-Za-z0-9]+)\.([A-Za-z0-9]+)$/.exec(file);
  if (!match?.[1] || !match[2]) return null;
  return { fileId: match[1], extension: match[2].toLowerCase() };
}

function chosenExtension(
  parsed: { fileId: string; extension: string | null },
  index: ScrapboxFileIndex,
): string | null {
  const rows = index[parsed.fileId] ?? [];
  if (parsed.extension) return rows.includes(parsed.extension) ? parsed.extension : null;
  if (rows.length === 1) return rows[0] ?? null;
  return null;
}

function replacement(original: string, index: ScrapboxFileIndex): string | null {
  const parsed = parseScrapboxFileUrl(original);
  const extension = parsed ? chosenExtension(parsed, index) : null;
  if (!parsed || !extension) return null;
  const hostUrl = `${scrapboxFileOrigin}/files/${encodeURIComponent(parsed.fileId)}.${extension}`;
  if (
    imageExtensions.has(extension) ||
    videoExtensions.has(extension) ||
    isScrapboxAudioExtension(extension)
  ) {
    return `![${original}](${hostUrl})`;
  }
  return `[${hostUrl}](${hostUrl})`;
}

function lineAt(text: string, index: number): { line: string; next: number } {
  const newline = text.indexOf("\n", index);
  if (newline === -1) return { line: text.slice(index), next: text.length };
  return { line: text.slice(index, newline), next: newline + 1 };
}

function fileLinkBracket(
  rest: string,
): { file: string; link: string; fileFirst: boolean; raw: string } | null {
  const match = /^\[([^\]\n]+)\]/.exec(rest);
  const inner = match?.[1];
  if (!match || inner === undefined || rest[match[0].length] === "(") return null;
  const tokens = inner
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);
  const first = tokens[0];
  const second = tokens[1];
  if (tokens.length !== 2 || !first || !second) return null;
  if (!/^https?:\/\//i.test(first) || !/^https?:\/\//i.test(second)) return null;
  const firstFile = parseScrapboxFileUrl(first) !== null;
  const secondFile = parseScrapboxFileUrl(second) !== null;
  if (firstFile === secondFile) return null;
  return firstFile
    ? { file: first, link: second, fileFirst: true, raw: match[0] }
    : { file: second, link: first, fileFirst: false, raw: match[0] };
}

function replaceScrapboxFileUrls(
  source: string,
  index: ScrapboxFileIndex,
  visit: (url: string) => void,
): string {
  const text = source.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
  let result = "";
  let cursor = 0;
  let fence: number | null = null;
  while (cursor < text.length) {
    const atLine = cursor === 0 || text[cursor - 1] === "\n";
    if (fence !== null) {
      const current = lineAt(text, cursor);
      const size = /^(`+)/.exec(current.line)?.[1]?.length ?? 0;
      result += text.slice(cursor, current.next);
      cursor = current.next;
      if (size >= fence && current.line.trim() === "`".repeat(size)) fence = null;
      continue;
    }
    if (atLine && text.startsWith("```", cursor)) {
      const current = lineAt(text, cursor);
      fence = /^(```+)/.exec(current.line)?.[1]?.length ?? 3;
      result += text.slice(cursor, current.next);
      cursor = current.next;
      continue;
    }
    if (text[cursor] === "`") {
      const end = text.indexOf("`", cursor + 1);
      if (end !== -1) {
        result += text.slice(cursor, end + 1);
        cursor = end + 1;
        continue;
      }
    }
    const rest = text.slice(cursor);
    const image = /^!\[([^\]]*)\]\(([^)\s]+)\)/.exec(rest);
    if (image?.[2] && parseScrapboxFileUrl(image[2])) {
      visit(image[2]);
      const next = replacement(image[2], index);
      result += next ?? image[0];
      cursor += image[0].length;
      continue;
    }
    const link = /^\[([^\]]*)\]\(([^)\s]+)\)/.exec(rest);
    if (link?.[2] && parseScrapboxFileUrl(link[2])) {
      visit(link[2]);
      const next = replacement(link[2], index);
      result += next ?? link[0];
      cursor += link[0].length;
      continue;
    }
    const doubled = /^\[\[(\s*https?:\/\/[^\]\s]+\s*)\]\]/.exec(rest);
    if (doubled?.[1] && parseScrapboxFileUrl(doubled[1].trim())) {
      const url = doubled[1].trim();
      visit(url);
      const next = replacement(url, index);
      if (next) {
        result += next;
        cursor += doubled[0].length;
        continue;
      }
    }
    const pair = fileLinkBracket(rest);
    if (pair) {
      visit(pair.file);
      const media = replacement(pair.file, index);
      if (media) {
        const other = `[${pair.link}](${pair.link})`;
        result += media.startsWith("![")
          ? `[${media}](${pair.link})`
          : pair.fileFirst
            ? `${media}${other}`
            : `${other}${media}`;
        cursor += pair.raw.length;
        continue;
      }
    }
    const bracket = /^\[(\s*https?:\/\/[^\]\s]+\s*)\]/.exec(rest);
    if (
      bracket?.[1] &&
      rest[bracket[0].length] !== "(" &&
      parseScrapboxFileUrl(bracket[1].trim())
    ) {
      const url = bracket[1].trim();
      visit(url);
      const next = replacement(url, index);
      if (next) {
        result += next;
        cursor += bracket[0].length;
        continue;
      }
    }
    const bare = /^https?:\/\/[^\s<>)\]]+/.exec(rest);
    if (bare?.[0]) {
      const trimmed = bare[0].replace(/[.,;:]+$/, "");
      if (parseScrapboxFileUrl(trimmed)) {
        visit(trimmed);
        const next = replacement(trimmed, index);
        if (next) {
          result += next;
          cursor += trimmed.length;
          continue;
        }
      }
    }
    result += text[cursor] ?? "";
    cursor += 1;
  }
  return result;
}

export function scrapboxFileMarkdown(source: string, index: ScrapboxFileIndex): string {
  return replaceScrapboxFileUrls(source, index, () => undefined);
}

export type ScrapboxFileMention = {
  url: string;
  fileId: string;
  extension: string | null;
  pages: string[];
};

export function collectScrapboxFileMentions(
  pages: readonly { title: string; text: string; image?: string | null }[],
): ScrapboxFileMention[] {
  const found = new Map<string, ScrapboxFileMention>();
  for (const page of pages) {
    const urls = new Set<string>();
    if (page.image) {
      const parsed = parseScrapboxFileUrl(page.image);
      if (parsed) urls.add(page.image.split(/[?#]/)[0] ?? page.image);
    }
    replaceScrapboxFileUrls(page.text, {}, (url) => {
      urls.add(url);
    });
    for (const url of urls) {
      const parsed = parseScrapboxFileUrl(url);
      if (!parsed) continue;
      const key = `${parsed.fileId}.${parsed.extension ?? ""}`;
      const row = found.get(key) ?? {
        url,
        fileId: parsed.fileId,
        extension: parsed.extension,
        pages: [],
      };
      if (!row.pages.includes(page.title)) row.pages.push(page.title);
      found.set(key, row);
    }
  }
  return [...found.values()].sort((left, right) => left.url.localeCompare(right.url));
}

export function scrapboxFileIds(source: string): string[] {
  const ids = new Set<string>();
  replaceScrapboxFileUrls(source, {}, (url) => {
    const parsed = parseScrapboxFileUrl(url);
    if (parsed) ids.add(parsed.fileId);
  });
  return [...ids];
}
