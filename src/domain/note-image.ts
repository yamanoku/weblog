// One still image stored with an entry. The body text stays what the owner typed.
// The canonical host does not follow the request Host header.

export const noteImageByteLimit = 8 * 1024 * 1024;

// This host stores at most 1500 Unicode scalar values of alternative text.
export const noteImageAltLimit = 1500;

export const noteImageMediaTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;

export type NoteImageMediaType = (typeof noteImageMediaTypes)[number];

export type NoteImageBytes = {
  mediaType: NoteImageMediaType;
  bytes: Uint8Array;
};

export type NoteImageError = "image_type" | "image_too_large" | "image_count";

export type NoteImageAltError = "image_alt" | "image_alt_length";

export function noteImagePath(id: string): string {
  return `/note-images/${id}`;
}

export function noteImageCanonicalUrl(id: string): string {
  return `https://weblog.yamanoku.net/note-images/${id}`;
}

// Mastodon reads a Note attachment whose type is Image.
// https://docs.joinmastodon.org/spec/activitypub/
export function noteActivityAttachment(id: string, mediaType: NoteImageMediaType, name: string) {
  return {
    type: "Image",
    mediaType,
    url: noteImageCanonicalUrl(id),
    name,
  };
}

export function sniffNoteImage(bytes: Uint8Array): NoteImageMediaType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (bytes.length >= 6) {
    const head = String.fromCharCode(
      bytes[0]!,
      bytes[1]!,
      bytes[2]!,
      bytes[3]!,
      bytes[4]!,
      bytes[5]!,
    );
    if (head === "GIF87a" || head === "GIF89a") return "image/gif";
  }
  if (bytes.length >= 12) {
    const riff = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
    const webp = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
    if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  }
  return null;
}

export function acceptNoteImage(
  bytes: Uint8Array,
): { image: NoteImageBytes } | { error: NoteImageError } {
  if (bytes.byteLength > noteImageByteLimit) return { error: "image_too_large" };
  const mediaType = sniffNoteImage(bytes);
  if (!mediaType) return { error: "image_type" };
  return { image: { mediaType, bytes } };
}

export function encodeNoteImage(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let index = 0; index < bytes.length; index += 8192) {
    const slice = bytes.subarray(index, index + 8192);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(""));
}

export function decodeNoteImage(value: string): Uint8Array | null {
  if (value.length === 0 || value.length % 4 !== 0) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  } catch {
    return null;
  }
}

export function noteImageIsPublic(
  entry: { kind: string; visibility: string } | null,
  mediaType: string | null,
): mediaType is NoteImageMediaType {
  return (
    (entry?.kind === "article" ||
      entry?.kind === "diary" ||
      entry?.kind === "bookmark" ||
      entry?.kind === "page") &&
    entry.visibility === "public" &&
    noteImageMediaTypes.some((type) => type === mediaType)
  );
}
