// The document Content-Security-Policy of public reading. WebMention's receiving
// grants webmention.io for script, style, and API, and https: for author avatars.
// Image routes keep their own default-src 'none' and do not read this value.

export const documentCsp =
  "default-src 'none'; script-src https://webmention.io; style-src https://webmention.io; connect-src https://webmention.io; img-src 'self' https:; media-src 'self'; frame-src https://www.youtube-nocookie.com https://open.spotify.com https://speakerdeck.com https://platform.twitter.com; base-uri 'none'; form-action 'none'";

// GET /e/{id} carries a reply field on a face that shows it. The form posts to /edit.
export const documentCspWithReply = documentCsp.replace("form-action 'none'", "form-action /edit");

export function setDocumentCsp(
  c: { header: (name: string, value: string) => void },
  reply = false,
): void {
  c.header("content-security-policy", reply ? documentCspWithReply : documentCsp);
}
