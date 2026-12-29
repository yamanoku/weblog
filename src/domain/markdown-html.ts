import { cosenseProjectLink } from "./cosense-project-link.ts";
import { gyazoMarkdown, type GyazoIndex } from "./gyazo.ts";
import {
  isScrapboxAudioExtension,
  scrapboxFileMarkdown,
  type ScrapboxFileIndex,
} from "./scrapbox-file.ts";
import { mediaEmbedHtml, xPostsForEntry, type SpeakerDeckPlayers } from "./media-embed.ts";
import type { PageIconIndex } from "./page-icon.ts";

// Renders a stored article body as HTML. The stored string stays unchanged.

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function safeUrl(url: string): string | null {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  return null;
}

function pathExtension(url: string): string | null {
  try {
    const path = url.startsWith("/") ? url : new URL(url).pathname;
    const extension = path.split(".").pop()?.toLowerCase() ?? "";
    return extension || null;
  } catch {
    return null;
  }
}

// A URL whose path ends with one of these renders as a video with browser controls.
const videoExtensions = new Set(["mp4", "mov"]);

function mediaHtml(url: string, alt: string): string {
  const extension = pathExtension(url);
  const src = escapeHtml(encodeUrlTarget(url));
  if (extension && videoExtensions.has(extension)) {
    return `<video controls src="${src}"></video>`;
  }
  if (extension && isScrapboxAudioExtension(extension)) {
    return `<audio controls preload="none" loading="lazy" src="${src}"></audio>`;
  }
  return `<img src="${src}" alt="${escapeHtml(alt)}">`;
}

// A written half-width parenthesis inside a URL would end the link at the first ")", and a written
// space is not valid inside a URL as such. Only those characters are percent-encoded, and only in
// the HTML the body renders to. The label and the alt keep them.
function encodeUrlTarget(url: string): string {
  return url.replaceAll("(", "%28").replaceAll(")", "%29").replaceAll(" ", "%20");
}

// Where a URL written in (…) ends: nested pairs count, and a tab or a line break ends it without a
// link. A half-width space stays inside the URL and is encoded when the href or src is written.
function urlEndAt(source: string, start: number): number | null {
  let depth = 0;
  for (let cursor = start; cursor < source.length; cursor += 1) {
    const char = source[cursor];
    if (char === "(") depth += 1;
    else if (char === ")") {
      if (depth === 0) return cursor;
      depth -= 1;
    } else if (char !== undefined && char !== " " && /\s/.test(char)) return null;
  }
  return null;
}

function markdownLinkAt(
  source: string,
  index: number,
): { label: string; url: string; end: number } | null {
  if (source[index] !== "[") return null;
  let depth = 1;
  let cursor = index + 1;
  while (cursor < source.length && depth > 0) {
    if (source[cursor] === "[") depth += 1;
    else if (source[cursor] === "]") depth -= 1;
    if (depth > 0) cursor += 1;
  }
  if (depth !== 0 || source[cursor + 1] !== "(") return null;
  const urlEnd = urlEndAt(source, cursor + 2);
  if (urlEnd === null) return null;
  const url = safeUrl(source.slice(cursor + 2, urlEnd));
  if (!url) return null;
  return { label: source.slice(index + 1, cursor), url, end: urlEnd + 1 };
}

// A linked image: [![alt](src)](href). Both URLs end at their own balanced parenthesis.
function linkedImageAt(
  source: string,
  index: number,
): { alt: string; src: string; href: string; end: number } | null {
  if (!source.startsWith("[![", index)) return null;
  const altEnd = source.indexOf("]", index + 3);
  if (altEnd === -1 || !source.startsWith("](", altEnd)) return null;
  const srcEnd = urlEndAt(source, altEnd + 2);
  if (srcEnd === null || !source.startsWith(")](", srcEnd)) return null;
  const hrefEnd = urlEndAt(source, srcEnd + 3);
  if (hrefEnd === null) return null;
  const src = safeUrl(source.slice(altEnd + 2, srcEnd));
  const href = safeUrl(source.slice(srcEnd + 3, hrefEnd));
  if (!src || !href) return null;
  return { alt: source.slice(index + 3, altEnd), src, href, end: hrefEnd + 1 };
}

