import { defineHandler } from "void";
import { allowSearchRead, searchBudgetKey } from "../../domain/read-budget.ts";
import {
  titleSearchItems,
  titleSearchSuggestionLimit,
  titleSearchTerm,
} from "../../domain/title-search.ts";
import { loadTitleSearch } from "../../store/title-search.ts";

function tooMany(): Response {
  return new Response("too_many_requests", {
    status: 429,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "retry-after": "60",
    },
  });
}

export const GET = defineHandler(async (c) => {
  const term = titleSearchTerm(c.req.query("q"));
  if (
    term != null &&
    !allowSearchRead(searchBudgetKey(c.req.header("cf-connecting-ip")), Date.now())
  ) {
    return tooMany();
  }
  const rows =
    term == null ? [] : (await loadTitleSearch(term, titleSearchSuggestionLimit, 0, false)).rows;
  return new Response(JSON.stringify({ items: titleSearchItems(rows) }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
});
