import { defineHandler } from "void";
import { allowSearchRead, searchBudgetKey } from "../../domain/read-budget.ts";
import {
  titleSearchItems,
  titleSearchPage,
  titleSearchPageCount,
  titleSearchPageSize,
  titleSearchResultsHref,
  titleSearchTerm,
} from "../../domain/title-search.ts";
import { loadTitleSearch } from "../../store/title-search.ts";

export const loader = defineHandler(async (c) => {
  c.header("cache-control", "private, no-store");
  const term = titleSearchTerm(c.req.query("q"));
  const page = titleSearchPage(c.req.query("page"));
  if (
    term != null &&
    !allowSearchRead(searchBudgetKey(c.req.header("cf-connecting-ip")), Date.now())
  ) {
    return new Response("too_many_requests", {
      status: 429,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        "retry-after": "60",
      },
    });
  }
  if (term == null) {
    return {
      documentTitle: "検索 - weblog.yamanoku.net",
      term: "",
      items: [],
      empty: false,
      previousHref: null as string | null,
      nextHref: null as string | null,
      firstHref: null as string | null,
    };
  }
  const found = await loadTitleSearch(term, titleSearchPageSize, (page - 1) * titleSearchPageSize);
  const pages = titleSearchPageCount(found.total, titleSearchPageSize);
  const items = titleSearchItems(found.rows);
  return {
    documentTitle: `${term} - 検索 - weblog.yamanoku.net`,
    term,
    items,
    empty: items.length === 0 && pages === 0,
    previousHref: page > 1 && page <= pages ? titleSearchResultsHref(term, page - 1) : null,
    nextHref: page < pages ? titleSearchResultsHref(term, page + 1) : null,
    firstHref: pages > 0 && items.length === 0 ? titleSearchResultsHref(term, 1) : null,
  };
});