function iconBracket(
  source: string,
  index: number,
  icons: PageIconIndex,
): { html: string; length: number } | null {
  const match = /^\[([^\]\n]+)\]/.exec(source.slice(index));
  if (!match?.[1] || source[index + match[0].length] === "(" || !match[1].endsWith(".icon"))
    return null;
  const title = match[1].slice(0, -".icon".length);
  const icon = title.length > 0 ? icons[title] : undefined;
  if (!icon) return null;
  const html =
    `<a href="${escapeHtml(icon.href)}">` +
    `<img class="page-icon" src="${escapeHtml(icon.src)}" alt="${escapeHtml(title)}" width="20" height="20" loading="lazy">` +
    `</a>`;
  return { html, length: match[0].length };
}

function renderInline(
  source: string,
  decks: SpeakerDeckPlayers = {},
  links = true,
  icons: PageIconIndex = {},
  xPosts = false,
): string {
  let html = "";
  let index = 0;
  while (index < source.length) {
    if (source.startsWith("~~", index)) {
      const end = source.indexOf("~~", index + 2);
      if (end !== -1) {
        html += `<del>${renderInline(source.slice(index + 2, end), decks, links, icons, xPosts)}</del>`;
        index = end + 2;
        continue;
      }
    }
    if (source.startsWith("***", index)) {
      const end = source.indexOf("***", index + 3);
      if (end !== -1) {
        html += `<strong><em>${renderInline(source.slice(index + 3, end), decks, links, icons, xPosts)}</em></strong>`;
        index = end + 3;
        continue;
      }
    }
    if (source.startsWith("`", index)) {
      const end = source.indexOf("`", index + 1);
      if (end !== -1) {
        html += `<code>${escapeHtml(source.slice(index + 1, end))}</code>`;
        index = end + 1;
        continue;
      }
    }
    if (source.startsWith("**", index)) {
      const end = source.indexOf("**", index + 2);
      if (end !== -1) {
        html += `<strong>${renderInline(source.slice(index + 2, end), decks, links, icons, xPosts)}</strong>`;
        index = end + 2;
        continue;
      }
    }
    if (source[index] === "*") {
      const end = source.indexOf("*", index + 1);
      if (end > index + 1) {
        html += `<em>${renderInline(source.slice(index + 1, end), decks, links, icons, xPosts)}</em>`;
        index = end + 1;
        continue;
      }
    }
    const linked = linkedImageAt(source, index);
    if (linked) {
      const media = mediaHtml(linked.src, linked.alt);
      html += `<a href="${escapeHtml(encodeUrlTarget(linked.href))}">${media}</a>`;
      index += linked.end;
      continue;
    }
    if (source.startsWith("![", index)) {
      const labelEnd = source.indexOf("]", index + 2);
      if (labelEnd !== -1 && source[labelEnd + 1] === "(") {
        const urlEnd = urlEndAt(source, labelEnd + 2);
        if (urlEnd !== null) {
          const url = safeUrl(source.slice(labelEnd + 2, urlEnd));
          if (url) {
            const alt = source.slice(index + 2, labelEnd);
            html += mediaHtml(url, alt);
            index = urlEnd + 1;
            continue;
          }
        }
      }
    }
    if (source[index] === "[") {
      const matched = markdownLinkAt(source, index);
      if (matched) {
        const text = renderInline(matched.label, decks, false, icons, xPosts);
        if (links) {
          // An X post embeds only as a bare URL. A Markdown link stays an anchor.
          const embed = mediaEmbedHtml(matched.url, matched.label, decks, "lazy", false);
          html += embed ?? `<a href="${escapeHtml(encodeUrlTarget(matched.url))}">${text}</a>`;
        } else {
          html += text;
        }
        index = matched.end;
        continue;
      }
      if (links) {
        const icon = iconBracket(source, index, icons);
        if (icon) {
          html += icon.html;
          index += icon.length;
          continue;
        }
      }
      const rawProject = /^\[(\/[^\]\n]*)\]/.exec(source.slice(index));
      const project = rawProject?.[1] ? cosenseProjectLink(rawProject[1]) : null;
      if (rawProject && project && links) {
        html += `<a href="${escapeHtml(project.href)}">${escapeHtml(project.label)}</a>`;
        index += rawProject[0].length;
        continue;
      }
      if (rawProject && project) {
        html += escapeHtml(project.label);
        index += rawProject[0].length;
        continue;
      }
    }
    const bare = links ? /^https?:\/\/[^\s<>)\]]+/.exec(source.slice(index)) : null;
    if (bare?.[0]) {
      const trimmed = bare[0].replace(/[.,;:]+$/, "");
      const embed = mediaEmbedHtml(trimmed, null, decks, "lazy", xPosts);
      if (embed) {
        html += embed;
        index += trimmed.length;
        continue;
      }
    }
    html += escapeHtml(source[index] ?? "");
    index += 1;
  }
  return html;
}

