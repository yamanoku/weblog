"use strict";
const HOST = "https://weblog.yamanoku.net";
function normalizeTitle(value) {
    if (typeof value !== "string")
        return "";
    return value.trim().replace(/\s+/g, " ");
}
function bookmarkFormHref(page) {
    const url = typeof page?.url === "string" ? page.url.trim() : "";
    if (!/^https?:\/\//i.test(url))
        return { refusal: "missing_bookmark_url" };
    const title = encodeURIComponent(normalizeTitle(page?.title));
    return { href: `${HOST}/new?title=${title}&url=${encodeURIComponent(url)}` };
}
(function () {
    const scope = globalThis;
    if (scope.window) {
        scope.window.weblogClip = { bookmarkFormHref };
    }
    const chromeApi = scope.chrome;
    const clicks = chromeApi?.action?.onClicked;
    const tabs = chromeApi?.tabs;
    if (!clicks || !tabs)
        return;
    clicks.addListener((tab) => {
        const opened = bookmarkFormHref({ title: tab?.title, url: tab?.url });
        if ("href" in opened)
            tabs.create({ url: opened.href });
    });
})();
