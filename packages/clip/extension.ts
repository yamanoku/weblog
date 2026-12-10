type ClipPage = {
  title?: unknown;
  url?: unknown;
};

type ClipOpen = { href: string } | { refusal: "missing_bookmark_url" };

type ChromeTab = {
  url?: string;
  title?: string;
};

type ChromeLike = {
  action?: {
    onClicked?: {
      addListener: (listener: (tab: ChromeTab) => void) => void;
    };
  };
  tabs?: {
    create: (options: { url: string }) => void;
  };
};

type WeblogClip = {
  bookmarkFormHref: (page: ClipPage | null | undefined) => ClipOpen;
};

const HOST = "https://weblog.yamanoku.net";

function normalizeTitle(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ");
}

function bookmarkFormHref(page: ClipPage | null | undefined): ClipOpen {
  const url = typeof page?.url === "string" ? page.url.trim() : "";
  if (!/^https?:\/\//i.test(url)) return { refusal: "missing_bookmark_url" };
  const title = encodeURIComponent(normalizeTitle(page?.title));
  return { href: `${HOST}/new?title=${title}&url=${encodeURIComponent(url)}` };
}

(function () {
  const scope = globalThis as {
    window?: { weblogClip?: WeblogClip };
    chrome?: ChromeLike;
  };
  if (scope.window) {
    scope.window.weblogClip = { bookmarkFormHref };
  }
  const chromeApi = scope.chrome;
  const clicks = chromeApi?.action?.onClicked;
  const tabs = chromeApi?.tabs;
  if (!clicks || !tabs) return;
  clicks.addListener((tab) => {
    const opened = bookmarkFormHref({ title: tab?.title, url: tab?.url });
    if ("href" in opened) tabs.create({ url: opened.href });
  });
})();
