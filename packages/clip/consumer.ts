import { URL } from "node:url";
import { readFileSync } from "node:fs";
import vm from "node:vm";

type WeblogClip = {
  bookmarkFormHref: (page: unknown) => { href?: string; refusal?: string };
};

const script = readFileSync(new URL("./extension.js", import.meta.url), "utf8");
const window: { weblogClip?: WeblogClip } = {};
const context = vm.createContext({ window, encodeURIComponent });
vm.runInContext(script, context, { filename: "extension.js" });
if ("module" in context || "require" in context) {
  throw new Error("browser script saw Node loaders");
}

const clip = window.weblogClip;
if (!clip) throw new Error("window.weblogClip missing");
const fixture = JSON.parse(readFileSync(new URL("./fixtures/article.json", import.meta.url), "utf8")) as {
  title: string;
  url: string;
};
const first = clip.bookmarkFormHref(fixture);
const second = clip.bookmarkFormHref(fixture);
if (first.href !== second.href || !first.href) {
  throw new Error("form URL changed between launches");
}
const target = new URL(first.href);
if (target.origin !== "https://weblog.yamanoku.net" || target.pathname !== "/new") {
  throw new Error(`form URL missing ${first.href}`);
}
if (target.searchParams.get("title") !== fixture.title || target.searchParams.get("url") !== fixture.url) {
  throw new Error(`form fields missing ${first.href}`);
}
process.stdout.write(`${first.href}\n`);
