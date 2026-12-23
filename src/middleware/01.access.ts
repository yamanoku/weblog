import { defineMiddleware } from "void";
import {
  accessAssertion,
  accessIssuer,
  decideEditAccess,
  editAccessDecision,
  editPathNeedsAccess,
  loginPathNeedsAccess,
} from "../access/edit-gate.ts";
import { certificatesForToken } from "../access/team-certs.ts";
import { crossSiteWrite, requestOrigin } from "../access/write-origin.ts";
import {
  hostDispatch,
  hostRole,
  previewPath,
  publicReadingChrome,
  type HostRole,
} from "../domain/hosts.ts";
import { readsDevCatalog } from "../store/read-source.ts";

declare module "void" {
  interface CloudContextVariables {
    shared: { face: HostRole; reading: boolean };
  }
}

type EnvStore = { getStore?: () => unknown };

function rawEnv(): Record<string, unknown> | null {
  const globals = globalThis as unknown as Record<symbol, EnvStore | undefined>;
  const store = globals[Symbol.for("void.envContext.v1")];
  const value = store?.getStore?.();
  if (!value || typeof value !== "object") return null;
  return value as Record<string, unknown>;
}

function readSetting(context: { env: unknown }, name: string): string {
  const sources = [rawEnv(), context.env];
  for (const source of sources) {
    if (!source || typeof source !== "object") continue;
    const value = (source as Record<string, unknown>)[name];
    if (typeof value === "string") return value.trim();
  }
  const proc = globalThis.process;
  const fromProcess = proc?.env?.[name];
  return typeof fromProcess === "string" ? fromProcess.trim() : "";
}

type AccessContext = {
  env: unknown;
  req: { header: (name: string) => string | undefined };
};

async function fetchTeamCerts(url: string) {
  const response = await fetch(url);
  return { ok: response.ok, text: () => response.text() };
}

async function accessSettings(context: AccessContext, assertion: string) {
  const teamDomain = readSetting(context, "ACCESS_TEAM_DOMAIN");
  const now = Date.now();
  const publicKey =
    assertion.length > 0
      ? await certificatesForToken(teamDomain, assertion, now, fetchTeamCerts)
      : null;
  return {
    ownerEmail: readSetting(context, "OWNER_EMAIL"),
    issuer: accessIssuer(teamDomain),
    audience: readSetting(context, "ACCESS_AUD"),
    publicKey,
    now,
  };
}

function presentedAssertion(context: AccessContext): string {
  return accessAssertion(
    context.req.header("Cf-Access-Jwt-Assertion") ?? "",
    context.req.header("cookie") ?? "",
  );
}

// Home-page note field. A missing or invalid JWT is not the owner. This does not reject the request.
export async function verifiedOwner(context: AccessContext): Promise<boolean> {
  const assertion = presentedAssertion(context);
  const decision = await decideEditAccess({
    header: assertion,
    ...(await accessSettings(context, assertion)),
  });
  return decision.ok;
}

function requestHost(context: AccessContext, url: URL): string {
  return context.req.header("x-forwarded-host") ?? context.req.header("host") ?? url.host;
}

export default defineMiddleware(async (context, next) => {
  const url = new URL(context.req.url);
  const host = requestHost(context, url);
  const face = hostRole(host);
  context.set("shared", {
    face,
    reading: publicReadingChrome(face, context.req.path),
  });
  const origin = requestOrigin(
    context.req.header("x-forwarded-proto") ?? url.protocol.replace(":", ""),
    host,
  );
  const dispatched = hostDispatch({
    host,
    method: context.req.method,
    path: context.req.path,
    search: url.search,
  });
  if (dispatched.kind === "redirect") {
    return context.redirect(dispatched.location, 302);
  }
  if (dispatched.kind === "reject") {
    return context.text("Not found", 404, { "cache-control": "no-store" });
  }
  if (
    crossSiteWrite({
      method: context.req.method,
      origin: context.req.header("origin") ?? "",
      fetchSite: context.req.header("sec-fetch-site") ?? "",
      requestOrigin: origin,
    })
  ) {
    return context.text("cross_site", 403, { "cache-control": "no-store" });
  }
  const assertion = presentedAssertion(context);
  if (face === "write" && previewPath(context.req.path)) {
    const decision = await editAccessDecision(
      "/edit",
      assertion,
      await accessSettings(context, assertion),
      { method: context.req.method, localPreview: false },
    );
    if (!decision.ok) {
      return context.text("Not found", 404, { "cache-control": "no-store" });
    }
  }
  const gated = loginPathNeedsAccess(context.req.path) || editPathNeedsAccess(context.req.path);
  const decision = await editAccessDecision(
    context.req.path,
    assertion,
    await accessSettings(context, gated ? assertion : ""),
    { method: context.req.method, localPreview: readsDevCatalog() },
  );
  if (!decision.ok) {
    const status = decision.status === 404 ? 404 : 401;
    const body = status === 404 ? "Not found" : "Unauthorized";
    return context.text(body, status, { "cache-control": "no-store" });
  }
  await next();
});