type ListKind = "bullet" | "ordered";

type ListItem = { level: number; kind: ListKind; start: number; text: string };

function listItem(line: string): ListItem | null {
  const indent = /^( *)/.exec(line)?.[1]?.length ?? 0;
  if (indent % 2 !== 0) return null;
  const rest = line.slice(indent);
  const bullet = /^([-*]) (.*)$/.exec(rest);
  if (bullet?.[1] !== undefined && bullet[2] !== undefined) {
    return { level: indent / 2, kind: "bullet", start: 1, text: bullet[2] };
  }
  const ordered = /^(\d{1,9})\. (.*)$/.exec(rest);
  if (ordered?.[1] === undefined || ordered[2] === undefined) return null;
  const start = Number(ordered[1]);
  if (!Number.isInteger(start)) return null;
  return { level: indent / 2, kind: "ordered", start, text: ordered[2] };
}

function splitCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let current = "";
  for (let index = 0; index < trimmed.length; index += 1) {
    if (trimmed[index] === "\\" && trimmed[index + 1] === "|") {
      current += "|";
      index += 1;
      continue;
    }
    if (trimmed[index] === "|") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += trimmed[index] ?? "";
  }
  cells.push(current.trim());
  return cells;
}

function isSeparator(line: string): boolean {
  if (!line.includes("-")) return false;
  const cells = splitCells(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isTableAt(lines: string[], index: number): boolean {
  const line = lines[index] ?? "";
  return line.includes("|") && isSeparator(lines[index + 1] ?? "");
}

function openingFence(text: string): number | null {
  const match = /^(`{3,})(.*)$/.exec(text);
  return match?.[1] ? match[1].length : null;
}

function stripSpaces(line: string, width: number): string {
  let index = 0;
  while (index < width && line[index] === " ") index += 1;
  return line.slice(index);
}

function listCode(
  lines: string[],
  cursor: { index: number },
  level: number,
  text: string,
): string | null {
  const open = openingFence(text);
  if (open !== null) {
    const body: string[] = [];
    const width = level * 2 + 2;
    while (cursor.index < lines.length) {
      const current = lines[cursor.index] ?? "";
      if (current === "") break;
      const trimmed = current.trim();
      const size = /^(`+)$/.exec(trimmed)?.[1]?.length ?? 0;
      if (size >= open && trimmed === "`".repeat(size)) {
        cursor.index += 1;
        break;
      }
      body.push(stripSpaces(current, width));
      cursor.index += 1;
    }
    return `<pre><code>${escapeHtml(body.join("\n"))}</code></pre>`;
  }
  if (!/^code:(\S.*)?$/.test(text)) return null;
  const upcoming = listItem(lines[cursor.index] ?? "");
  if (!upcoming || upcoming.level <= level) return null;
  const body: string[] = [];
  while (cursor.index < lines.length) {
    const row = listItem(lines[cursor.index] ?? "");
    if (!row || row.level <= level) break;
    body.push(`${" ".repeat(row.level - level - 1)}${row.text}`);
    cursor.index += 1;
  }
  return `<pre><code>${escapeHtml(body.join("\n"))}</code></pre>`;
}

