// After a public article or bookmark save, keep one diary for that Tokyo date.
// The body is the same-day link list. A body the owner has changed is left as written.

import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, eq } from "void/db";
import { entries } from "../db/schema.ts";
import { isReservedTitle } from "../domain/catalog.ts";
import {
  dayDiaryBody,
  dayDiaryDate,
  dayDiaryMayCreate,
  type DayDiarySubject,
} from "../domain/day-diary.ts";
import { articlePathTitle } from "../domain/public-article.ts";
import { commitEntry, listSameDayLinks } from "./entries.ts";

export type DayDiaryPlan = {
  date: string;
  previousBody: string;
  allowCreate: boolean;
};

export async function planDayDiary(
  database: BetterSQLite3Database,
  subject: DayDiarySubject,
): Promise<DayDiaryPlan | null> {
  const date = dayDiaryDate(subject);
  if (!date) return null;
  const links = await listSameDayLinks(database, date);
  return {
    date,
    previousBody: dayDiaryBody(links),
    allowCreate: dayDiaryMayCreate(subject),
  };
}

export async function applyDayDiary(
  database: BetterSQLite3Database,
  plan: DayDiaryPlan | null,
  now: string,
): Promise<void> {
  if (!plan) return;
  const nextBody = dayDiaryBody(await listSameDayLinks(database, plan.date));
  const diaries = await database
    .select()
    .from(entries)
    .where(and(eq(entries.kind, "diary"), eq(entries.title, plan.date)));
  if (diaries.length > 1) return;
  const diary = diaries[0];
  if (!diary) {
    if (!plan.allowCreate || nextBody === "") return;
    const id = crypto.randomUUID();
    await commitEntry(database, {
      id,
      kind: "diary",
      title: plan.date,
      body: nextBody,
      visibility: "public",
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
      viewPath: await diaryViewPath(database, id, plan.date),
    });
    return;
  }
  if (diary.visibility !== "public") return;
  if (nextBody === "") return;
  if (diary.body !== plan.previousBody && diary.body !== nextBody) return;
  if (diary.body === nextBody) return;
  await database
    .update(entries)
    .set({ body: nextBody, updatedAt: now })
    .where(eq(entries.id, diary.id));
}

async function diaryViewPath(
  database: BetterSQLite3Database,
  id: string,
  title: string,
): Promise<string | null> {
  const path = articlePathTitle(title);
  if (path.length === 0 || isReservedTitle(path)) return null;
  const taken = await database
    .select({ id: entries.id })
    .from(entries)
    .where(eq(entries.viewPath, path));
  if (taken.some((row) => row.id !== id)) return null;
  return path;
}
