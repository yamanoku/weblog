// Walks https://scrapbox.io/yamanoku/ and posts one page at a time.
// WEBLOG_TOKEN is the owner CLI token. WEBLOG_URL defaults to the write host.
// `--reconvert diary:2025-` re-converts the stored pages that selection names,
// whether or not their source is newer. Without that flag the run decides by
// the replace rules alone. `--overwrite-local-edits` needs that flag too, and
// lets the run replace a local edit inside the selection.

import { cosenseTextToMarkdown } from "../domain/cosense-markdown.ts";
import {
  COSENSE_CREATED_CUTOFF,
  parseReconvert,
  titlesFromSearchBody,
  type ReconvertSelection,
} from "../domain/cosense-import.ts";

const project = "https://scrapbox.io/api/pages/yamanoku";
const host = process.env.WEBLOG_URL ?? "https://weblog.yamanoku.app";
const token = process.env.WEBLOG_TOKEN ?? "";
const userAgent = "Mozilla/5.0";

type CreatedPage = { id: string; created: number };
type ListedPage = { id: string; title: string; updated: number };
type PlanAction = "skip" | "local_edit" | "fetch";

class Stop extends Error {
  status: number;
  constructor(status: number) {
    super("import stopped");
    this.status = status;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(response: Response): number {
  const header = response.headers.get("retry-after");
  if (response.status === 429 && header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds)) return seconds * 1000;
    const date = Date.parse(header);
    if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  }
  return 60_000;
}

async function request(url: string, init: RequestInit = {}): Promise<Response> {
  for (;;) {
    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        headers: { "user-agent": userAgent, ...init.headers },
      });
    } catch {
      await sleep(60_000);
      continue;
    }
    if (response.status === 429 || response.status >= 500) {
      await sleep(retryDelay(response));
      continue;
    }
    return response;
  }
}