function isThematicBreak(line: string): boolean {
  return /^[ \t]*-{3,}[ \t]*$/.test(line);
}

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index] ?? "";
  if (isThematicBreak(line)) return true;
  if (line.startsWith("```")) return true;
  if (/^(#{1,6}) /.test(line)) return true;
  if (listItem(line)) return true;
  if (line.startsWith(">")) return true;
  if (isTableAt(lines, index)) return true;
  if (/^Table: \S/.test(line) && isTableAt(lines, index + 1)) return true;
  return false;
}

function renderList(
  lines: string[],
  cursor: { index: number },
  level: number,
  kind: ListKind,
  start: number,
  decks: SpeakerDeckPlayers,
  icons: PageIconIndex,
  xPosts = false,
): string {
  const items: string[] = [];
  while (cursor.index < lines.length) {
    const parsed = listItem(lines[cursor.index] ?? "");
    if (!parsed || parsed.level < level) break;
    if (parsed.level === level && parsed.kind !== kind) break;
    if (parsed.level > level) {
      const child = renderList(
        lines,
        cursor,
        parsed.level,
        parsed.kind,
        parsed.start,
        decks,
        icons,
        xPosts,
      );
      if (items.length === 0) items.push(`<li>${child}</li>`);
      else items[items.length - 1] = `${items[items.length - 1]?.slice(0, -5) ?? ""}${child}</li>`;
      continue;
    }
    cursor.index += 1;
    const code = listCode(lines, cursor, level, parsed.text);
    if (code) {
      items.push(`<li>${code}</li>`);
      continue;
    }
    let html = "";
    if (parsed.text.startsWith(">")) {
      const quotes = [renderInline(parsed.text.replace(/^>\s?/, ""), decks, true, icons, xPosts)];
      while (cursor.index < lines.length) {
        const quoted = listItem(lines[cursor.index] ?? "");
        if (
          !quoted ||
          quoted.level !== level ||
          quoted.kind !== kind ||
          !quoted.text.startsWith(">")
        )
          break;
        quotes.push(renderInline(quoted.text.replace(/^>\s?/, ""), decks, true, icons, xPosts));
        cursor.index += 1;
      }
      html = `<blockquote>${quotes.map((quote) => `<p>${quote}</p>`).join("")}</blockquote>`;
    } else {
      html = renderInline(parsed.text, decks, true, icons, xPosts);
    }
    const next = listItem(lines[cursor.index] ?? "");
    if (next && next.level > level)
      html += renderList(lines, cursor, next.level, next.kind, next.start, decks, icons, xPosts);
    items.push(`<li>${html}</li>`);
  }
  const tag = kind === "ordered" ? "ol" : "ul";
  const startAttr = kind === "ordered" && start !== 1 ? ` start="${start}"` : "";
  return `<${tag}${startAttr}>${items.join("")}</${tag}>`;
}

function renderTable(
  lines: string[],
  cursor: { index: number },
  caption: string,
  tableId: number,
  decks: SpeakerDeckPlayers,
  icons: PageIconIndex,
  xPosts = false,
): string {
  const header = splitCells(lines[cursor.index] ?? "");
  cursor.index += 2;
  const rows: string[][] = [];
  while (
    cursor.index < lines.length &&
    (lines[cursor.index] ?? "").includes("|") &&
    !isSeparator(lines[cursor.index] ?? "")
  ) {
    const line = lines[cursor.index] ?? "";
    if (line.trim() === "" || isBlockStart(lines, cursor.index)) break;
    rows.push(splitCells(line));
    cursor.index += 1;
  }
  const captionId = `md-table-${tableId}`;
  const captionHtml = caption ? `<caption id="${captionId}">${escapeHtml(caption)}</caption>` : "";
  const label = caption ? ` aria-labelledby="${captionId}"` : ` aria-label="表"`;
  const head = `<thead><tr>${header.map((cell) => `<th scope="col">${renderInline(cell, decks, true, icons, xPosts)}</th>`).join("")}</tr></thead>`;
  const body = `<tbody>${rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${renderInline(cell, decks, true, icons, xPosts)}</td>`).join("")}</tr>`,
    )
    .join("")}</tbody>`;
  return `<div class="table-scroll" tabindex="0" role="region"${label}><table>${captionHtml}${head}${body}</table></div>`;
}

