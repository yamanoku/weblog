import { IMPORT_PLAN_LIMIT, reconvertFromPayload } from "../domain/cosense-import.ts";
import { editArticleDatabase } from "../store/edit-article.ts";
import {
  authorizeImport,
  commitImportPage,
  finishImportWalk,
  ImportStoreError,
  planImportPages,
  readImportWalk,
} from "../store/cosense-import.ts";

type ImportRequest = {
  header: (name: string) => string | undefined;
  json: () => Promise<unknown>;
};

function text(status: number, body: string): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function authorized(request: ImportRequest): Promise<boolean> {
  const header = request.header("authorization") ?? "";
  const match = /^Bearer (.+)$/.exec(header);
  const token = match?.[1];
  if (!token) return false;
  return authorizeImport(editArticleDatabase(), token);
}

function storeError(error: unknown): Response {
  if (error instanceof ImportStoreError) return text(503, error.code);
  return text(503, "store_unavailable");
}

function integer(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

export async function getImportWalk(request: ImportRequest): Promise<Response> {
  try {
    if (!(await authorized(request))) return text(401, "unauthorized");
    return json(await readImportWalk(editArticleDatabase()));
  } catch (error) {
    return storeError(error);
  }
}

export async function postImportPlan(request: ImportRequest): Promise<Response> {
  try {
    if (!(await authorized(request))) return text(401, "unauthorized");
    const payload = await request.json().catch(() => null);
    const pages =
      payload && typeof payload === "object" && "pages" in payload ? payload.pages : null;
    if (!Array.isArray(pages)) return text(422, "invalid_source_time");
    if (pages.length > IMPORT_PLAN_LIMIT) return text(422, "plan_too_large");
    const reconvert = reconvertFromPayload(payload);
    if (!reconvert.ok) return text(422, "invalid_reconvert");
    const parsed: { cosensePageId: string; sourceUpdatedAt: number }[] = [];
    for (const page of pages) {
      if (!page || typeof page !== "object") return text(422, "invalid_source_time");
      const id = "cosensePageId" in page ? page.cosensePageId : null;
      const time = "sourceUpdatedAt" in page ? integer(page.sourceUpdatedAt) : null;
      if (typeof id !== "string" || id.length === 0 || time === null)
        return text(422, "invalid_source_time");
      parsed.push({ cosensePageId: id, sourceUpdatedAt: time });
    }
    const planned = await planImportPages(
      editArticleDatabase(),
      parsed,
      reconvert.selection,
      reconvert.overwrite,
    );
    return json({ pages: planned });
  } catch (error) {
    return storeError(error);
  }
}

export async function postImportPage(request: ImportRequest): Promise<Response> {
  try {
    if (!(await authorized(request))) return text(401, "unauthorized");
    const payload = await request.json().catch(() => null);
    if (!payload || typeof payload !== "object") return text(422, "invalid_source_time");
    const id = "cosensePageId" in payload ? payload.cosensePageId : null;
    const title = "title" in payload ? payload.title : null;
    const sourceUpdatedAt = "sourceUpdatedAt" in payload ? integer(payload.sourceUpdatedAt) : null;
    const body = "body" in payload ? payload.body : null;
    const advanceCursor = "advanceCursor" in payload ? payload.advanceCursor === true : false;
    if (
      typeof id !== "string" ||
      id.length === 0 ||
      typeof title !== "string" ||
      sourceUpdatedAt === null
    ) {
      return text(422, "invalid_source_time");
    }
    if (body !== null && typeof body !== "string") return text(422, "invalid_source_time");
    const reconvert = reconvertFromPayload(payload);
    if (!reconvert.ok) return text(422, "invalid_reconvert");
    let sourceCreatedAt: number | undefined;
    if ("sourceCreatedAt" in payload && payload.sourceCreatedAt !== undefined) {
      const created = integer(payload.sourceCreatedAt);
      if (created === null) return text(422, "invalid_source_time");
      sourceCreatedAt = created;
    }
    const outcome = await commitImportPage(editArticleDatabase(), {
      cosensePageId: id,
      title,
      sourceUpdatedAt,
      body,
      sourceCreatedAt,
      advanceCursor,
      reconvert: reconvert.selection,
      reconvertOverwrite: reconvert.overwrite,
    });
    const status =
      outcome === "empty_body" || outcome === "edges_too_large" || outcome === "missing_title"
        ? 422
        : 200;
    return json({ outcome, cosensePageId: id }, status);
  } catch (error) {
    return storeError(error);
  }
}

export async function postImportFinish(request: ImportRequest): Promise<Response> {
  try {
    if (!(await authorized(request))) return text(401, "unauthorized");
    await finishImportWalk(editArticleDatabase());
    return json({ finished: true });
  } catch (error) {
    return storeError(error);
  }
}
