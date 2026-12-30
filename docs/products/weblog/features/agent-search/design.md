# Agent title search design

[日本語](design.ja.md)

## About this document

This design implements [Agent title search](requirements.md) for [weblog.yamanoku.net](../../product.md). It names how the existing header form becomes one agent tool and opens the title-search list. It does not restate the acceptance criteria. What matches stays in [Title search](../search/requirements.md).

### Readers

People and agents who implement or change this feature.

### Prior knowledge

[Agent title search](requirements.md), the header form in [Title search](../search/requirements.md), and the host split in [Write host](../write-host/requirements.md).

### Out of this document

Suggestion timing, the covering index, and the list page stay in title search. Entry HTML, feeds, and WebMention stay in the features that already own them.

## Approach

The existing header search form is the tool. A page whose face is `public` or `local` renders that form as one declarative tool. The write host renders the same form for a person and does not render it as a tool. The face is already known when the first HTML is written, so the tool is present or absent in that first HTML. Client script does not add it later and does not remove it after paint.

An agent call fills the existing `q` field and submits the form. The browser then navigates, in the same tab, to the first title-search list for that field value. This page does not build a title list for the agent. A fragment that title search would refuse to submit cancels the submit and leaves the current page in place.

Public entry documents use `form-action 'self'`. They previously sent `form-action 'none'`, which blocks the form navigation this feature requires. A form on the document may submit only to this host. Other origins stay refused. No other CSP directive changes.

## Architecture and sequence

The form is the only new surface. The list request is the existing `GET /search`. There is no new route and no second tool.

```mermaid
sequenceDiagram
  participant Agent
  participant Form
  participant Browser
  participant Worker
  Agent->>Form: Call search_titles with q
  Form->>Form: Fill q and submit
  alt Fragment is empty or whitespace
    Form-->>Agent: The list was not opened
    Note over Browser: The tab stays on the current page
  else Fragment can be submitted
    Form->>Browser: GET /search?q= in this tab
    Browser->>Worker: GET /search?q=
    Worker-->>Browser: The existing list HTML
  end
```

A cancelled call that has not submitted does not open the list. This feature adds no cancel control.

No entity diagram. This feature adds no table, column, or edge. The list still reads the title-search index.

## API and interfaces

### The form as a tool

On a `public` or `local` face, the header form carries three annotations. `toolname` is `search_titles`. `tooldescription` is `Opens the title search list for a fragment of a published entry title.` `toolautosubmit` is present, so the call submits without waiting for the person to press 検索. The `q` field carries `toolparamdescription` with the text `A fragment of a published entry title.` Those sentences are for the agent. The visible labels stay 検索. The description does not mention a body, a past title, a bookmark URL, or a draft.

The write-host form omits `toolname`, `tooldescription`, `toolautosubmit`, and `toolparamdescription`. Omitting the name or the description is what leaves the tool unregistered. The form still has one text field, `method="get"`, `action="/search"`, and the submit control named 検索. No second button is added.

The tool has one input because the form has one named field, `q`. There is no field for a page, a kind, or a body, so the opened URL has no `page`. The browser encodes `q` as it already does for a person's submit.

A browser that ignores the annotations still shows the same form. The page does not add a fallback control.

### Submit

A non-empty fragment uses the form's own GET. The submit handler does not cancel that navigation and does not call `respondWith`. Cancelling it would disconnect the tool call from the navigation and would invite a script to return titles. The destination is `/search` with the submitted `q` and no `page`.

An empty or whitespace-only fragment cancels the submit. The handler does not set the tab's location. When the submit was invoked by an agent, the handler completes the call with the sentence `The fragment is empty, so the title search list was not opened.` That sentence names no title. A person's empty submit does not complete an agent call.

Before either path continues, the handler aborts a pending suggestion timer and a suggestion request that has not finished. The tool path does not call the suggestion endpoint. A person's later typing still requests suggestions, as title search already does.

### Focus

This feature adds no CSS for the tool's active form or submit control. The browser's own outline, if it paints one, is enough. The requirements ask for no new focus style.

## How it connects to external services

None. The host does not call a model, and it does not store an origin-trial token. A browser that understands the form annotations offers the tool. Chrome can do that locally when `chrome://flags/#enable-webmcp-testing` is enabled, as [the WebMCP overview](https://developer.chrome.com/docs/ai/webmcp) describes. A browser that does not understand the annotations leaves the person's search in place. The declarative form behavior is the [Declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api), as updated on 2026-09-25, and the [declarative API explainer](https://github.com/webmachinelearning/webmcp/blob/main/declarative-api-explainer.md).

## Data handling

The fragment stays in the request URL and in the field the person can see. This feature writes no row, no log, and no tool result that copies titles. The list page handles the fragment as title search already does.

## Authentication and authorization

No credential is required. An owner sees the same tool and the same public titles as any other reader. The write host does not offer the tool, including to the owner.

## Security notes

The tool's only success path is the existing public list navigation. It does not create, update, publish, or delete an entry. It does not send a WebMention or follow an actor.

`form-action 'self'` is the grant that lets that navigation happen on a public entry document. It does not grant another origin. This feature does not add `allow="tools"` to an iframe, and it does not send a permissions policy that offers the tool to another origin. The browser's default `tools` policy remains `self`.

The empty-call sentence is fixed text. It is not the field value and not a title from the store. The success path returns no tool payload from this page. The list HTML is the same document a person receives, including its existing escaping. The title-search rate limit still counts the list read. This feature adds no limit and no bypass. A suggestion read is not part of the call.

## Deploy notes

None. The annotation and the `form-action` change go out with the normal Worker deploy. No migration and no token are required. Readers whose browsers ignore the annotations keep the current search.

## Alternatives considered

### An imperative tool that returns titles

`registerTool` could search and return JSON without using the form. That avoids the form policy, and it can name read-only and consequential hints. It is a second path beside the form, and it would return titles as the tool result. The requirements forbid that result and ask for the same list a person opens. The form annotations keep one path.

### Fill the field and wait for the person

Omitting `toolautosubmit` focuses the form and waits for 検索. That is the safer default in the explainer. The requirements choose the automatic list instead, so the attribute is present.

### Keep `form-action 'none'` and navigate from script

The submit handler could cancel the form and assign the list URL. That avoids changing the document policy. The explainer treats `preventDefault` as the path that does not navigate and that returns a scripted tool result. The selected design lets the form navigate, and widens only `form-action` to `'self'`, so the browser can attach that navigation to the call.

### A structured tool result or `ld+json`

`respondWith` or a JSON-LD block on the list page could hand titles back to the agent. The requirements say the opened page is the result, not a title list from the tool. Neither is added.

### An origin-trial token in the repository

A token would offer the tool to Chrome users who have not set the local flag. The requirements do not require every browser to offer the tool, and they add no contract or fee. The token stays out until a later decision asks for it.

## Open issues

None.
