import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { URL, fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { test } from "vitest";
import { anniversaries } from "../domain/anniversaries.ts";
import {
  adjacentDateTitle,
  isRealDateTitle,
  monthDiaryHrefs,
  monthDocumentTitle,
  monthHref,
  monthLabel,
  monthWeeks,
  parseHomeMonth,
  sameDayLinks,
  shiftMonth,
  tokyoDayBounds,
  type CalendarSource,
} from "../domain/home-calendar.ts";
import { commitEntry, listMonthDiaryHrefs, listSameDayLinks } from "../store/entries.ts";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const today = new Date("2026-11-26T03:00:00.000Z");

function source(
  row: Partial<CalendarSource> & Pick<CalendarSource, "id" | "title" | "kind">,
): CalendarSource {
  return {
    visibility: "public",
    viewPath: null,
    createdAt: null,
    inReplyToId: null,
    ...row,
  };
}

function applyShippedMigrations() {
  const directory = join(rootDir, "db/migrations");
  const files = readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const sqlite = new Database(":memory:");
  for (const name of files) {
    const statements = readFileSync(join(directory, name), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0);
    for (const statement of statements) sqlite.exec(statement);
  }
  return sqlite;
}

test("adjacent date titles handle leap days and year boundaries", () => {
  assert.equal(adjacentDateTitle("2026-12-31", 1), "2027-01-01");
  assert.equal(adjacentDateTitle("2027-01-01", -1), "2026-12-31");
  assert.equal(adjacentDateTitle("2024-03-01", -1), "2024-02-29");
  assert.equal(adjacentDateTitle("2026-02-31", 1), null);
});

test("an absent month is the current Tokyo month, and a bad month is rejected", () => {
  assert.deepEqual(parseHomeMonth(undefined, today), { year: 2026, month: 11 });
  assert.deepEqual(parseHomeMonth("", today), { year: 2026, month: 11 });
  assert.deepEqual(parseHomeMonth("2026-11", today), { year: 2026, month: 11 });
  assert.deepEqual(parseHomeMonth("2020-01", today), { year: 2020, month: 1 });
  assert.equal(parseHomeMonth("2026-13", today), null);
  assert.equal(parseHomeMonth("2026-1", today), null);
  assert.equal(parseHomeMonth("2026-11-26", today), null);
  assert.equal(isRealDateTitle("2026-11-31"), false);
  assert.equal(isRealDateTitle("2024-02-29"), true);
  assert.equal(isRealDateTitle("2026-02-29"), false);
});

test("month movement uses the current month as / and keeps an empty month", () => {
  const current = { year: 2026, month: 11 };
  assert.equal(monthHref(current, current), "/");
  assert.equal(monthHref(shiftMonth(current, -1), current), "/?month=2026-10");
  assert.equal(monthHref(shiftMonth(current, 1), current), "/?month=2026-12");
  assert.equal(monthHref(shiftMonth({ year: 2026, month: 1 }, -1), current), "/?month=2025-12");
  assert.equal(monthLabel({ year: 2026, month: 11 }), "2026年11月");
  assert.equal(monthLabel({ year: 2026, month: 1 }), "2026年1月");
  assert.equal(monthDocumentTitle({ year: 2026, month: 11 }), "2026年11月 - weblog.yamanoku.net");
  const weeks = monthWeeks({ year: 2026, month: 11 }, {}, "2026-11-26");
  assert.equal(weeks[0]?.[0]?.day, 1);
  assert.equal(weeks[0]?.[0]?.date, "2026-11-01");
  assert.equal(
    weeks
      .flat()
      .filter((cell) => cell?.current)
      .map((cell) => cell?.day)
      .join(),
    "26",
  );
  const december = monthWeeks({ year: 2026, month: 12 }, {}, "2026-11-26");
  assert.equal(december[0]?.[0], null);
  assert.equal(december[0]?.[1], null);
  assert.equal(december[0]?.[2]?.day, 1);
  assert.equal(
    december.flat().some((cell) => cell?.current),
    false,
  );
});

test("a calendar link is only a public date diary with a view path", () => {
  const hrefs = monthDiaryHrefs(
    [
      source({ id: "b", title: "2026-11-26", kind: "diary", viewPath: "2026-11-26" }),
      source({ id: "a", title: "2026-11-26", kind: "diary", viewPath: "other" }),
      source({ id: "missing", title: "2026-11-22", kind: "diary", viewPath: null }),
      source({ id: "article", title: "2026-11-21", kind: "article", viewPath: "2026-11-21" }),
      source({ id: "page", title: "2026-11-20", kind: "page", viewPath: "2026-11-20" }),
      source({
        id: "draft",
        title: "2026-11-19",
        kind: "diary",
        visibility: "draft",
        viewPath: "2026-11-19",
      }),
      source({ id: "fake", title: "2026-11-31", kind: "diary", viewPath: "2026-11-31" }),
    ],
    { year: 2026, month: 11 },
  );
  assert.deepEqual(hrefs, { "2026-11-26": "/other" });
  const linked = monthWeeks({ year: 2026, month: 11 }, hrefs, "2026-11-26").flat();
  const day = linked.find((cell) => cell?.date === "2026-11-26");
  assert.equal(day?.href, "/other");
  assert.equal(day?.accessibleName, "2026年11月26日");
  assert.deepEqual(day?.anniversaries, []);
  assert.equal(day?.day, 26);
  assert.equal(day?.current, true);
  assert.equal(linked.find((cell) => cell?.date === "2026-11-22")?.href, null);
});

test("an anniversary emoji repeats on that month and day and skips a missing day", () => {
  const list = [
    { month: 10, day: 30, name: "誕生日", mark: "🎂", since: 1989 },
    { month: 10, day: 30, name: " 記念 ", mark: " 🎉 " },
    { month: 10, day: 30, name: "  ", mark: "🎂" },
    { month: 10, day: 30, name: "空", mark: "  " },
    { year: 1989, since: 1989, month: 10, day: 30, name: "両方", mark: "🎈" },
    { month: 2, day: 29, name: "うるう", mark: "🌙" },
    { month: 2, day: 31, name: "無い", mark: "❌" },
    { year: 2019, month: 4, day: 3, name: "迎え入れた日", mark: "🚪" },
    { month: 4, day: 3, name: "記念", mark: "🎉" },
    { year: 2019, month: 4, day: 3, name: "  ", mark: "🚪" },
    { year: 2024, month: 2, day: 29, name: "一度", mark: "⭐" },
  ];
  const october = monthWeeks({ year: 2026, month: 10 }, {}, "2026-11-26", list).flat();
  const birthday = october.find((cell) => cell?.day === 30);
  assert.deepEqual(birthday?.anniversaries, ["🎂", "🎉"]);
  assert.equal(birthday?.anniversaries.includes("🎈"), false);
  assert.equal(birthday?.accessibleName, "2026年10月30日、誕生日、記念");
  assert.equal(birthday?.accessibleName.includes("両方"), false);
  const born = monthWeeks({ year: 1989, month: 10 }, {}, "2026-11-26", list).flat();
  const bornDay = born.find((cell) => cell?.day === 30);
  assert.deepEqual(bornDay?.anniversaries, ["🎂", "🎉"]);
  assert.equal(bornDay?.accessibleName, "1989年10月30日、誕生日、記念");
  assert.equal(bornDay?.anniversaries.includes("🎈"), false);
  const beforeBirth = monthWeeks({ year: 1988, month: 10 }, {}, "2026-11-26", list).flat();
  const beforeDay = beforeBirth.find((cell) => cell?.day === 30);
  assert.deepEqual(beforeDay?.anniversaries, ["🎉"]);
  assert.equal(beforeDay?.accessibleName, "1988年10月30日、記念");
  assert.deepEqual(october.find((cell) => cell?.day === 1)?.anniversaries, []);
  const february = monthWeeks({ year: 2026, month: 2 }, {}, "2026-11-26", list).flat();
  assert.equal(
    february.some((cell) => cell?.day === 29),
    false,
  );
  const leap = monthWeeks({ year: 2024, month: 2 }, {}, "2026-11-26", list).flat();
  assert.deepEqual(leap.find((cell) => cell?.day === 29)?.anniversaries, ["🌙", "⭐"]);
  const arrived = monthWeeks({ year: 2019, month: 4 }, {}, "2026-11-26", list).flat();
  const third = arrived.find((cell) => cell?.day === 3);
  assert.deepEqual(third?.anniversaries, ["🚪", "🎉"]);
  assert.equal(third?.accessibleName, "2019年4月3日、迎え入れた日、記念");
  const later = monthWeeks({ year: 2020, month: 4 }, {}, "2026-11-26", list).flat();
  const laterThird = later.find((cell) => cell?.day === 3);
  assert.deepEqual(laterThird?.anniversaries, ["🎉"]);
  assert.equal(laterThird?.accessibleName, "2020年4月3日、記念");
  const laterLeap = monthWeeks({ year: 2028, month: 2 }, {}, "2026-11-26", list).flat();
  assert.deepEqual(laterLeap.find((cell) => cell?.day === 29)?.anniversaries, ["🌙"]);
  for (const item of anniversaries) {
    const name = item.name.trim();
    const mark = item.mark.trim();
    const year = item.year ?? item.since ?? (item.month === 2 && item.day === 29 ? 2024 : 2025);
    const probe = new Date(Date.UTC(year, item.month - 1, item.day));
    if (probe.getUTCMonth() !== item.month - 1 || probe.getUTCDate() !== item.day) continue;
    const marked = monthWeeks({ year, month: item.month }, {}, "2026-11-26")
      .flat()
      .find((cell) => cell?.day === item.day);
    assert.equal(marked?.anniversaries.includes(mark), true);
    assert.equal(marked?.anniversaries.includes(name), false);
    assert.equal(marked?.accessibleName.includes(name), true);
    if (item.since === undefined || item.year !== undefined) continue;
    const earlier = monthWeeks({ year: item.since - 1, month: item.month }, {}, "2026-11-26")
      .flat()
      .find((cell) => cell?.day === item.day);
    assert.equal(earlier?.anniversaries.includes(mark), false);
    assert.equal(earlier?.accessibleName.includes(name), false);
  }
});

test("same-day links keep the Tokyo day, oldest first, on this host", () => {
  assert.deepEqual(tokyoDayBounds("2026-11-26"), {
    start: "2026-11-25T15:00:00.000Z",
    end: "2026-11-26T15:00:00.000Z",
  });
  const links = sameDayLinks(
    [
      source({ id: "d", title: "明日", kind: "article", createdAt: "2026-11-26T15:00:00.000Z" }),
      source({ id: "b", title: "メモ", kind: "note", createdAt: "2026-11-26T14:59:59.999Z" }),
      source({
        id: "c",
        title: "保存",
        kind: "bookmark",
        createdAt: "2026-11-26T03:00:00.000Z",
        viewPath: "saved",
      }),
      source({ id: "a", title: "記事", kind: "article", createdAt: "2026-11-25T15:00:00.000Z" }),
      source({
        id: "reply",
        title: "返信",
        kind: "note",
        createdAt: "2026-11-26T01:00:00.000Z",
        inReplyToId: "b",
      }),
      source({
        id: "draft",
        title: "下書き",
        kind: "article",
        visibility: "draft",
        createdAt: "2026-11-26T02:00:00.000Z",
      }),
      source({
        id: "diary",
        title: "2026-11-26",
        kind: "diary",
        createdAt: "2026-11-26T04:00:00.000Z",
        viewPath: "2026-11-26",
      }),
      source({ id: "page", title: "ページ", kind: "page", createdAt: "2026-11-26T05:00:00.000Z" }),
      source({ id: "odd", title: "形", kind: "article", createdAt: "2026-11-26T06:00:00Z" }),
      source({ id: "empty", title: "  ", kind: "article", createdAt: "2026-11-26T07:00:00.000Z" }),
    ],
    "2026-11-26",
  );
  assert.deepEqual(
    links.map((link) => link.id),
    ["a", "c", "empty"],
  );
  assert.equal(links[1]?.href, "/saved");
  assert.equal(links[1]?.text, "保存");
  assert.equal(links[2]?.text, "https://weblog.yamanoku.net/e/empty");
  assert.equal(links[2]?.href, "/e/empty");
  assert.deepEqual(sameDayLinks([], "2026-11-26"), []);
  assert.deepEqual(
    sameDayLinks(
      [source({ id: "x", title: "記事", kind: "article", createdAt: "2026-11-26T01:00:00.000Z" })],
      "topic",
    ),
    [],
  );
});

test("the home page is a month table and a dated diary lists the same day", () => {
  const page = readFileSync(join(rootDir, "pages/index.svelte"), "utf8");
  const loader = readFileSync(join(rootDir, "pages/index.server.ts"), "utf8");
  assert.match(page, /class="month-calendar"/);
  assert.match(page, /<Link[^>]*href="\/feed"[^>]*>フィードに切り替える<\/Link>/);
  assert.match(page, /<caption/);
  assert.match(page, /scope="col">日/);
  assert.match(page, /aria-label="月"/);
  assert.match(page, />前の月</);
  assert.match(page, />次の月</);
  assert.match(page, /aria-current=\{cell\.current \? "date" : undefined\}/);
  assert.match(page, /aria-label=\{cell\.accessibleName\}/);
  assert.match(page, /class:anniversary=\{cell !== null && cell\.anniversaries\.length > 0\}/);
  assert.match(page, /class="anniversary-mark" aria-hidden="true"/);
  assert.match(page, /cell\.anniversaries\.join\(""\)/);
  assert.equal(page.includes("anniversary-name"), false);
  assert.equal(page.includes("persimmon"), false);
  assert.match(page, /datetime=\{cell\.date\}/);
  assert.equal(page.includes("いまどうしてる？"), false);
  assert.equal(page.includes("noteBody"), false);
  assert.equal(page.includes("entry-grid"), false);
  assert.equal(page.includes("cardBodyExcerpt"), false);
  assert.match(loader, /invalid_month/);
  assert.match(loader, /parseHomeMonth/);
  assert.match(loader, /listMonthDiaryHrefs/);
  assert.match(loader, /catalogMonthHrefs/);
  assert.equal(loader.includes("invalid_page"), false);
  assert.equal(loader.includes('query("page")'), false);
  const title = readFileSync(join(rootDir, "pages/[title].svelte"), "utf8");
  const canonical = readFileSync(join(rootDir, "pages/e/[id].svelte"), "utf8");
  assert.match(title, /<SameDay links=\{sameDay\} \/>/);
  assert.match(canonical, /<SameDay links=\{sameDay\} \/>/);
  const section = readFileSync(join(rootDir, "ui/same-day.svelte"), "utf8");
  assert.match(section, /この日に生まれたページ/);
});

test("stored rows use the Tokyo bounds for the calendar and the same-day list", async () => {
  const sqlite = applyShippedMigrations();
  const database = drizzle(sqlite);
  const rows = [
    ["a", "article", "記事", "2026-11-25T15:00:00.000Z", null],
    ["c", "bookmark", "保存", "2026-11-26T03:00:00.000Z", "saved"],
    ["b", "note", "メモ", "2026-11-26T14:59:59.999Z", null],
    ["d", "article", "明日", "2026-11-26T15:00:00.000Z", null],
    ["diary", "diary", "2026-11-26", "2026-11-26T00:00:00.000Z", "2026-11-26"],
    ["nopath", "diary", "2026-11-22", "2026-11-22T00:00:00.000Z", null],
    ["draft", "diary", "2026-11-21", "2026-11-21T00:00:00.000Z", "2026-11-21"],
  ] as const;
  for (const [id, kind, title, createdAt, viewPath] of rows) {
    await commitEntry(database, {
      id,
      kind,
      title,
      body: title,
      visibility: id === "draft" ? "draft" : "public",
      publishedAt: createdAt,
      createdAt,
      updatedAt: createdAt,
      viewPath,
      bookmarkUrl: kind === "bookmark" ? "https://example.com/out" : null,
    });
  }
  assert.deepEqual(await listMonthDiaryHrefs(database, { year: 2026, month: 11 }), {
    "2026-11-26": "/2026-11-26",
  });
  await commitEntry(database, {
    id: "imported",
    kind: "article",
    title: "取り込み",
    body: "取り込み",
    visibility: "public",
    publishedAt: "2026-11-26T01:00:00.000Z",
    cosensePageId: "cosense-1",
    createdAt: "2026-11-26T01:00:00.000Z",
    updatedAt: "2026-11-26T01:00:00.000Z",
    viewPath: "imported",
  });
  const links = await listSameDayLinks(database, "2026-11-26");
  assert.deepEqual(
    links.map((link) => [link.id, link.href, link.text]),
    [
      ["a", "/e/a", "記事"],
      ["c", "/saved", "保存"],
    ],
  );
  sqlite.close();
});
