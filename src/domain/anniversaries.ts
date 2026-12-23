// The owner edits this list. Each item repeats every year on that month and day.

export type Anniversary = {
  month: number;
  day: number;
  name: string;
};

export const anniversaries: readonly Anniversary[] = [{ month: 10, day: 30, name: "誕生日" }];

export function anniversaryNames(
  month: number,
  day: number,
  list: readonly Anniversary[] = anniversaries,
): string[] {
  const names: string[] = [];
  for (const item of list) {
    if (item.month !== month || item.day !== day) continue;
    const name = item.name.trim();
    if (name === "") continue;
    names.push(name);
  }
  return names;
}
