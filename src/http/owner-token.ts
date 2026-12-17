import { editArticleDatabase } from "../store/edit-article.ts";
import { issueOwnerToken, tokenMatches, type TokenDatabase } from "../store/owner-token.ts";
import { ownerToken } from "../db/schema.ts";

type TokenRequest = {
  header: (name: string) => string | undefined;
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

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function html(token: string): Response {
  const body = `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<title>CLI トークン</title>
<h1>CLI トークン</h1>
<p>この値は、この応答で一度だけ表示します。WEBLOG_TOKEN に置いてください。</p>
<pre>${escapeHtml(token)}</pre>`;
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

async function bearerMatches(database: TokenDatabase, header: string): Promise<boolean> {
  const match = /^Bearer (.+)$/.exec(header);
  const token = match?.[1];
  if (!token) return false;
  const rows = await database.select({ hash: ownerToken.hash }).from(ownerToken);
  const hash = rows[0]?.hash;
  if (!hash) return false;
  return tokenMatches(hash, token);
}

export async function postEditToken(
  database: TokenDatabase = editArticleDatabase(),
): Promise<Response> {
  try {
    return html(await issueOwnerToken(database));
  } catch {
    return text(503, "store_unavailable");
  }
}

export async function postReissueToken(
  request: TokenRequest,
  database: TokenDatabase = editArticleDatabase(),
): Promise<Response> {
  try {
    if (!(await bearerMatches(database, request.header("authorization") ?? ""))) {
      return json({ error: "unauthorized" }, 401);
    }
    return json({ token: await issueOwnerToken(database) });
  } catch {
    return text(503, "store_unavailable");
  }
}
