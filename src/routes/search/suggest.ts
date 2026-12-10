import { defineHandler } from "void";
import {
  titleSearchItems,
  titleSearchSuggestionLimit,
  titleSearchTerm,
} from "../../domain/title-search.ts";
import { loadTitleSearch } from "../../store/title-search.ts";

export const GET = defineHandler(async (c) => {
  const term = titleSearchTerm(c.req.query("q"));
  const rows = term == null ? [] : (await loadTitleSearch(term, titleSearchSuggestionLimit, 0)).rows;
  return new Response(JSON.stringify({ items: titleSearchItems(rows) }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
});