// A p cannot contain the tweet blockquote. The browser would close that p
// early and leave an empty p on each side after the widget loads.
function blocksFromInline(html: string): string[] {
  const twitterEmbed = /<iframe class="twitter-embed"[\s\S]*?<\/iframe>/g;
  const blocks: string[] = [];
  let last = 0;
  for (const match of html.matchAll(twitterEmbed)) {
    const index = match.index ?? 0;
    const before = html.slice(last, index);
    const caption = /(?:<span class="media-embed__label">[^<]*<\/span>)$/.exec(before);
    const text = caption ? before.slice(0, before.length - caption[0].length) : before;
    pushTextBlock(blocks, text);
    blocks.push(`${caption?.[0] ?? ""}${match[0]}`);
    last = index + match[0].length;
  }
  pushTextBlock(blocks, html.slice(last));
  return blocks;
}

function pushTextBlock(blocks: string[], text: string) {
  if (text.trim() === "") return;
  blocks.push(`<p>${text}</p>`);
}

export function markdownToHtml(
  source: string,
  gyazo?: GyazoIndex,
  decks: SpeakerDeckPlayers = {},
  icons: PageIconIndex = {},
  createdAt: string | null = null,
  title: string | null = null,
  scrapbox?: ScrapboxFileIndex,
): string {
  const xPosts = xPostsForEntry(createdAt, title);
  const withFiles = scrapbox ? scrapboxFileMarkdown(source, scrapbox) : source;
  const lines = (gyazo ? gyazoMarkdown(withFiles, gyazo) : withFiles)
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .split("\n");
  const blocks: string[] = [];
  const cursor = { index: 0 };
  let tableSerial = 0;
  while (cursor.index < lines.length) {
    const line = lines[cursor.index] ?? "";
    if (line.trim() === "") {
      cursor.index += 1;
      continue;
    }
    if (line.startsWith("```")) {
      const open = /^(```+)/.exec(line)?.[1]?.length ?? 3;
      const body: string[] = [];
      cursor.index += 1;
      while (cursor.index < lines.length) {
        const current = lines[cursor.index] ?? "";
        const size = /^(`+)/.exec(current)?.[1]?.length ?? 0;
        if (size >= open && current.trim() === "`".repeat(size)) break;
        body.push(current);
        cursor.index += 1;
      }
      if (cursor.index < lines.length) cursor.index += 1;
      blocks.push(`<pre><code>${escapeHtml(body.join("\n"))}</code></pre>`);
      continue;
    }
    if (isThematicBreak(line)) {
      blocks.push("<hr>");
      cursor.index += 1;
      continue;
    }
    const heading = /^(#{1,6}) (.+)$/.exec(line);
    if (heading?.[1] && heading[2]) {
      const level = heading[1].length;
      blocks.push(`<h${level}>${renderInline(heading[2], decks, true, icons, xPosts)}</h${level}>`);
      cursor.index += 1;
      continue;
    }
    const item = listItem(line);
    if (item) {
      blocks.push(
        renderList(lines, cursor, item.level, item.kind, item.start, decks, icons, xPosts),
      );
      continue;
    }
    if (line.startsWith(">")) {
      const quotes: string[] = [];
      while (cursor.index < lines.length && (lines[cursor.index] ?? "").startsWith(">")) {
        const text = (lines[cursor.index] ?? "").replace(/^>\s?/, "");
        quotes.push(
          isThematicBreak(text)
            ? "<hr>"
            : blocksFromInline(renderInline(text, decks, true, icons, xPosts)).join(""),
        );
        cursor.index += 1;
      }
      blocks.push(`<blockquote>${quotes.join("")}</blockquote>`);
      continue;
    }
    const caption = /^Table: (\S(?:.*\S)?)\s*$/.exec(line)?.[1];
    if (caption && isTableAt(lines, cursor.index + 1)) {
      cursor.index += 1;
      tableSerial += 1;
      blocks.push(renderTable(lines, cursor, caption, tableSerial, decks, icons, xPosts));
      continue;
    }
    if (isTableAt(lines, cursor.index)) {
      tableSerial += 1;
      blocks.push(renderTable(lines, cursor, "", tableSerial, decks, icons, xPosts));
      continue;
    }
    const paragraph: string[] = [];
    while (
      cursor.index < lines.length &&
      (lines[cursor.index] ?? "").trim() !== "" &&
      !isBlockStart(lines, cursor.index)
    ) {
      paragraph.push(lines[cursor.index] ?? "");
      cursor.index += 1;
    }
    blocks.push(...blocksFromInline(renderInline(paragraph.join(" "), decks, true, icons, xPosts)));
  }
  return blocks.join("\n");
}
