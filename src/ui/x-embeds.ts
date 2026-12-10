// widgets.js runs inside the sandboxed frame. The parent only applies the height that frame reports.

export const xEmbedMessage = "weblog-x-embed";
const maxEmbedHeight = 2000;

export type XEmbedFrame = {
  contentWindow: unknown;
  style: { height: string };
};

export type XEmbedDocument = {
  querySelectorAll(selector: string): Iterable<XEmbedFrame>;
};

export type XEmbedEvent = {
  source: unknown;
  data: unknown;
};

type XEmbedHost = {
  document?: XEmbedDocument;
  addEventListener?(type: "message", listener: (event: XEmbedEvent) => void): void;
};

let boundHost: XEmbedHost | null = null;
let currentDocument: XEmbedDocument | undefined;

export function xEmbedHeight(data: unknown): number | null {
  if (!data || typeof data !== "object") return null;
  const record = data as { source?: unknown; height?: unknown };
  if (record.source !== xEmbedMessage) return null;
  if (typeof record.height !== "number" || !Number.isFinite(record.height) || record.height < 0) return null;
  return Math.min(Math.ceil(record.height), maxEmbedHeight);
}

export function applyXEmbedHeight(frames: Iterable<XEmbedFrame>, event: XEmbedEvent): void {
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
