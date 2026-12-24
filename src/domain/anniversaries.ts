// The owner edits this list. An item with no year and no since repeats every year on that month and day.
// `since` matches that year and later. An item with a year matches only that date.
// An item with both year and since does not match.
// `name` is the spoken label. `mark` is the emoji shown on the calendar.

export type Anniversary = {
  year?: number;
  since?: number;
  month: number;
  day: number;
  name: string;
  mark: string;
};

export type AnniversaryHit = {
  name: string;
  mark: string;
};

export const anniversaries: readonly Anniversary[] = [
  { month: 10, day: 30, name: "誕生日", mark: "🎂", since: 1989 },
  { year: 2014, month: 11, day: 3, name: "結婚", mark: "💍" },
  { year: 2019, month: 9, day: 30, name: "千葉県流山市へ", mark: "🏠" },
];

export function anniversaryHits(
  year: number,
  month: number,
  day: number,
  list: readonly Anniversary[] = anniversaries,
): AnniversaryHit[] {
  const hits: AnniversaryHit[] = [];
  for (const item of list) {
    if (item.year !== undefined && item.since !== undefined) continue;
    if (item.year !== undefined && item.year !== year) continue;
    if (item.since !== undefined && year < item.since) continue;
    if (item.month !== month || item.day !== day) continue;
    const name = item.name.trim();
    const mark = item.mark.trim();
    if (name === "" || mark === "") continue;
    hits.push({ name, mark });
  }
  return hits;
}
