// The X frame is X's own embed page on platform.twitter.com. No X script runs in this document.
// That page reports its height, and this document only applies it.

export const xEmbedOrigin = "https://platform.twitter.com";
const resizeMethod = "twttr.private.resize";
const maxEmbedHeight = 4000;

export type XEmbedFrame = {
  contentWindow: unknown;
  style: { height: string };
};

export type XEmbedDocument = {
  querySelectorAll(selector: string): Iterable<XEmbedFrame>;
};

export type XEmbedEvent = {
  origin: string;
  source: unknown;
  data: unknown;
};

type XEmbedHost = {
  document?: XEmbedDocument;
  addEventListener?(type: "message", listener: (event: XEmbedEvent) => void): void;
};

let boundHost: XEmbedHost | null = null;
let currentDocument: XEmbedDocument | undefined;

// The message is { "twttr.embed": { method: "twttr.private.resize", params: [{ height }] } }.
export function xEmbedHeight(data: unknown): number | null {
  if (!data || typeof data !== "object") return null;
  const call = (data as Record<string, unknown>)["twttr.embed"];
  if (!call || typeof call !== "object") return null;
  const record = call as { method?: unknown; params?: unknown };
  if (record.method !== resizeMethod || !Array.isArray(record.params)) return null;
  const first: unknown = record.params[0];
  if (!first || typeof first !== "object") return null;
  const height = (first as { height?: unknown }).height;
  if (typeof height !== "number" || !Number.isFinite(height) || height <= 0) return null;
  return Math.min(Math.ceil(height), maxEmbedHeight);
}

export function applyXEmbedHeight(frames: Iterable<XEmbedFrame>, event: XEmbedEvent): void {
  if (event.origin !== xEmbedOrigin) return;
  const height = xEmbedHeight(event.data);
  if (height === null) return;
  for (const frame of frames) {
    if (frame.contentWindow !== event.source) continue;
    frame.style.height = `${height}px`;
  }
}

export function renderXPosts(
  doc: XEmbedDocument | undefined = (globalThis as XEmbedHost).document,
  view: XEmbedHost | undefined = globalThis as XEmbedHost,
): void {
  if (!doc || !view) return;
  currentDocument = doc;
  if (boundHost === view || !view.addEventListener) return;
  boundHost = view;
  view.addEventListener("message", (event) => {
    if (!currentDocument) return;
    applyXEmbedHeight(currentDocument.querySelectorAll("iframe.twitter-embed"), event);
  });
}
