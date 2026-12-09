// widgets.js scans once, often before Svelte has placed the blockquote, and an
// in-app navigation inserts the blockquote without running the script again.
const WIDGETS_SRC = "https://platform.x.com/widgets.js";

type Twttr = {
  ready?: (fn: () => void) => void;
  widgets?: { load?: (root?: object) => void };
  _e?: Array<() => void>;
};

export type XWidgetView = {
  twttr?: Twttr;
};

export type XWidgetDocument = {
  querySelector(selector: string): unknown;
  createElement(tag: "script"): XWidgetScript;
  body: { appendChild(node: XWidgetScript): void } | null;
};

export type XWidgetScript = {
  async: boolean;
  src: string;
  loader?: boolean;
  setAttribute(name: string, value: string): void;
};

const host = globalThis as { document?: XWidgetDocument } & XWidgetView;

export function renderXPosts(
  doc: XWidgetDocument | undefined = host.document,
  view: XWidgetView | undefined = host,
): void {
  if (!doc?.querySelector("blockquote.twitter-tweet") || !view) return;
  const scan = () => {
    view.twttr?.widgets?.load?.();
  };
  const api = view.twttr;
  if (api?.widgets?.load || api?.ready) {
    if (api.ready) api.ready(scan);
    else scan();
    return;
  }
  const queue = api?._e ?? [];
  const stub: Twttr = api ?? {};
  stub._e = queue;
  stub.ready = (fn) => {
    queue.push(fn);
  };
  view.twttr = stub;
  stub.ready(scan);
  // A script tag inside {@html} is not executed. Add one loader the browser will run.
  if (doc.querySelector("script[data-x-embed-loader]") || !doc.body) return;
  const script = doc.createElement("script");
  script.async = true;
  script.src = WIDGETS_SRC;
  script.setAttribute("charset", "utf-8");
  script.setAttribute("data-x-embed-loader", "");
  doc.body.appendChild(script);
}
