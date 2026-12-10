export const titleSearchTermLimit = 200;

// The compared fragment is the trimmed field, cut at 200 scalar values.
export function titleSearchTerm(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  if (trimmed.length === 0) return null;
  return Array.from(trimmed).slice(0, titleSearchTermLimit).join("");
}
