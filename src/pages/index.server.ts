import { HTTPException } from "hono/http-exception";
import { homeShare } from "../domain/article-share.ts";
import { catalogMonthHrefs } from "../domain/catalog.ts";
import {
  monthDocumentTitle,
  monthHref,
  monthLabel,
  monthWeeks,
  parseHomeMonth,
  shiftMonth,
  tokyoDate,
} from "../domain/home-calendar.ts";
import { defineHandler } from "void";
import { editArticleDatabase } from "../store/edit-article.ts";
import { listMonthDiaryHrefs } from "../store/entries.ts";
import { readsDevCatalog } from "../store/read-source.ts";

function rejectHomeMonth(raw: string | undefined, now: Date) {
  const month = parseHomeMonth(raw, now);
  if (month) return month;
  throw new HTTPException(400, {
    res: new Response("invalid_month", {
      status: 400,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    }),
  });
}

export const loader = defineHandler(async (c) => {
  const now = new Date();
  const month = rejectHomeMonth(c.req.query("month"), now);
  const today = tokyoDate(now);
  const todayMonth = parseHomeMonth(undefined, now);
  if (!todayMonth) throw new HTTPException(400, { message: "invalid_month" });
  const hrefs = readsDevCatalog()
    ? catalogMonthHrefs(month)
    : await listMonthDiaryHrefs(editArticleDatabase(), month);
  const path = monthHref(month, todayMonth);
  return {
    documentTitle: c.req.query("month") ? monthDocumentTitle(month) : "weblog.yamanoku.net",
    share: homeShare(
      c.req.query("month") ? monthDocumentTitle(month) : "weblog.yamanoku.net",
      path,
    ),
    label: monthLabel(month),
    previousHref: monthHref(shiftMonth(month, -1), todayMonth),
    nextHref: monthHref(shiftMonth(month, 1), todayMonth),
    weeks: monthWeeks(month, hrefs, today),
  };
});
