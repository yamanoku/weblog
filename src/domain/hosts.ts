// Public reading stays on weblog.yamanoku.net. Writing stays on weblog.yamanoku.app.
// One Worker serves both. The apex yamanoku.app is not a host of this app.

export const publicHost = "weblog.yamanoku.net";
export const writeHost = "weblog.yamanoku.app";
export const publicOrigin = `https://${publicHost}`;
export const writeOrigin = `https://${writeHost}`;

export type HostRole = "public" | "write" | "local";

export type HostDispatch =
  | { kind: "next" }
  | { kind: "redirect"; location: string }
  | { kind: "reject" };

const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);

export function hostnameOf(value: string): string {
  const first = value.split(",")[0]?.trim().toLowerCase() ?? "";
  if (first.startsWith("[")) {
    const end = first.indexOf("]");
    return end === -1 ? first : first.slice(1, end);
  }
  return first.replace(/:\d+$/, "");
}

export function hostRole(host: string): HostRole {
  const name = hostnameOf(host);
  if (name === writeHost) return "write";
  if (localHosts.has(name)) return "local";
  return "public";
}

export function requestHostRole(host: string | undefined): HostRole {
  return hostRole(host ?? "");
}

function writeScreen(path: string): boolean {
  return (
    path === "/login" ||
    path.startsWith("/login/") ||
    path === "/edit" ||
    path.startsWith("/edit/") ||
    path === "/new" ||
    path.startsWith("/new/") ||
    path === "/mypage" ||
    path.startsWith("/mypage/")
  );
}

// The public host, and local pages that are not write screens, use the reading face.
// The write host keeps the Digital Agency chrome, including draft preview at /e/{id}.
export function publicReadingChrome(role: HostRole, path: string): boolean {
  if (role === "write") return false;
  if (role === "public") return true;
  return !writeScreen(path);
}

function writeApi(path: string): boolean {
  return (
    path === "/entries" ||
    path.startsWith("/entries/") ||
    path === "/tokens" ||
    path.startsWith("/tokens/")
  );
}

// Draft preview and the note reply form. One id segment, no extra slash.
export function previewPath(path: string): boolean {
  if (!path.startsWith("/e/")) return false;
  const id = path.slice(3);
  return id.length > 0 && !id.includes("/");
}

function passedOnWriteHost(path: string): boolean {
  if (writeScreen(path) || writeApi(path) || previewPath(path)) return true;
  if (path.startsWith("/cdn-cgi/") || path === "/cdn-cgi") return true;
  if (path.startsWith("/assets/") || path.startsWith("/icons/")) return true;
  if (path.startsWith("/@") || path.startsWith("/__void")) return true;
  return (
    path === "/manifest.webmanifest" ||
    path === "/default-og-image.png" ||
    path === "/og-image-weblog.png"
  );
}

function safeMethod(method: string): boolean {
  const name = method.toUpperCase();
  return name === "GET" || name === "HEAD";
}

// Public host GET of a write screen moves to the write host. POST is not a write mouth.
// The write host does not publish a second public face or a second actor.
export function hostDispatch(input: {
  host: string;
  method: string;
  path: string;
  search?: string;
}): HostDispatch {
  if (input.path.startsWith("/__void")) return { kind: "next" };
  const role = hostRole(input.host);
  if (role === "local") return { kind: "next" };
  const search = input.search ?? "";
  if (role === "public") {
    if (writeScreen(input.path)) {
      if (!safeMethod(input.method)) return { kind: "reject" };
      return { kind: "redirect", location: `${writeOrigin}${input.path}${search}` };
    }
    if (writeApi(input.path)) return { kind: "reject" };
    return { kind: "next" };
  }
  if (passedOnWriteHost(input.path)) return { kind: "next" };
  if (!safeMethod(input.method)) return { kind: "reject" };
  return { kind: "redirect", location: `${publicOrigin}${input.path}${search}` };
}

const editableKinds = new Set(["article", "diary", "bookmark", "page"]);

// The public host supplies an absolute target, but the page reveals it only after
// the write host verifies this browser. Local and the write host use a relative link.
export function editHrefFor(
  id: string,
  kind: string | undefined,
  role: HostRole,
  owner: boolean,
): string | null {
  if (!kind || !editableKinds.has(kind)) return null;
  if (role === "public") return `${writeOrigin}/edit/${id}`;
  if (owner) return `/edit/${id}`;
  return null;
}

// A published save on the write host opens the public host. A draft stays here.
// Local dev keeps the relative path.
export function saveLocation(
  entry: { id: string; visibility: string; viewPath?: string | null },
  role: HostRole,
  pathFor: (entry: { id: string; visibility: string; viewPath?: string | null }) => string,
): string {
  const path = pathFor(entry);
  if (role === "write" && entry.visibility === "public") return `${publicOrigin}${path}`;
  return path;
}

export function publicLink(path: string, role: HostRole): string {
  if (role === "write") return `${publicOrigin}${path}`;
  return path;
}

// GET /login/status may be read from the public origin only. Any other Origin,
// including a prefix of the public origin, gets no CORS headers.
export function loginStatusHeaders(origin: string | undefined): Record<string, string> {
  const headers: Record<string, string> = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "private, no-store",
    vary: "Cookie",
  };
  if (origin === publicOrigin) {
    headers["access-control-allow-origin"] = publicOrigin;
    headers["access-control-allow-credentials"] = "true";
    headers.vary = "Cookie, Origin";
  }
  return headers;
}
