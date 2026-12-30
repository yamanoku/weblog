import { writeOrigin } from "./hosts.ts";

// The document Content-Security-Policy of public reading. Script, style, and API
// keep 'self' for this host's own assets and routes, and grant webmention.io for
// the receiving parts. Images grant https: for author avatars. Image routes keep
// their own default-src 'none' and do not read this value.

export const documentCsp = `default-src 'none'; script-src 'self' https://webmention.io; style-src 'self' https://webmention.io; connect-src 'self' https://webmention.io ${writeOrigin}; img-src 'self' https:; media-src 'self'; frame-src https://www.youtube-nocookie.com https://open.spotify.com https://speakerdeck.com https://platform.twitter.com; base-uri 'none'; form-action 'self'`;

export function setDocumentCsp(c: { header: (name: string, value: string) => void }): void {
  c.header("content-security-policy", documentCsp);
}