async function hostRequest(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${token}`);
  headers.set("user-agent", userAgent);
  if (init.body) headers.set("content-type", "application/json");
  const response = await fetch(`${host}${path}`, { ...init, headers });
  if (response.status === 401) throw new Stop(401);
  return response;
}

async function readCreated(): Promise<Map<string, number>> {
  const created = new Map<string, number>();
  let count = -1;
  for (let skip = 0; ; skip += 1000) {
    const response = await request(`${project}?limit=1000&skip=${skip}`);
    if (!response.ok) throw new Stop(response.status);
    const payload = (await response.json()) as { count: number; pages: CreatedPage[] };
    count = payload.count;
    for (const page of payload.pages) {
      if (page?.id && Number.isInteger(page.created)) created.set(page.id, page.created);
    }
    if (payload.pages.length < 1000) break;
  }
  if (created.size !== count) throw new Stop(0);
  return created;
}

async function readList(): Promise<ListedPage[]> {
  const pages: ListedPage[] = [];
  let following = "";
  for (;;) {
    const url = following
      ? `${project}/search/titles?followingId=${encodeURIComponent(following)}`
      : `${project}/search/titles`;
    const response = await request(url);
    if (!response.ok) throw new Stop(response.status);
    pages.push(...titlesFromSearchBody(await response.json()));
    const next = response.headers.get("x-following-id") ?? "";
    if (!next) return pages;
    following = next;
  }
}

function untilUtcMidnight(): number {
  const next = new Date();
  next.setUTCHours(24, 0, 0, 0);
  return Math.max(1000, next.getTime() - Date.now());
}

const usage = "reconvert_usage --reconvert diary:2025- [--overwrite-local-edits]";

async function plan(
  pages: ListedPage[],
  selection: ReconvertSelection | null,
  overwrite: boolean,
): Promise<Map<string, PlanAction>> {
  for (;;) {
    const response = await hostRequest("/entries/import/plan", {
      method: "POST",
      body: JSON.stringify({
        pages: pages.map((page) => ({ cosensePageId: page.id, sourceUpdatedAt: page.updated })),
        ...(selection ? { reconvert: { ...selection, ...(overwrite ? { overwrite: true } : {}) } } : {}),
      }),
    });
    const text = await response.text();
    if (response.status === 503 && text === "store_allowance") {
      await sleep(untilUtcMidnight());
      continue;
    }
    if (!response.ok) throw new Stop(response.status);
    const payload = JSON.parse(text) as { pages: { cosensePageId: string; action: PlanAction }[] };
    return new Map(payload.pages.map((page) => [page.cosensePageId, page.action]));
  }
}

async function postPage(
  page: ListedPage,
  created: number,
  body: string | null,
  advanceCursor: boolean,
  selection: ReconvertSelection | null,
  overwrite: boolean,
): Promise<string> {
  for (;;) {
    const response = await hostRequest("/entries/import/pages", {
      method: "POST",
      body: JSON.stringify({
        cosensePageId: page.id,
        title: page.title,
        sourceUpdatedAt: page.updated,
        sourceCreatedAt: created,
        body,
        advanceCursor,
        ...(selection ? { reconvert: { ...selection, ...(overwrite ? { overwrite: true } : {}) } } : {}),
      }),
    });
    const text = await response.text();
    if (response.status === 503 && text === "store_allowance") {
      await sleep(untilUtcMidnight());
      continue;
    }
    if (response.status === 503) throw new Stop(503);
    if (!response.ok && response.status !== 422) throw new Stop(response.status);
    const payload = JSON.parse(text) as { outcome: string };
    return payload.outcome;
  }
}

async function fetchBody(title: string): Promise<string> {
  const response = await request(`${project}/${encodeURIComponent(title)}/text`);
  if (!response.ok) throw new Stop(response.status);
  return cosenseTextToMarkdown(await response.text(), title);
}

async function main(): Promise<number> {
  const flag = process.argv.indexOf("--reconvert");
  let selection: ReconvertSelection | null = null;
  if (flag !== -1) {
    selection = parseReconvert(flag + 1 < process.argv.length ? process.argv[flag + 1] : "");
    if (!selection) {
      console.error(usage);
      return 1;
    }
  }
  const overwrite = process.argv.includes("--overwrite-local-edits");
  if (overwrite && !selection) {
    console.error(usage);
    return 1;
  }
  if (!token) return 1;
  const walkResponse = await hostRequest("/entries/import");
  if (!walkResponse.ok) return 1;
  const walk = (await walkResponse.json()) as {
    finished: boolean;
    lastCompletedPageId: string | null;
  };
  const created = await readCreated();
  const list = await readList();
  let start = 0;
  if (!walk.finished && walk.lastCompletedPageId) {
    const index = list.findIndex((page) => page.id === walk.lastCompletedPageId);
    if (index === -1) {
      console.log(`cursor_missing ${walk.lastCompletedPageId}`);
      return 1;
    }
    start = index + 1;
  }
  const advance = !walk.finished;
  for (let index = start; index < list.length; index += 80) {
    const chunk = list.slice(index, index + 80);
    const inSet = chunk.filter((page) => {
      const time = created.get(page.id);
      return time !== undefined && time <= COSENSE_CREATED_CUTOFF;
    });
    const actions = inSet.length > 0 ? await plan(inSet, selection, overwrite) : new Map<string, PlanAction>();
    for (const page of chunk) {
      const time = created.get(page.id);
      if (time === undefined || time > COSENSE_CREATED_CUTOFF) continue;
      const action = actions.get(page.id);
      if (action === "skip") continue;
      if (action === "local_edit") {
        console.log(`local_edit ${page.id}`);
        continue;
      }
      const body = await fetchBody(page.title);
      const outcome = await postPage(page, time, body, advance, selection, overwrite);
      if (outcome === "local_edit_overwritten") console.log(`local_edit_overwritten ${page.id}`);
      else if (outcome === "empty_body") console.log(`empty_body ${page.id}`);
      else if (outcome === "missing_title") console.log(`missing_title ${page.id}`);
      else if (outcome === "edges_too_large") console.log(`edges_too_large ${page.id}`);
      else if (
        outcome === "need_body" ||
        outcome === "outside_target" ||
        outcome === "summary_omitted"
      )
        continue;
    }
    console.error(`import ${Math.min(index + chunk.length, list.length)}/${list.length}`);
  }
  if (advance) {
    const finish = await hostRequest("/entries/import/finish", { method: "POST", body: "{}" });
    if (!finish.ok) return 1;
  }
  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    const status = error instanceof Stop ? error.status : 0;
    console.error(`import_failed ${status}`);
    process.exitCode = 1;
  });
