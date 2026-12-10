// A browser sends Origin on a POST. The CLI does not. A cross-site form is refused
// before the owner check, so a cookie is not enough to delete or reissue.

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export function crossSiteWrite(input: {
  method: string;
  origin: string;
  fetchSite: string;
  requestOrigin: string;
}): boolean {
  if (safeMethods.has(input.method.toUpperCase())) return false;
  if (input.fetchSite.trim().toLowerCase() === "cross-site") return true;
  const origin = input.origin.trim();
  if (origin.length === 0) return false;
  try {
    return new URL(origin).origin !== new URL(input.requestOrigin).origin;
  } catch {
    return true;
  }
}

export function requestOrigin(proto: string, host: string): string {
  const scheme = proto.split(",")[0]?.trim().toLowerCase() ?? "";
  const name = host.split(",")[0]?.trim() ?? "";
  if (scheme !== "http" && scheme !== "https") return "";
  if (name.length === 0) return "";
  return `${scheme}://${name}`;
}
