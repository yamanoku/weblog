import { defineHandler } from "void";
import { gyazoContentType } from "../../domain/gyazo.ts";
import { parseScrapboxFilePath } from "../../domain/scrapbox-file.ts";
import { editArticleDatabase } from "../../store/edit-article.ts";
import { readScrapboxObject } from "../../store/scrapbox-objects.ts";

type FileBucket = {
  get(key: string): Promise<{
    body: ReadableStream;
    httpMetadata?: { contentType?: string };
  } | null>;
};

function textResponse(status: number, body: string, cacheControl: string): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": cacheControl,
    },
  });
}

function fileBucket(value: unknown): FileBucket | null {
  if (!value || typeof value !== "object" || typeof (value as FileBucket).get !== "function")
    return null;
  return value as FileBucket;
}

export const GET = defineHandler(async (c) => {
  const parsed = parseScrapboxFilePath(c.req.param("file") ?? "");
  if (!parsed) return textResponse(404, "", "no-store");
  const bucket = fileBucket(c.env.GYAZO_BUCKET);
  if (!bucket) return textResponse(503, "store_unavailable", "no-store");
  let row: { objectKey: string } | null;
  try {
    row = await readScrapboxObject(editArticleDatabase(), parsed.fileId, parsed.extension);
  } catch {
    return textResponse(503, "store_unavailable", "no-store");
  }
  if (!row) return textResponse(404, "", "no-store");
  let object: Awaited<ReturnType<FileBucket["get"]>>;
  try {
    object = await bucket.get(row.objectKey);
  } catch {
    return textResponse(503, "store_unavailable", "no-store");
  }
  if (!object) return textResponse(404, "", "no-store");
  return new Response(object.body, {
    status: 200,
    headers: {
      "content-type": gyazoContentType(parsed.extension, object.httpMetadata?.contentType ?? null),
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
      "cache-control": "public, max-age=86400",
    },
  });
});
