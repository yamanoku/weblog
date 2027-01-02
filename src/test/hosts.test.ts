import assert from "node:assert/strict";
import { test } from "vitest";
import {
  editHrefFor,
  hostDispatch,
  hostRole,
  loginStatusHeaders,
  previewPath,
  publicLink,
  publicReadingChrome,
  saveLocation,
} from "../domain/hosts.ts";

const pathFor = (entry: { id: string; visibility: string; viewPath?: string | null }) =>
  entry.visibility === "public" && entry.viewPath
    ? `/${encodeURIComponent(entry.viewPath)}`
    : `/e/${entry.id}`;

test("login status allows credentials only from the public origin", () => {
  const allowed = loginStatusHeaders("https://weblog.yamanoku.net");
  assert.equal(allowed["access-control-allow-origin"], "https://weblog.yamanoku.net");
  assert.equal(allowed["access-control-allow-credentials"], "true");
  assert.equal(allowed["cache-control"], "private, no-store");
  assert.equal(allowed.vary, "Cookie, Origin");
  for (const origin of [
    undefined,
    "",
    "https://weblog.yamanoku.app",
    "https://weblog.yamanoku.net.evil.example",
    "https://weblog.yamanoku.net/",
    "http://weblog.yamanoku.net",
  ]) {
    const denied = loginStatusHeaders(origin);
    assert.equal(denied["access-control-allow-origin"], undefined);
    assert.equal(denied["access-control-allow-credentials"], undefined);
    assert.equal(denied.vary, "Cookie");
  }
});

test("the reading face is the public host and a write-host draft, not a write screen", () => {
  assert.equal(publicReadingChrome("public", "/"), true);
  assert.equal(publicReadingChrome("public", "/edit"), true);
  assert.equal(publicReadingChrome("write", "/"), false);
  assert.equal(publicReadingChrome("write", "/edit"), false);
  assert.equal(publicReadingChrome("write", "/e/entry"), true);
  assert.equal(publicReadingChrome("write", "/e/entry/extra"), false);
  assert.equal(publicReadingChrome("local", "/"), true);
  assert.equal(publicReadingChrome("local", "/edit/1"), false);
  assert.equal(publicReadingChrome("local", "/mypage"), false);
});

test("host roles keep the public name and the write name apart", () => {
  assert.equal(hostRole("weblog.yamanoku.net"), "public");
  assert.equal(hostRole("WEBLOG.YAMANOKU.NET:443"), "public");
  assert.equal(hostRole("weblog.yamanoku.workers.dev"), "public");
  assert.equal(hostRole("weblog.yamanoku.app"), "write");
  assert.equal(hostRole("weblog.yamanoku.app:8443"), "write");
  assert.equal(hostRole("localhost:5173"), "local");
  assert.equal(hostRole("127.0.0.1"), "local");
  assert.equal(hostRole("[::1]:5173"), "local");
  assert.equal(hostRole("yamanoku.app"), "public");
});

test("the public host moves write screens and refuses write methods and APIs", () => {
  assert.deepEqual(hostDispatch({ host: "weblog.yamanoku.net", method: "GET", path: "/edit" }), {
    kind: "redirect",
    location: "https://weblog.yamanoku.app/edit",
  });
  assert.deepEqual(
    hostDispatch({
      host: "weblog.yamanoku.net",
      method: "GET",
      path: "/new",
      search: "?title=a",
    }),
    { kind: "redirect", location: "https://weblog.yamanoku.app/new?title=a" },
  );
  assert.deepEqual(hostDispatch({ host: "weblog.yamanoku.net", method: "POST", path: "/edit" }), {
    kind: "reject",
  });
  assert.deepEqual(
    hostDispatch({ host: "weblog.yamanoku.net", method: "POST", path: "/entries" }),
    { kind: "reject" },
  );
  assert.deepEqual(hostDispatch({ host: "weblog.yamanoku.net", method: "GET", path: "/tokens" }), {
    kind: "reject",
  });
  assert.deepEqual(hostDispatch({ host: "weblog.yamanoku.net", method: "GET", path: "/" }), {
    kind: "next",
  });
  assert.deepEqual(
    hostDispatch({ host: "weblog.yamanoku.net", method: "GET", path: "/note-images/one" }),
    { kind: "next" },
  );
});

test("the write host keeps writes and preview, and does not publish the public face", () => {
  assert.equal(previewPath("/e/abc"), true);
  assert.equal(previewPath("/e/abc/extra"), false);
  assert.deepEqual(hostDispatch({ host: "weblog.yamanoku.app", method: "POST", path: "/edit" }), {
    kind: "next",
  });
  assert.deepEqual(
    hostDispatch({ host: "weblog.yamanoku.app", method: "POST", path: "/entries" }),
    { kind: "next" },
  );
  assert.deepEqual(hostDispatch({ host: "weblog.yamanoku.app", method: "GET", path: "/e/abc" }), {
    kind: "next",
  });
  assert.deepEqual(hostDispatch({ host: "weblog.yamanoku.app", method: "GET", path: "/" }), {
    kind: "redirect",
    location: "https://weblog.yamanoku.net/",
  });
  assert.deepEqual(
    hostDispatch({ host: "weblog.yamanoku.app", method: "GET", path: "/assets/app.js" }),
    { kind: "next" },
  );
  assert.deepEqual(
    hostDispatch({ host: "weblog.yamanoku.app", method: "GET", path: "/cdn-cgi/access/login" }),
    { kind: "next" },
  );
  assert.deepEqual(hostDispatch({ host: "weblog.yamanoku.app", method: "POST", path: "/" }), {
    kind: "reject",
  });
  assert.deepEqual(hostDispatch({ host: "localhost:5173", method: "POST", path: "/edit" }), {
    kind: "next",
  });
});

test("edit links and save locations follow the host role", () => {
  assert.equal(editHrefFor("a", "article", "public", false), "https://weblog.yamanoku.app/edit/a");
  assert.equal(editHrefFor("a", "unknown", "public", true), null);
  assert.equal(editHrefFor("a", "article", "local", false), null);
  assert.equal(editHrefFor("a", "page", "write", true), "/edit/a");
  assert.equal(
    saveLocation({ id: "n", visibility: "public", viewPath: null }, "write", pathFor),
    "https://weblog.yamanoku.net/e/n",
  );
  assert.equal(
    saveLocation({ id: "d", visibility: "draft", viewPath: null }, "write", pathFor),
    "/e/d",
  );
  assert.equal(
    saveLocation({ id: "p", visibility: "public", viewPath: "Title" }, "local", pathFor),
    "/Title",
  );
  assert.equal(publicLink("/e/n", "write"), "https://weblog.yamanoku.net/e/n");
  assert.equal(publicLink("/e/n", "local"), "/e/n");
});
