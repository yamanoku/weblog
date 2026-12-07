import { accessTokenKid, importAccessPublicKey, type AccessPublicKey } from "./edit-gate.ts";

const cacheTtlMs = 60 * 60 * 1000;

type CertResponse = {
  ok: boolean;
  text: () => Promise<string>;
};

type CacheEntry = {
  domain: string;
  at: number;
  keys: AccessPublicKey;
};

let cached: CacheEntry | null = null;

export function clearTeamCertificateCache(): void {
  cached = null;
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
  if (!options?.force && cached && cached.domain === domain && now - cached.at < cacheTtlMs) {
    return cached.keys;
  }
  let response: CertResponse;
  try {
    response = await fetchCerts(teamCertificateUrl(domain));
  } catch {
    return cached?.domain === domain ? cached.keys : null;
  }
  if (!response.ok) return cached?.domain === domain ? cached.keys : null;
  try {
    const keys = await importAccessPublicKey(await response.text());
    cached = { domain, at: now, keys };
    return keys;
  } catch {
    return cached?.domain === domain ? cached.keys : null;
  }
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
  return loadTeamCertificates(teamDomain, now, fetchCerts, { force: true });
}
