// The owner edits this list. An item with no year repeats every year on that month and day.
// An item with a year matches only that date.

export type Anniversary = {
  year?: number;
  month: number;
  day: number;
  name: string;
};

export const anniversaries: readonly Anniversary[] = [
  { month: 10, day: 30, name: "誕生日" },
  { year: 2014, month: 11, day: 3, name: "結婚" },
  { year: 2019, month: 9, day: 30, name: "千葉県流山市へ" },
];

export function anniversaryNames(
  year: number,
  month: number,
  day: number,
  list: readonly Anniversary[] = anniversaries,
): string[] {
  const names: string[] = [];
  for (const item of list) {
    if (item.year !== undefined && item.year !== year) continue;
    if (item.month !== month || item.day !== day) continue;
    const name = item.name.trim();
    if (name === "") continue;
    names.push(name);
  }
  return names;
}
