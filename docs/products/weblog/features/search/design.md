# Title search design

[日本語](design.ja.md)

## About this document

This design implements [Title search](requirements.md) for [weblog.yamanoku.net](../../product.md). It names how a typed fragment becomes a suggestion or a results page. It does not restate the acceptance criteria.

### Readers

People and agents who change this feature.

### Prior knowledge

[Title search](requirements.md) and the view-path rule in [Owner writing](../owner-writing/requirements.md).

### Out of this document

The HTML of an opened entry, feeds, and the edit screen stay in the features that already own them.

## Approach

On the write host, the header form is the published Digital Agency Design System search box. On the public host, the same fields are painted by the reading face, so those snippet rules are not the used values. The reader submits it with GET to the results page. While the field has a fragment, the browser asks for at most 8 titles and shows them under the field. The first HTML of a page does not include those titles.

The host compares the fragment with `instr` on `entries.title`. The read uses a covering index that stores the title and the columns the response needs, and does not store `body`. A suggestion and a results page use the same predicate. The results page returns 50 matches at a time.

The combobox stylesheet is not in the published HTML snippets. The component page still marks that source as not yet published, as read on 2026-12-10 from [the combobox overview](https://design.digital.go.jp/dads/components/combobox/). The suggestion list therefore uses the published search box, a list, and the combobox roles. The search box stylesheet is the published `search-box.css` from [design-system-example-components-html](https://github.com/digital-go-jp/design-system-example-components-html/tree/main/src/components/search-box).

## Architecture and sequence

```mermaid
sequenceDiagram
  participant Reader
  participant Page
  participant Worker
  participant D1
  Reader->>Page: Type a fragment
  Page->>Worker: GET /search/suggest?q=
  Worker->>D1: Read matching titles
  D1-->>Worker: At most 8 titles
  Worker-->>Page: JSON items
  Page-->>Reader: Suggestion list, or no list
  Reader->>Page: Submit the form
  Page->>Worker: GET /search?q=
  Worker->>D1: Read one page of titles
  Worker-->>Reader: Results HTML
```

An empty fragment stops before the read. `vp dev` uses the same match on the local catalog and does not open D1.

## Data model

No new table and no new column. The read index is `entries_search_title` on `(visibility, kind, updated_at, id, title, view_path)`. Its condition is `visibility = 'public'`, `in_reply_to_id` is null, and `kind` is `article`, `diary`, `note`, or `bookmark`. One index row is one matching entry. The query selects those columns only. `instr(title, ?)` cannot seek a b-tree range, so the plan scans this index and skips `body`.

The compared fragment is the trimmed field, cut at 200 Unicode scalar values. `page` is a positive integer, and any other value is page 1. Offset is `(page - 1) * 50`.

The link is `/{view_path}` when `view_path` is present and is not a reserved comparison key. Otherwise the link is `/e/{id}`.

## APIs and interfaces

### Header form

Every HTML page renders the form outside the row of the mark and the login link. The mark is on the left and the login link is on the right. The form is `GET /search` with one field named `q`. The header uses the search box at `data-size="sm"`. The magnifying-glass icon inside the field is `type="submit"`, and its accessible name is 検索. The field's accessible name is also 検索. There is no second button beside the field.

The browser does not request suggestions for the value already in the field when the page arrives. A request starts after the reader changes the field, waits 300 milliseconds from the last change, and drops a response for an older fragment. An empty field clears the list and does not send the request. Zero items leave the list out of the document. Enter submits the form. Enter while a suggestion is highlighted opens that suggestion. A keydown that is still an IME composition does not submit and does not open a suggestion.

Each suggestion is an anchor with `role="option"`. `aria-selected="true"` is the keyboard highlight. The list does not move that state when the pointer enters an option, so hover is a separate paint. On the write host, hover copies the published search-box option: background `--color-neutral-solid-gray-50` and a `1/16 rem` underline. The link color stays the link component's hover color. Hover on the highlighted option keeps the yellow background and adds that underline. On the reading face, hover mixes 14% `--today` into `--paper`, keeps `--ink`, and underlines. Hover on the highlighted option keeps the `--today` fill and `--today-ink` text, and underlines in that text color. These hover rules are inside `@media (hover: hover)`, so a pointer that cannot hover does not keep a sticky highlight. Pressing an option is darker than hover: `--color-neutral-solid-gray-100` and the link component's press color on the write host, and a 28% mix of `--today` into `--paper` on the reading face. Forced colors paint hover and press with `Highlight` and `HighlightText`.

### `GET /search/suggest`

The query name is `q`. The response is JSON `{"items":[{"title":"...","href":"..."}]}` with `content-type: application/json; charset=utf-8` and `cache-control: no-store`. An empty `q` returns `{"items":[]}` and does not read titles. A fragment returns at most 8 items. That read selects those rows and does not count the matches. The response has no body text and no draft.

### `GET /search`

This is a Svelte page. The response is 200 HTML with `cache-control: private, no-store`. `q` is the fragment and `page` is the page number. The page lists `title` links for that page. It shows 一致するタイトルはありません when the fragment matches nothing. An empty fragment lists nothing and does not show that sentence. A page past the last page lists nothing and links to page 1 of the same fragment. The next and previous links are 次の結果 and 前の結果.

The comparison key `search` is reserved, so a title does not take `GET /search`.

## External services

None. The stylesheet is a copied file, not a request to the design-system site at runtime.

## Data handling

The host reads the covering index for a fragment and does not write a search record. The fragment stays in the request URL and in the page the reader is looking at. It is not written to D1, KV, or a log line added by this feature. Building the index writes one row per matching entry. That write is the migration, not a per-search cost.

## Authentication and authorization

No credential. A verified owner receives the same public titles as everyone else.

## Security considerations

The JSON and the HTML escape the title as text. The query parameter is bound, not concatenated into SQL. The predicate excludes drafts and replies, so a guess cannot confirm that a draft title exists.

One Worker isolate allows 30 reads of `GET /search` or `GET /search/suggest` for one `CF-Connecting-IP` in 60 seconds. The next read returns 429 `too_many_requests` with `Retry-After: 60` and `Cache-Control: no-store`, and does not read D1. An empty `q` does not count. Isolates do not share this counter. A missing address shares the key `missing`.

## Deployment

None beyond the shipped migration that creates `entries_search_title`. Publishing stays on the usual Worker deploy.

## Alternatives considered

### Full-text index of `body`

An FTS5 trigram index would serve a body search. The stored bodies are about 8 MB, and a trigram index writes one row per trigram. That write exceeds the free daily row-write allowance, so this design does not add it. The requirement is a title fragment, which the covering title index can answer without reading `body`.

### Send every public title in the first HTML

The page would filter titles in the browser and would not query on each keystroke. The first response would carry every public title, which is the list the reader asked not to receive up front.

### Native `datalist`

A `datalist` is a browser control. It does not use the published search box, and its options have to be present before the reader types. The suggestion list stays a list under the search box so an empty result adds no element.

## Open questions

None.
