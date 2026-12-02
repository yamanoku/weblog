// The body of a diary created for one Tokyo date.
// Each line is the same link the same-day list would show.

import { isRealDateTitle, tokyoDate } from "./home-calendar.ts";
import type { SameDayLink } from "./same-day.ts";

const isoInstant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export type DayDiarySubject = {
  kind: string;
  visibility: string;
  createdAt: string;
  cosensePageId: string | null;
  inReplyToId: string | null;
};

export function tokyoDateOfInstant(iso: string): string | null {
  if (!isoInstant.test(iso)) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const day = tokyoDate(date);
  return isRealDateTitle(day) ? day : null;
}

// A diary, a page, a reply, and a Cosense row do not belong to a generated day diary.
export function dayDiaryDate(subject: DayDiarySubject): string | null {
  if (subject.kind !== "article" && subject.kind !== "note" && subject.kind !== "bookmark") {
    return null;
  }
  if (subject.cosensePageId) return null;
  if (subject.inReplyToId) return null;
  return tokyoDateOfInstant(subject.createdAt);
}

// Only a public qualifying row may create the diary. A draft save may still refresh one.
export function dayDiaryMayCreate(subject: DayDiarySubject): boolean {
  return subject.visibility === "public" && dayDiaryDate(subject) !== null;
}

// `]` and line breaks would break the Markdown link, so they become spaces.
export function dayDiaryBody(links: readonly SameDayLink[]): string {
  return links.map((link) => `[${linkLabel(link.text)}](${link.href})`).join("\n");
}

function linkLabel(text: string): string {
  return text.replaceAll("]", " ").replaceAll("\r", " ").replaceAll("\n", " ");
}
