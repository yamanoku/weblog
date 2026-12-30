import { titleSearchTerm } from "./title-search-term.ts";

// The header form is the tool. These strings are the agent-facing contract.
// Visible labels stay 検索.

export const agentSearchToolName = "search_titles";

export const agentSearchToolDescription =
  "Opens the title search list for a fragment of a published entry title.";

export const agentSearchParamDescription = "A fragment of a published entry title.";

export const agentSearchEmptyResult =
  "The fragment is empty, so the title search list was not opened.";

// A fragment title search would submit opens the list. An empty one stays.
export function agentSearchOpensList(raw: string | null | undefined): boolean {
  return titleSearchTerm(raw) != null;
}
