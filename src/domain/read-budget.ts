// One isolate. A new isolate starts empty. This is not a global quota.

const hits = new Map<string, number[]>();

export const searchReadLimit = 30;
export const searchReadWindowMs = 60_000;

export function clearReadBudget(): void {
  hits.clear();
}

export function searchBudgetKey(address: string | undefined): string {
  const value = address?.trim() ?? "";
  return value.length > 0 ? value : "missing";
}

export function allowSearchRead(
  key: string,
  now: number,
  limit = searchReadLimit,
  windowMs = searchReadWindowMs,
): boolean {
  const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  if (!hits.has(key) && hits.size >= 1024) hits.clear();
  recent.push(now);
  hits.set(key, recent);
  return true;
}
