import { accessTokenKid, importAccessPublicKey, type AccessPublicKey } from "./edit-gate.ts";

const cacheTtlMs = 60 * 60 * 1000;
const failureTtlMs = 60 * 1000;
const refreshGapMs = 60 * 1000;

type CertResponse = {
  ok: boolean;
  text: () => Promise<string>;
};

type CacheEntry = {
  domain: string;
  at: number;
  keys: AccessPublicKey | null;
};

let cached: CacheEntry | null = null;
let lastForceAt = 0;

export function clearTeamCertificateCache(): void {
  cached = null;
  lastForceAt = 0;
}

export function teamCertificateUrl(teamDomain: string): string {
  return `https://${teamDomain}.cloudflareaccess.com/cdn-cgi/access/certs`;
}

export async function loadTeamCertificates(
  teamDomain: string,
  now: number,
  fetchCerts: (url: string) => Promise<CertResponse>,
  options?: { force?: boolean },
): Promise<AccessPublicKey | null> {
  const domain = teamDomain.trim();
  if (domain.length === 0 || domain.includes("/") || domain.includes(":")) return null;
  const freshFor = cached?.keys ? cacheTtlMs : failureTtlMs;
  if (!options?.force && cached && cached.domain === domain && now - cached.at < freshFor) {
    return cached.keys;
  }
  let response: CertResponse;
  try {
    response = await fetchCerts(teamCertificateUrl(domain));
  } catch {
    return rememberFailure(domain, now);
  }
  if (!response.ok) return rememberFailure(domain, now);
  try {
    const keys = await importAccessPublicKey(await response.text());
    cached = { domain, at: now, keys };
    return keys;
  } catch {
    return rememberFailure(domain, now);
  }
}

function rememberFailure(domain: string, now: number): AccessPublicKey | null {
  if (cached?.domain === domain && cached.keys) return cached.keys;
  cached = { domain, at: now, keys: null };
  return null;
}

// A kid that is missing from the cached set is fetched again. Access rotates the team certificate.
export async function certificatesForToken(
  teamDomain: string,
  token: string,
  now: number,
  fetchCerts: (url: string) => Promise<CertResponse>,
): Promise<AccessPublicKey | null> {
  const keys = await loadTeamCertificates(teamDomain, now, fetchCerts);
  if (!keys) return null;
  const kid = accessTokenKid(token);
  if (kid === null || keys.keys.some((item) => item.kid === kid)) return keys;
  if (now - lastForceAt < refreshGapMs) return keys;
  lastForceAt = now;
  return loadTeamCertificates(teamDomain, now, fetchCerts, { force: true });
}
