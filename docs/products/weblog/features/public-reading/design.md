# Public reading design

[日本語](design.ja.md)

## About this document

This design decides how one Worker serves [Public reading](requirements.md) on [weblog.yamanoku.net](../../product.md). An unauthenticated reader receives HTML, the human-readable feeds, empty pages, and Gyazo bytes. The stored body stays plain text.

Write validation, the view path, drafts, and tombstones stay in [Owner writing](../owner-writing/requirements.md). This document does not restate those rules.

### Audience

People and agents implementing or changing this feature.

### Prerequisites

The acceptance criteria in [Public reading](requirements.md). The view path, deliverable entries, edge extraction, and the 410 Tombstone in [Owner writing](../owner-writing/requirements.md).

On the Free plan, D1 allows 50 queries per Worker invocation. A `batch()` call counts as one query against that limit. Statement length and bound parameters still apply to each statement inside the batch. The source is [Limits](https://developers.cloudflare.com/d1/platform/limits/). One statement accepts at most 100 bound parameters. A query result is at most 50 MB. That result cap takes effect on 2026-11-04.

[R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/) defines `get(key)`. It returns the object body, or null when the key is absent. `list()` exists on the same binding. This feature does not call it while serving a reader.

[JSON Feed 1.1](https://www.jsonfeed.org/version/1.1/) is the feed document for `GET /feed.json`. Publishers serve it as `application/feed+json`.

### Outside this document

- Owner create, update, delete, browser authentication, and the CLI token
- The ActivityPub actor, Follow, signatures, sending activities, and Activity Streams for a live entry
- WebFinger, the outbox, followers, and the inbox
- Bulk import from Cosense
- The order of rendering Cosense notation other than links
- The ORM
- The owner's write API and the owner's list of 50 entries

## Implementation approach

The deliverable is the public routes on the same Worker that handles owner writes. The first response for a public HTML page is server-rendered HTML. After that, a move to another public HTML page on this host runs in the browser and does not replace the whole document. The screen is Svelte. The domain does not import Svelte. Feeds and image bytes stay documents and bytes.

The domain reads public rows, resolves public titles, and renders HTML. Adapters read D1 and the R2 bucket. The domain does not import the Cloudflare SDK, D1 types, R2 types, an ORM, or Fedify types. Replacing the host means replacing those adapters. Rendering is the render port. The object port is the image-fetch port. The store port is the entry store for these reads.

Public routes do not read owner credentials to choose HTML. The public-host responses to GET `/`, GET `/{title}`, and GET `/e/{id}` do not vary on the admin cookie. GET `/{title}` and GET `/e/{id}` for a public article, bookmark, or page omit the edit link from the first HTML. The page script adds it only after GET `/login/status` on the write host verifies the owner. The `作成` link on a missing public entry uses the same status check. Draft bodies for the owner stay on the write host; the public host does not return them. The deliverable list is the same for every caller. GET `/entries/{id}` and GET `/edit/{id}` remain owner-writing paths.

The read flow is as follows.

1. The Worker matches a fixed route before a title path.
2. The domain reads only public rows. A store error becomes 503 `store_unavailable` and stops the response.
3. For an entry or a feed item, the domain renders the stored Markdown and the anchors come from that Markdown. Inbound edges used to decide an empty page are the edges stored when the body was written.
4. Title targets are resolved again from public rows. The stored `target_id` is not the public href, because that id can point at a draft.
5. The Worker returns one HTML document, one feed document, one empty page, or the image bytes.

A page that needs title resolution uses two `batch()` calls. The first reads the entry or the 11-row page. The second resolves titles and Gyazo ids, with `IN` lists chunked at 80 bound parameters. [Limits](https://developers.cloudflare.com/d1/platform/limits/) counts one `batch()` as one query toward the 50-query invocation limit. Statement length and the 100-parameter limit still apply inside the batch. An image request uses one SELECT and one R2 `get`. This feature does not issue one query per edge. This design does not claim that HTML rendering fits the free tier's CPU time per invocation. That time is unmeasured. A request that cannot finish inside the free tier fails for that request. The app does not move onto a paid plan.

`vp dev` answers the public HTML pages from the in-memory domain catalog. Those loaders do not query D1. `/` lists the catalog's deliverable entries. `/{title}` resolves a public catalog title. `/e/{id}` returns the catalog entry for that id. An article saved from the edit screen during `vp dev` is written to local D1 and does not appear on those pages.

`vp preview` and the deployed Worker read those pages from D1 through the store adapter. They do not add catalog rows. An empty table stays an empty list. A draft row stays absent. Page files do not import `void/db`. The edit screens read D1 in both modes. The acceptance criteria describe the deployed Worker. The catalog is not a second store.

## Architecture and sequence diagrams

The reader talks only to the Worker. The Worker calls the domain. The domain calls a store port and, for a Gyazo image, an object port. The store port's first adapter is D1, binding `DB`. The Gyazo object port's adapter is R2, binding `GYAZO_BUCKET`, bucket `gyazo-archives`. An entry image is read from the R2 binding `STORAGE` at the key `notes/{id}`. During `vp dev`, the public HTML loaders stop at the catalog and do not call D1. The diagram is the deployed read.

```mermaid
sequenceDiagram
  participant Reader
  participant Worker
  participant Domain
  participant D1
  Reader->>Worker: GET a public document
  Worker->>Domain: Read without credentials
  Domain->>D1: batch of public reads
  alt The store refuses
    Domain-->>Reader: 503 store_unavailable
  else A public entry or a page
    Domain->>D1: batch for titles and Gyazo ids
    Domain-->>Reader: 200 HTML, Atom, or JSON Feed
  else No public entry, with a public inbound edge
    Domain-->>Reader: 200 empty page
  else Missing or deleted
    Domain-->>Reader: 404 or 410
  end
```

```mermaid
sequenceDiagram
  participant Reader
  participant Worker
  participant Domain
  participant D1
  participant R2
  Reader->>Worker: GET /gyazo/{imageId}.{extension}
  Worker->>Domain: Read one object
  Domain->>D1: SELECT object_key
  alt No index row and no shipped icon key
    Domain-->>Reader: 404
  else A key
    Domain->>R2: get(object_key)
    alt get returns null
      Domain-->>Reader: 404
    else Bytes
      Domain-->>Reader: 200 bytes
    end
  end
```

A further diagram is omitted. Feed pages use the first sequence with a different SELECT. They do not add another runtime component.

## Data model and ER diagrams

This feature reads the entry tables owner writing already stores. It does not change their columns, and it does not insert entries or edges. The columns a public read uses are:

- `entries`: id, kind, title, body, visibility, bookmark_url, published_at, updated_at, view_path
- `edges`: source_id, written_title
- `past_titles`: entry_id, title, recorded_at
- `path_redirects`: path_key, entry_id
- `tombstones`: entry_id, deleted_at

`tombstones` is the signal that a deleted id was delivered. The row has no body. This feature does not read `delivery_records` or `owner_token`. It reads `cosense_page_id` only to leave a Cosense import out of the same-day list.

Public hrefs are built from a fresh public lookup. `edges.target_id` stays in the table for the owner's write. It is not selected for public HTML.

Timestamps stay the UTC ISO 8601 strings owner writing stores. This feature compares those strings as text and copies the stored string into the next-page URL. It does not redefine the write format. Text order matches time order when every stored value uses one fixed-width UTC form.

This feature adds `gyazo_objects`. A public request does not write it. The entry write batch does not include it.

- `image_id` is the first path segment of a Gyazo URL.
- `extension` is lowercase and has no dot.
- `object_key` includes the export directory name.
- The primary key is `image_id` plus `extension`. One image id can have several extensions.

```mermaid
erDiagram
  gyazo_objects {
    TEXT image_id PK
    TEXT extension PK
    TEXT object_key
  }
```

There is no foreign key from `gyazo_objects` to `entries`. The image id is parsed from body text. An entry diagram would invent a relationship the tables do not have.

The feed query uses one read index:

- `entries_feed` on `(kind, updated_at, id)` where `visibility = 'public'` and `published_at` is not null

The table also has `entries_titles` on `(updated_at, id)` where `visibility = 'public'` and `title <> ''`. This feature does not read that index.

`view_path` is already unique. `edges.written_title` and `past_titles.title` are already indexed. This feature does not replace those indexes.

## APIs and interfaces

The host in every absolute URL this feature emits is `https://weblog.yamanoku.net`. The request Host header does not change it.

### Route order

The Worker matches these paths before a title. The comparison keys `feed.xml` and `feed.json` take no view path, together with the keys owner writing already reserves, so a title does not occupy a feed URL.

- `GET /`
- `GET /feed.xml`
- `GET /feed.json`
- `GET /feed/articles.xml`
- `GET /feed/bookmarks.xml`
- `GET /gyazo/{imageId}.{extension}`
- `GET /note-images/{id}`
- `GET /e/{id}`
- The owner prefixes `edit`, `entries`, `tokens`, `users`, and `.well-known`

`GET /gyazo` with no image id is not the image route. It does not list the bucket. A title whose key is `gyazo` has no view path, so the request continues as a title path.

`GET /note-images/{id}` returns one stored image. The id is the image id. The entry must be a public article, diary, bookmark, or page. A missing image, an entry that is not public, and a draft are 404 and return no bytes. The content type is the stored type: `image/jpeg`, `image/png`, `image/gif`, or `image/webp`. The host does not list the bucket. The bytes are read from the R2 binding `STORAGE` at the key `notes/{id}`. They are not read from `gyazo-archives`. On a public article or a public page, the HTML renders the body as Markdown, including a Markdown image, and does not list stored images under the body. On a public bookmark, the HTML renders the body as Markdown, including a Markdown image, and lists every stored image under the body. The alt text of a listed bookmark image is the stored text, and it may be empty. The stored body is not changed. An entry with no image has no such image.

A title URL is one path segment. The segment is percent-decoded to the comparison key. The comparison key is the one owner writing defines: the normalized title with each space replaced by `_`.

### Home and feed queries

`GET /` and the feeds do not share a query. The home page uses `month`. A feed uses `before` and `before_id`.

#### Home month

When `month` is absent or empty, the month is the month that contains today in `Asia/Tokyo`. The value is `YYYY-MM`. The year is four digits and the month is 01 through 12, with the leading zero required. Anything else is 400 `invalid_month`. The body is `text/plain; charset=utf-8` and `Cache-Control` is `no-store`. A 400 is not a calendar. `page` is ignored whatever its value is. An invalid `month` is 400 even when `page` is also present. A request whose `month` is the current Tokyo month is 200 and does not redirect. The dates match `GET /`.

The document title has the shape `2026年11月 - weblog.yamanoku.net`. The year and month are the month of that response. The `h1` stays `weblog.yamanoku.net`. Under it, one `nav` whose accessible name is `月` contains the previous-month link, the month heading (`2026年11月` shape), and the next-month link, in that DOM order. The heading is centered between the links, and each link stays at its respective outer side. The texts are `前の月` and `次の月`. When the target month is the current Tokyo month, the href is `/`. Otherwise it is `/?month=YYYY-MM`.

The dates are a table. The week starts on Sunday. The headers are `日`, `月`, `火`, `水`, `木`, `金`, and `土`. A cell outside the month is empty and is not a link. The visible numeral of a day is the day of the month without a leading zero. An anniversary cell also shows its emoji under that number. A day that is not a link is a `time` whose `datetime` is `YYYY-MM-DD`. A linked day is an `a` to that diary's view path. A link with no anniversary name has an accessible name of the shape `2026年11月26日`. Today's cell has `aria-current="date"`. That cell's `td` uses `border: 4px solid var(--color-neutral-solid-gray-700)`.

An anniversary is a list kept in the source that is deployed. A request does not read a store for it. Each item has a month, a day, a name, and an emoji. A year is optional. A start year is also optional, and the source field is `since`. An item with neither a year nor a start year matches on the month and the day. An item with a start year matches only when the displayed year is that year or later. An item with a year matches only when the displayed year is that year. An item with both a year and a start year is dropped. The name and the emoji are trimmed. An item that is empty in either field after trimming is dropped. The deployed birthday is October 30, its `since` is 1989, and it has no year. The cell shows the emoji alone, without the name, the year, or a count of years. The emoji that remain for one day are placed in list order with no character between them. A matching `td` has class `anniversary`. The emoji sit under the day number in an element with class `anniversary-mark`. That element is `aria-hidden="true"`, so the emoji is not spoken and the accessible name stays the names. Forced colors leave the emoji characters. The accessible name has the shape `2026年10月30日、誕生日`: the date, an ideographic comma, then the names. Further names continue with the same comma. A link carries that string as `aria-label`. A day that is not a link sets the same `aria-label` on the `time` only when it has a name. Today's thick border remains on an anniversary cell. The link rule is unchanged.

The rows read are `visibility = 'public'`, `kind = 'diary'`, `view_path` not NULL, and `title` from the first day of the month through the instant before the first day of the next month. A title that remains is a `YYYY-MM-DD` of length 10 and a real day of that month. The title bounds use the index `entries_visibility_title`.

GET `/` does not include an entry create form. A `month` query does not add one. After the calendar, the page links to `/feed` with the text `フィードに切り替える`.

#### Same-day entries on a dated diary

The same-day list is added to the HTML of a diary whose title is a real `YYYY-MM-DD`. It sits inside `article.entry-article`, after `.entry-body`. The owner's edit link is in the heading, before the body. The heading is an `h2` whose text is `当日書いたコンテンツ`. Each link is one `li` in a `ul`. When no entry qualifies, both the `h2` and the `ul` are absent.

The range is from 00:00 in Tokyo on that date, inclusive, until 00:00 in Tokyo on the next date, exclusive. A stored `created_at` has the shape from `Date.toISOString()`. The bounds use that same shape, compared with `created_at >= ? AND created_at < ?`. That range uses the index `entries_created_at`. A row whose shape is not `YYYY-MM-DDTHH:mm:ss.sssZ` stays out of this list. The conditions are `visibility = 'public'`, kind `article` or `bookmark`, and `cosense_page_id` NULL. Order is `created_at` ascending, then `id` ascending. The href is `view_path` when set, and otherwise `/e/{id}`. The text is the non-empty title, or the canonical URL when the title is empty. The body is not rendered.

Public HTML keeps the same read source. `vp dev` reads only the in-memory catalog. `vp preview` and the deployed Worker read only D1.

#### Feeds

`GET /feed` returns a new unauthenticated HTML list alongside the existing Atom and JSON Feed representations. A shared breadcrumb appears above the page and lets the reader navigate to `/` through `トップ`. Each row is rendered as a card whose main area is one link to the entry. The link contains the title and a body excerpt of at most 100 characters. Bookmark cards show their saved external URL as text inside that link, avoiding a nested link. The card border changes to `--color-key-1000` on hover, matching the active key color used by the site's link treatment. The navigation after the list places previous and next links together.

The HTML page validates one cursor pair, `before` / `before_id` or `after` / `after_id`, reads up to 11 rows through the existing public read source, and renders 10. Development reads the catalog; preview and deployment read D1. `before` moves toward older rows using the compound descending cursor over `updated_at` and `id`. `after` finds newer rows in the same order and returns the immediately preceding ten in descending display order. The next-page URL uses the last displayed row as `before`; the previous-page URL uses the first displayed row as `after`. The first page omits the previous link and the last page omits the next link. An invalid cursor returns 400 `invalid_cursor`, not HTML.

The unfiltered first page has no query. A kind selection sets `kind` to one of `diary`, `article`, or `bookmark` and does not set a cursor. A next page of that selection adds `before` / `before_id` and keeps `kind`. A previous page adds `after` / `after_id` and keeps `kind`. After pagination, the page links to `/` with the text `カレンダービューに切り替える`, even when the list is empty.

The HTML feed reads `kind` before it reads rows. Absence means the existing deliverable list. One allowed value adds `kind = ?` to that list. A page stays out of that list. A value that is not exactly one of those four names, including `page`, does not read the store. The response is still 200 HTML, with no cards and no pagination links. An empty value, a different spelling, and more than one `kind` value are that case. An invalid cursor is still 400 and is not this empty page, whether or not `kind` is present.

The kind controls are a `nav` whose accessible name is `種類`. They sit after the heading and before the cards, so an empty list still shows them. Each control is a link in the tab order. The texts and targets are `すべて` to `/feed`, `日報` to `/feed?kind=diary`, `記事` to `/feed?kind=article`, and `ブックマーク` to `/feed?kind=bookmark`. None of those targets includes a cursor. There is no control for page. The link that matches the current list has `aria-current="page"`. Its weight is 700, so the current control is not identified by color alone. When `kind` is rejected, no link has `aria-current`. The controls are not a menu and do not use script. They are absent from the 400 cursor response because that response is not HTML. Atom and JSON Feed do not read `kind`.

The response reads 11 rows. It returns the first 10. When an 11th row exists, the next URL is absolute and uses the 10th row's stored sort value as `before` and that row's id as `before_id`. The last page omits the next URL. The predicate for a descending sort is `sort_column < ? OR (sort_column = ? AND id < ?)`. The pages partition that order. A cursor whose row was later deleted still continues from that position.

For a feed, `before` is the stored `updated_at`. Values are percent-encoded. This cursor is not the owner's list cursor. The owner list remains 50 rows and includes drafts.

Each cursor pair is required together, and the `before` and `after` pairs cannot be used together. Each id is a lowercase UUID. Its time value is non-empty, at most 40 characters, and contains no whitespace. Any other combination is 400 `invalid_cursor`. The body is `text/plain; charset=utf-8` and `Cache-Control: no-store`. A 400 is not an empty list.

### Shared HTML

One function renders public HTML. An article, a bookmark, and a page render the stored body as Markdown: headings, paragraphs, nested unordered and ordered lists, quotations, emphasis, strikethrough, inline code, fenced code, links, images, and a table with a caption. A line of three or more `-` characters, after removing leading and trailing spaces and tabs, is an `hr` and is not a child of a `p`. The same line after a `>` is an `hr` inside that `blockquote`. A pipe-table separator stays part of the table. Fenced code and inline code keep the characters. A fenced code block that is a list item, and a list item whose text is `code:` plus an optional info token and whose children are list items, both render as `li` containing `pre` containing `code`. The info string is not an attribute. The code text is escaped. Raw HTML in that text is escaped, and the stored string is never inserted as HTML. Links in a page are the Markdown links the import stored. Rendering does not walk Cosense brackets again, except a bracket that is only a Gyazo URL and one other `http` or `https` URL, and a bracket that is `/project` or `/project/page title`. That project bracket is the scrapbox.io link from the import rule. A `[Title.icon]` bracket is the page icon below. Formulas and lines that start with `$` or `%` stay the strings left in the body.

An ordered list uses the marker in the requirements: one to nine digits, a period, and a space. The same function parses it beside the unordered marker. Two leading spaces are one level, and an odd indent is not a list. The list ends when the next same-level item has the other marker, or when a blank line appears. The tag is `ol`. `start` is set only when the integer value of the first marker is not 1. Later markers are not copied onto `li`. `1)` is not a marker, so that line stays a paragraph. A `code:` item still takes the following deeper list items as code lines, and either marker is stripped from those lines. A diary uses this function too, because the page renders every body with it. The entry-body rules that set margin, padding, and `list-style-type: revert` on `ul` also apply to `ol`, including a nested `ul` or `ol`. Japanese hanging punctuation includes `ol` with `ul`.

The href of a link in the body is the URL written in that Markdown. A label may contain brackets. The destination is the URL after the `]` that closes the opening `[`. The URL ends at the `)` where the count of the half-width parentheses the URL opened returns to zero, so a URL with a balanced pair, as on Wikipedia, is read as one URL. Without such a `)`, and when a tab sits inside the URL, neither the link nor the image is generated. A half-width space is allowed inside the URL and does not end it. Only when writing the `href` and the `src` do the half-width parentheses in the URL become `%28` and `%29`, and each half-width space become `%20`. The label and the alt keep their characters, and the stored body is never rewritten. Rewriting a space to `_` was not chosen, because it changes the written URL; a `%20` path is decoded by this host's title route and opens the same entry (`/Vue%20Fes%20Japan%202026` matches the title `Vue Fes Japan 2026`). A paragraph joins its lines with one space before inline rendering, so a URL wrapped across lines inside one paragraph is that same single URL. A tab does not enter a URL. The same counting and encoding serve `[label](URL)`, `![alt](URL)`, and a linked `[![alt](URL)](URL)`. A nested `[text](URL)` inside the label is that text, not a second anchor. A generated href is only `http`, `https`, or a path on this host. Any other scheme is escaped text. The public page stylesheet selects `a` elements whose href starts with `http://` or `https://`, ignoring case, except an href on the origin `https://weblog.yamanoku.app`. The excluded forms are that origin alone, and that origin followed by `/`, `?`, or `#`. The comparison ignores case. A host that only begins with `weblog.yamanoku.app` is still selected. An `http://` URL on that name is still selected. An excluded anchor keeps a solid underline and has no yellow background from these rules, including on focus and while pressed. A link component on that origin still uses that component's own focus background. The selected anchors get a dotted underline and a thickness of `2/16 rem`. The background is `--color-primitive-yellow-100`. While a selected anchor is focused, the background stays the component's `--color-primitive-yellow-300`. While it is pressed, the text is orange, so the background is that same yellow mixed lighter with white. That keeps the orange text at the 4.5:1 contrast it has on white. In forced-colors mode the browser replaces this background, and the dotted line remains. Rendering adds no class. The feed fragment stays the same HTML, so a feed reader does not show the dotted line. When a selected anchor contains an `img`, a `video`, or an `audio` element, the stylesheet removes the underline, because a dotted underline would cross the picture or the player, and draws a `2/16 rem` dotted outline on that media. A thicker solid line was not used, because the existing link component already thickens the solid underline on hover. A YouTube or Spotify media link is not that anchor. The renderer builds an iframe `src` from the video id, the playlist id, or the Spotify type and id. It does not copy the written URL into the frame. A YouTube `src` is `https://www.youtube-nocookie.com/embed/{id}` or `.../embed/videoseries?list={id}`. A Spotify `src` is `https://open.spotify.com/embed/{type}/{id}`. A Speaker Deck deck is also not that anchor when its player address is known. The public URL `https://speakerdeck.com/{user}/{slug}` does not contain the player id. Before rendering, the page asks `https://speakerdeck.com/oembed.json` for each distinct deck URL in the body and in the bookmark URL, at most 20. The lookup follows redirects. It reads only an iframe src of `https://speakerdeck.com/player/` plus 32 hexadecimal characters. It does not insert the returned HTML. A `slide` query that is a positive integer of at most four digits is added to that src. A URL that is already that player address is embedded without asking. A profile URL, a failed answer, and a missing player stay anchors, and the page stays 200. A successful player address is reused for about 30 days. The home calendar does not ask. The same-day links do not ask either. The iframe title is the link text when that text is not a URL, and otherwise `Speaker Deck`. A bare `http` or `https` URL of an X or Twitter post is also not that anchor when the Tokyo calendar date of the entry's `created_at` is `2026-11-27` or later, or when the entry title is a calendar date written `YYYY-MM-DD` on or after `2026-12-01`. The renderer writes an `iframe` with class `twitter-embed`. Its `src` is X's embed page, `https://platform.twitter.com/embed/Tweet.html?id={id}&dnt=true&lang=ja&theme=light`, built from the post id alone. It is not `srcdoc`, and it has no `sandbox`. The parent document does not load `https://platform.x.com/widgets.js`, so X's script runs only in X's origin and cannot send a same-origin request to `/edit`. A `srcdoc` frame without `allow-same-origin` was not used. X's embed page inherits that sandbox, its origin becomes `null`, and `https://cdn.syndication.twimg.com` answers only `https://platform.twitter.com`, so the post never appears. A paragraph that is only this embed is that iframe, not a `p`. The frame starts 512 CSS pixels tall and is at most 550 wide. X's page posts `{"twttr.embed": {"method": "twttr.private.resize", "params": [{"height": n}]}}` to the parent. The parent accepts the message only when `event.origin` is `https://platform.twitter.com` and `event.source` is that iframe's `contentWindow`, and it sets the height to a finite number above 0 and at most 4000. This message is X's own protocol and is not documented. When it does not arrive, the frame keeps its starting height and scrolls. An in-app navigation inserts a new frame, and that frame loads X's page again. The written URL is not copied into the `src`. A Markdown link to the post stays an anchor. The iframe title is `X`. A profile URL, an intent URL, and any other path stay an anchor or text, as the requirements say. An entry created before that Tokyo date, and an entry with no `created_at`, keep the existing anchor or text, unless the title is a calendar date on or after `2026-12-01`. The home card excerpt does not pass `created_at` or the title, so it stays text. A YouTube, Spotify, or Speaker Deck frame for the bookmark URL uses `loading="eager"`. A frame in the body uses `loading="lazy"`. Inbound edges shown on an empty page are the stored edges. Rendering does not extract them from the body again.

The list below resolves the title of a stored edge when an empty page lists its sources. It does not rewrite a Markdown href already stored in an entry body.

Public resolution of a page-edge title:

- Exactly one public entry has that current title. That entry is the target.
- Otherwise, exactly one public past title has the latest `recorded_at` for that string. That entry is the target. The latest `recorded_at` is compared as text. A tie means there is no single target.
- Otherwise there is no single target.

The href is then:

- One public target with a view path: that absolute view path.
- One public target with no view path: the canonical URL.
- No public target: the title path, so an empty page can open.
- No single target: the title path. The renderer does not choose one canonical URL.

The title lookups are `WHERE title IN (...)`, in chunks of 80 bound parameters, inside the second batch. The Worker does not query once per edge.

A `i.gyazo.com` or `gyazo.com` URL is parsed before the anchor is chosen. The host is compared case-insensitively. The image id is the first path segment. An extension is a trailing `.` plus `[A-Za-z0-9]+`, compared case-insensitively and stored lowercase without the dot. Query and fragment are ignored for the match. A `scrapbox.io/files` URL uses the same choice when `scrapbox_objects` can select one extension. The public URL is `https://weblog.yamanoku.net/files/{fileId}.{extension}`. When the index cannot select one extension, the HTML keeps the original URL string.

When the written URL's extension is in the index, the HTML uses `https://weblog.yamanoku.net/gyazo/{imageId}.{extension}`. When the written URL has no extension and the index has one key, the HTML uses that key's extension. When the written URL has no extension and the index has more than one key, the HTML keeps the original URL. When the index has no key, the HTML keeps the original URL. A kept URL is an external link. The renderer does not pick an object and does not emit the host URL.

Media for a rewritten URL:

- `png`, `jpg`, `jpeg`, `gif`, `webp`: an `img`. The alt text is the original URL.
- `mp4` and `mov`: a `video` with `controls`. `GET /files/{fileId}.mov` uses `video/quicktime` and ignores a stored label, so the frame can load the bytes.
- `aac`, `aif`, `aiff`, `flac`, `m4a`, `mp3`, `oga`, `ogg`, `opus`, `wav`, and `wave`: an `audio` element with `controls`, `preload="none"`, and `loading="lazy"`. It does not autoplay. These extensions name audio. `webm`, `mp4`, and `mov` do not, because the extension can be video. `wma` is not in the set, because current browsers do not play it in this element. A copied Scrapbox file uses this element. A Gyazo URL does not. `GET /files/{fileId}.{extension}` uses `audio/aac`, `audio/aiff`, `audio/flac`, `audio/mp4`, `audio/mpeg`, `audio/ogg`, `audio/opus`, and `audio/wav` for those extensions, and ignores a stored HTML or SVG label. `GET /gyazo/` keeps `application/octet-stream` for them.
- Any other extension: an anchor to the host URL.

The `audio` element is as wide as the text column, and at most the column width, so the browser controls stay inside it. It does not use the 480px image cap, because that cap would clip the controls.

A bracket whose text is only a Gyazo URL and one other `http` or `https` URL uses that same choice. An `img` or a `video` is wrapped in a link to the other URL. The alt text is the original Gyazo URL. When the choice is not an image or a video, the bracket becomes two links in the written order. A Scrapbox file bracket uses the same wrap for an `audio` element. The Gyazo link is the host URL when one non-image extension is selected, and the original URL otherwise. The stored body remains the bracket.

The ids are loaded with `WHERE image_id IN (...)`, chunked at 80, in the same batch as title resolution.

A bracket whose whole text is a title plus the suffix `.icon`, and which is not followed by `(`, is a page icon. The title is that text without the suffix. Inline code and fenced code keep the bracket. The home calendar and the same-day links do not resolve icons. The lookup is `WHERE title IN (...)` and `visibility = 'public'`, in chunks of 80. When more than one public row has that title, the bracket stays text. When the count is zero, the title is taken from the icon list shipped with the Worker. That entry names the image id, one still-image extension, and the object key in `gyazo-archives`. When one public row exists, that list is not used for the title. The query does not read a draft. A public request does not write D1 for this icon. The icon is the first image in the target entry's stored body. The stored body has no pinned-image flag, so the first image is the icon. A Markdown image is that first image and stops the search. When its URL is a Gyazo URL, the icon is that Gyazo image. When its URL is a displayable image file, the icon is that file and the `img` source is that URL. The host does not read the Gyazo index for that file and does not copy it. A displayable image file is an `http` or `https` URL, or a path that starts with `/` and does not start with `//`, whose path ends with `png`, `jpg`, `jpeg`, `gif`, `webp`, or `svg`, or whose path is `/note-images/` plus one id. An `mp4` is not a displayable image file. A bracket that is only one `http` or `https` URL, and a bare `http` or `https` URL, use the same choice when that URL is a Gyazo URL or a displayable image file. When the first Markdown image is neither a Gyazo URL nor a displayable image file, the bracket stays text. Otherwise the first Gyazo URL outside inline code and fenced code is the icon. The still-image extensions for a Gyazo URL are `png`, `jpg`, `jpeg`, `gif`, and `webp`. When the URL names one of those extensions and the index has it, the HTML uses it. When the URL has no extension and the index has one still-image extension, the HTML uses that extension. An `mp4` row is outside that choice. When no still-image extension can be chosen, the bracket stays text. When the icon is a Gyazo image, the `img` source is `https://weblog.yamanoku.net/gyazo/{imageId}.{extension}`. The alt text is the title. The `img` has `class="page-icon"`, `width="20"`, `height="20"`, and `loading="lazy"`. When the icon comes from a public entry, the anchor href is `/` plus the percent-encoded view path when the entry has one, and otherwise `/e/{id}`. When the icon comes from the shipped list, the anchor href is `/` plus the percent-encoded title, with each space written as `_`. That anchor is not an edge. The stored body stays the bracket. The stylesheet sizes `img.page-icon` to `1.25em` by `1.25em` and removes the underline from an anchor that contains it. The external-link mark stays on `http` and `https` anchors. This href is a path on this host.

On the view path and on the canonical HTML page, a bookmark's external URL that is not a media embed is rendered beside the `h1`, inside `.entry-heading`. A YouTube or Spotify media URL, a Speaker Deck URL whose player is known, or an X post URL when the bookmark's Tokyo creation date is `2026-11-27` or later, or when the bookmark title is a calendar date on or after `2026-12-01`, is the same embed the body uses for that URL. That iframe is a child of `article.entry-article`, after `.entry-heading`, and it is not inside `.entry-heading`. Any other `http` or `https` value is an external anchor whose text is the URL, inside `.entry-heading`. Any other non-empty value is escaped text, because owner writing does not validate the scheme. The stored body is not rewritten. An article and a page do not render that anchor. A same-day bookmark links to this host's view path or canonical URL.

Document responses use `text/html; charset=utf-8` and `Cache-Control: no-cache`. The Content-Security-Policy value of a public entry's document is:

```text
default-src 'none'; script-src 'self' https://webmention.io; style-src 'self' https://webmention.io; connect-src 'self' https://webmention.io https://weblog.yamanoku.app; img-src 'self' https:; media-src 'self'; frame-src https://www.youtube-nocookie.com https://open.spotify.com https://speakerdeck.com https://platform.twitter.com; base-uri 'none'; form-action 'self'
```

The `'self'` in `script-src`, `style-src`, and `connect-src` is this host's own assets and routes. The `https://webmention.io` in those directives, and the `https:` in `img-src`, were added so that Receiving WebMention can read parts and avatars from outside. Its design holds that decision. The `https://weblog.yamanoku.app` in `connect-src` permits the login-status check that reveals owner-only edit and create links. The image routes' `default-src 'none'` does not use this value.

A public entry document uses `form-action 'self'`. A form on that document may submit only to this host, which is what lets the title search form open the list, including when an agent submits it. Other origins stay refused. That grant is [Agent title search](../agent-search/requirements.md).

The document language is `ja`. The visible next-page anchor text is `次へ`. Public article titles are segmented with BudouX and receive `<wbr>` opportunities between segments. The article stylesheet applies Japanese line breaking, punctuation hanging, title and heading shaping, paragraph wrapping, and code-specific spacing controls; annotation paragraphs and list items use hanging indentation. The root document underlines offset by `0.3em`, and compact button labels use trimmed text boxes with compensating block padding. Japanese emphasis is upright medium weight. Font-face and fallback metrics are configured in the application styling. The responsive acceptance remains the requirements' Japanese typography rule. These responses do not vary on a cookie. The public host omits edit and create links from its first HTML and adds them in the browser only after the write host verifies the owner. Owner responses on the write host that contain drafts follow the owner-response cache rules.

An article's view path, canonical URL, and the owner's draft canonical URL add share tags after the document title. The domain function takes the entry and the share image id, or no id. The host in each absolute URL is `https://weblog.yamanoku.net`. The tags are `twitter:card`, then `og:title`, `og:type`, `og:url`, `og:image`, `og:description` when that text is not empty, `twitter:title`, `twitter:description` when that text is not empty, and `twitter:image`. `twitter:card` is `summary_large_image` when a `note_images` row for that article has `og_image` 1, and `summary` otherwise. `og:image` and `twitter:image` are `https://weblog.yamanoku.net/note-images/{id}` for that row, or `https://weblog.yamanoku.net/default-og-image.png` when no row is marked. The default file is `public/default-og-image.png`, served as a static file. The comparison key `default-og-image.png` is reserved with the other view-path keys, so a title does not take that URL. `og:title` and `twitter:title` are the document title. `og:type` is `article`. `og:url` is `https://weblog.yamanoku.net/e/{id}`. `og:description` is the visible text of the stored body, at most 200 Unicode scalar values, with no ellipsis. The domain function uses the same Markdown extraction as the home card excerpt and does not add the ellipsis. `twitter:description` uses that same content. An empty result omits both description tags. Other kinds, feeds, and a missing title omit the tags. During `vp dev`, a catalog article has no share image, so the tags use the default image.

A successful HTML response for GET `/` adds its own share tags after the document title. The domain function takes the document title and the path, `/` or `/?month=YYYY-MM`. The tags are `twitter:card`, then `og:title`, `og:type`, `og:url`, `og:image`, `twitter:title`, and `twitter:image`. `twitter:card` is `summary_large_image`. `og:type` is `website`. `og:url` is `https://weblog.yamanoku.net` plus that path. `og:image` and `twitter:image` are `https://weblog.yamanoku.net/og-image-weblog.png`. The file is `public/og-image-weblog.png`, served as a static file. The comparison key `og-image-weblog.png` is reserved with the other view-path keys, so a title does not take that URL. The title loader matches one path segment before static assets. For `default-og-image.png`, `og-image-weblog.png`, and `manifest.webmanifest` it returns the asset binding's response. Other reserved keys stay `Not a title`. The head omits both description tags. A 400 `invalid_month` response does not use this page.

The shared entry components emit `<meta name="robots" content="noindex, follow">` in the head only when the loaded entry kind is `bookmark`. This covers both the title view path and `/e/{id}` canonical page; other entry kinds, missing-title pages, and non-entry responses omit it.

Entry HTML has a canonical link, plus alternate links to `/feed.xml` and `/feed.json`. An empty page for a missing title has the shared breadcrumb from `トップ` to the requested title, marked as the current page; the terminal link path is built by URL-encoding the requested title. The `h1` is the current title. On a bookmark, an external URL that is not a media embed sits beside that heading. A YouTube, Spotify, known Speaker Deck, or eligible X post URL is the embed inside the article, after the heading. An empty title omits the `h1`, and the document title is the canonical URL. A title page with no entry uses `weblog.yamanoku.net` as the document title. Feed pages use the same head links.


### Related pages

The view path, the canonical URL, and the owner's canonical URL of a draft render the related-pages list from [Public reading](requirements.md) after the body. A path `/e/` plus one UUID resolves to that public entry, and the label is not a title. A dated diary renders it after the same-day list. The heading is an `h2` whose text is `関連ページ`. The entries are one `ul`. Each item is one `a`. The public host does not give that link a Digital Agency class. The list is absent when it would be empty. `GET /` and the feeds do not render it.

When the count is 11 or more, the first document contains only the first 10 `li` elements. Items from the 11th onward are not elements until the reader activates the button, so their list padding cannot leave a blank run. The button follows the `ul`. It is `type="button"`. Its class is `related-pages__more`. The public host does not add a Digital Agency class or `data-size`. Its text is `残りN件を表示`. `aria-expanded` is `false` before the reveal and `true` after it. `aria-controls` points at the `ul` id `related-pages-list`. After the reveal the button is not `disabled`; it is `aria-disabled="true"`, so focus is not lost. A click adds every remaining `li` in the existing order. It does not insert a hidden element and then reveal it. The page does not use `hidden="until-found"` and does not listen for `beforematch`. Find-in-page cannot match a link that is not an element. When the page script does not run, the button remains and the items from the 11th onward stay absent.

The host derives the titles from the stored Markdown with the page-link rules in that requirement. It does not write `edges` on this read, and it does not rewrite the stored body. Outbound titles use `WHERE title IN (...)`, chunked at 80 bound parameters. When no public row has that current title, the host reads `past_titles` for that string and keeps the public entry with the latest `recorded_at`. A tie drops the title. Inbound candidates are public rows other than the subject whose body contains `](/{path})`, `](/{path}#`, or `[{title}](/`. `{path}` is the title with spaces written as `_`, and also that path percent-encoded. The statement uses `instr`, in chunks of 20 needles. A candidate stays only when extraction resolves to the subject, so a fenced or external match drops out. This read does not add a query per edge. The inbound statement has no `LIMIT`.

### Feeds

A feed row is `visibility = 'public'`, `published_at` is not null, and `kind` is `article`, `diary`, or `bookmark`. Order is `updated_at` descending, then `id` descending. Text comparison of the lowercase UUID is the tie-break. A public page is excluded. A kind feed adds `kind = ?`. There is no per-kind JSON Feed.

`GET /` is the month table above. It does not show entry cards. Feeds are not divided by date.

The diary entry page adds `entry--diary` on the element that already has `entry-article`. The article entry page adds `entry--article` the same way. The create forms and the edit form for those kinds add the same class beside `form-stack`. Bookmark and page roots do not get those two classes. The shared layout stays on `entry-card`, `entry-article`, and `form-stack`. These kind classes do not change the rendered text. A diary `.entry-body` sets `rule` to `1px solid var(--color-neutral-solid-gray-200)` and `gap` to `5.5rem` when the browser supports the `rule` property. When it does not, that diary body sets `gap` to `1.5rem`. An article, a bookmark, and a page do not receive those declarations.

`GET /feed.xml` and the two kind feeds are Atom. The media type is `application/atom+xml; charset=utf-8`. The feed `id` is the absolute URL of that feed without a query. The feed title is `weblog.yamanoku.net` for `/feed.xml`, and `記事` or `ブックマーク` for the kind feeds. `link rel="self"` is the absolute URL of this page, including the query when one is present. `link rel="alternate"` points at `GET /`. `link rel="next"` is present only when a next page exists. Each entry `id` is the canonical URL. For a bookmark whose external URL starts with `http://` or `https://`, the entry `link rel="alternate"` is that URL. For every other entry, it is the view path or the canonical URL. `published` is the stored `published_at`. `updated` is the stored `updated_at`. The feed order is `updated_at` descending, then `id` descending. The entry `title` is the stored title. When the title is empty, the Atom title is the canonical URL. `content type="html"` is the same body fragment as the entry page. For a bookmark, that content also includes the external URL. The entry page shows a non-media URL beside the title, and shows a YouTube, Spotify, or known Speaker Deck URL as the embed inside the article. An empty feed is 200 and has no entry elements. Its feed `updated` is `1970-01-01T00:00:00Z`.

`GET /feed.json` is JSON Feed 1.1. `version` is `https://jsonfeed.org/version/1.1`. `title` is `weblog.yamanoku.net`. `home_page_url` is `https://weblog.yamanoku.net/`. `feed_url` is the absolute URL of this page. `items` is required and may be empty. `items[].id` is the canonical URL. For a bookmark whose external URL starts with `http://` or `https://`, `items[].url` is that URL. For every other item, `items[].url` is the view path or the canonical URL. `items[].content_html` is the same fragment as Atom content. `items[].date_published` is the stored `published_at`. `items[].date_modified` is the stored `updated_at`. `items[].title` is omitted when the stored title is empty. A bookmark whose external URL is `http` or `https` sets `items[].external_url` to that URL. `next_url` is present only when a next page exists, and it differs from `feed_url`. An empty feed is 200 with `"items": []`.

### Path `/pages`

There is no title index and no `src/pages/pages.svelte`. The comparison key `pages` is not reserved. `GET /pages` follows the title path below. The response does not list articles.

### Title path

After the fixed routes, the Worker decides `GET /{comparison key}` in this order.

1. A public `view_path` match is 200 HTML for that entry.
2. A `path_redirects` row whose entry is public is 301. The absolute `Location` is the current view path when one exists, and otherwise the canonical URL. `Cache-Control` is `no-cache`. A destination that is draft or missing is ignored. The response does not redirect.
3. When no public `view_path` matched, and at least one public entry has this comparison key, the response is 404. Those entries remain at their canonical URLs. This is the collision and reserved-key case. The response does not choose one entry.
4. When no public entry has the key, the response is 200 regardless of whether a public edge has a `written_title` whose comparison key equals it. The page shows the decoded comparison key as the `h1`. When public sources exist, it lists each source once, ordered by `updated_at` descending and then `id` descending. The anchor text is the source's current title. The href is that source's view path, or its canonical URL when it has no view path. With no public sources, the page has no source list. The page has no next-page URL. The query has no `LIMIT`. A result over the 50 MB cap fails, and the response is 503.

A draft with the same title does not change this order. Reading does not insert an entry. The empty-page query matches `replace(written_title, ' ', '_')` to the comparison key, which is valid because stored edge titles are already normalized.

The 404 and 410 HTML documents contain the sentence `見つかりません` or `削除しました` and no entry body. They do not contain the word draft. `Cache-Control` is `no-cache`.

### Canonical URL

`GET /e/{id}` reads the public row and returns the same entry HTML as the view path.

When no public row exists and `tombstones` has the id, the response is 410. When `Accept` contains `application/activity+json` or `application/ld+json`, and it contains neither `text/html` nor `*/*`, the body is an Activity Streams Tombstone. Its `id` is the canonical URL, its `type` is `Tombstone`, and `deleted` is the stored `deleted_at`. The content type is `application/activity+json; charset=utf-8`. The deleted body is absent. Any other Accept is 410 HTML and also omits the deleted body.

When no public row exists and no tombstone exists, the response is 404. A draft id takes this branch.

When the row is public and `Accept` contains `application/activity+json` or `application/ld+json`, and it contains neither `text/html` nor `*/*`, the response is the Activity Streams object for that entry. The content type is `application/activity+json; charset=utf-8`. `Cache-Control` is `no-cache`. The object rules belong to ActivityPub. A browser Accept that includes `text/html` receives HTML. An Accept that includes `*/*` also receives HTML.

### Image bytes

`GET /gyazo/{imageId}.{extension}` selects `object_key` where `image_id` and the lowercased extension match. When no index row matches, and the shipped page-icon list names that image id and extension, the route uses that list's object key. The adapter then calls `get(object_key)` on `GYAZO_BUCKET`. It does not call `list()`.

No matching key, or a null `get`, is 404 with an empty body and `Cache-Control: no-store`. The content type is `text/plain; charset=utf-8`.

A body uses the extension map and ignores the object's stored content type. The map is `png` to `image/png`, `jpg` and `jpeg` to `image/jpeg`, `gif` to `image/gif`, `webp` to `image/webp`, `mp4` to `video/mp4`, and every other extension to `application/octet-stream`. The Worker does not sniff the bytes. A 200 uses `Cache-Control: public, max-age=86400`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'`. This feature does not replace archive bytes. The one-day cache keeps a repeat view from counting again toward the daily Worker request allowance. An image 404 is not cached, so a later index load becomes visible.

Each image response counts as one Worker request.

### Store failure

D1 errors, including a free-allowance refusal and a result that exceeds the cap, become 503 `store_unavailable`. An R2 `get` that throws does too. The body is `text/plain; charset=utf-8` and `Cache-Control: no-store`. The response is not 404, 410, or 301. It does not ask the reader to buy a plan. Stored rows remain. Work waits until 00:00 UTC or fails for that request.

## External service integration

D1 is the store adapter, binding `DB`. The adapter queries through `db` from `void/db`. [D1](https://void.cloud/guide/database/d1) says those queries use a D1 session for each Void request, and that replicas can lag between requests. The domain does not know `D1Database` and does not import `void/db`. The source for the query budget and the 50 MB cap is [Limits](https://developers.cloudflare.com/d1/platform/limits/). The source for daily free-tier refusal, leaving stored rows in place, is the [D1 changelog of 2026-09-01](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/).

R2 is the object adapter for the existing archive, binding `GYAZO_BUCKET`, bucket `gyazo-archives`. The domain receives bytes and a content type from the port. It does not know `R2Bucket`. `get` is defined in the [Workers API reference](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/). This feature does not upload and does not list the bucket. Storage beyond 10 GB a month for the existing archive stays outside the zero-yen target. An entry image is a second read, from the R2 binding `STORAGE` at the key `notes/{id}`. This feature does not upload that object and does not list that bucket. The content type of `GET /note-images/{id}` is the type stored with that entry.

The public routes are not behind Cloudflare Access. Access remains on `/login`. An unverified `/edit` or `/new` is 404 from the Worker.

## Data handling

The public response is derived from stored plain text, public edges, past titles, redirects, tombstones, and `gyazo_objects`. Rendering is not written back to the entry. A read does not create an entry or an edge.

The Gyazo index is loaded by an owner command, not by a reader. The command reads a local listing of `{directory}/{imageId}.{extension}` and inserts or replaces `gyazo_objects` rows. It does not call R2 `list` or R2 `put`. A second run can continue a partial load because a missing id keeps the original URL in HTML. The command does not delete index rows that are absent from the listing. Removing a public image URL requires deleting that index row. This feature does not delete archive bytes.

The listing counted on 2026-11-01 had 15686 image files. That row count fits the free daily row-write allowance. The command uses `batch()` calls small enough to finish, and it can be run again.

Public bodies, titles, and bookmark URLs may name a person. They are world-readable because the owner set visibility to public. An unverified response does not read a draft. The verified owner's GET `/e/{id}` does. This feature collects no account data. Image bytes at the public image URL are world-readable. There is no extra consent step.

## Authentication and authorization notes

None of these routes check a credential to choose a draft or a different entry list. The public-host responses to GET `/`, GET `/{title}`, and GET `/e/{id}` do not read `Cf-Access-Jwt-Assertion` or the `CF_Authorization` cookie to include edit or create links. The first HTML for a public article, bookmark, or page omits the edit link. The page script requests GET `/login/status` on the write host with credentials and adds the link only when that response verifies the owner. A missing title's create link behaves the same way. If the status cannot verify the owner, the body stays at 200 and the link stays absent. Draft bodies stay on the write host's owner routes.

## Security considerations

A Speaker Deck deck URL that does not resolve is remembered for one hour on that isolate. A resolved player is remembered for 30 days. A later view does not ask Speaker Deck again until that memory ends.

Public HTML escapes stored text before it inserts a generated anchor whose URL is `http`, `https`, or a path on this host. The content security policy refuses scripts and refuses images from other hosts. A rewritten image is loaded from this host. An original Gyazo URL that this feature keeps is an anchor, so the policy does not fetch it as an image.

Responses on these routes do not include a draft body. The public host's first HTML includes neither edit nor create links and does not vary on the admin cookie. The browser adds those links only after the write host verifies the owner, so a shared cache does not store an owner-only link. Owner responses on the write host that include a server-rendered edit link use `Cache-Control: private, no-store` and `Vary: Cookie`. A deleted body is not selected. The image route returns one object's bytes. A path that is not the image route does not return archive bytes and does not list the bucket.

## Deployment notes

The migration for this feature creates `gyazo_objects` and the two read indexes. An empty index is valid. Until rows exist, entry HTML keeps original Gyazo URLs, and image GET returns 404.

The index load is an owner command run from the local export listing. It is not a public route and it is not part of an entry write. The first database can start with an empty `gyazo_objects` table.

## Alternatives considered

### Keep the home page as paged cards

Cards of twelve open the next page in updated-time order. The reader opens a dated diary, so the home page is a month table. An old `/?page=2` returns the current month's calendar instead of 400 or 404. Feeds keep the keyset.

### An opaque cursor

An opaque token can hide the sort keys. It needs a second encoding and still has to carry `published_at` or `updated_at` plus the id. The explicit query uses the stored strings directly.

### A custom audio player, or a scrapbox.io source

A custom control would redraw play, pause, and seek. The reader asked for the browser's own controls, and native `controls` already provide them. A `src` on `scrapbox.io` would play a file this host has not copied, and would fail when that URL expires. The element points at the copied object, and only when the index selects one audio extension.

### Listing the R2 bucket while rendering

A list would find keys without an index. The public request would page through the bucket, and more than one key would still have to be chosen. The D1 index answers the id in one SELECT, and the public request calls `get` for one key.

### Putting the Gyazo index in the entry write batch

The index would then commit with an unrelated entry. A reader request would still need the rows before any entry HTML can rewrite URLs. The load stays a separate owner command.

### HTML for an Activity Streams-only request

Returning the entry HTML would present a document that is not the Activity Streams object. The activity-only Accept receives that object. A request that also accepts `text/html` still receives HTML. A deleted id uses the same split. An activity-only Accept receives a Tombstone. An Accept that contains `text/html` or `*/*` receives 410 HTML.

### Returning a draft on the public path when a cookie is present

The owner could open a draft at its view path. A cache that varies on the cookie can also store that response under the public URL. Public routes ignore credentials, and the owner reads drafts at `/entries/{id}` and `/edit/{id}`.

### Revealing the rest of the related pages with `hidden="until-found"`

The attribute keeps each extra `li` in the document so find-in-page can open it. Those `li` elements still carry the list padding, and that padding stacks into a blank region. The requirement omits those elements until the button runs.

### Revealing the rest of the related pages with `details`

`details` opens and closes without a script. It can close again after it opens. The closed content is still an element in the document. The requirement omits those elements until the button runs, and the control is a button that does not close the list again.

### Hiding the rest of the related pages with `display: none`

That hides the items visually. The elements remain in the document. The requirement omits them until the button runs.

### Hiding feed cards in the browser

A script could hide cards already on the page and write `kind` into the URL. The next page would still mix kinds, and opening the URL without that script would not show the same list. The kind is applied before the ten rows are chosen, and each control is a link.

### Number every ordered item, or always start at 1

Writing `value` on each item would keep a gap such as `1.` then `3.`. Always omitting `start` would show `3. third` as 1. The owner chose the first written number as the list start. Later numbers in that list are not displayed.

### Accept `1)` as an ordered marker

CommonMark accepts a parenthesis after the digits. This parser's bullet marker is only `-` or `*` plus a space. The owner kept the period form, so `1)` stays text.

## Entry sharing

The existing article-share component continues to emit article Open Graph and Twitter metadata. A separate client component renders the visible sharing section so metadata behavior stays independent from the reader's action. Public entry page components pass the displayed title and canonical URL; the component is placed after entry content and is not rendered for the home or an empty title page.

For a diary with a real date title, a shared date-navigation component is rendered in two places: immediately after `.entry-title` inside `.entry-heading`, and immediately before EntryShare. EntryHeading places the heading copy directly below its title as child content, while the existing lower copy remains in place. Each independent nav contains a `カレンダーを見る` link to `/?month=YYYY-MM`, using the year and month from the title. It also shows `前日` and `翌日` links only when a public date-title diary exists for the previous or next calendar day. The view-path and canonical loaders use the same calendar arithmetic and neighboring lookup to pass identical links to both navs. Date arithmetic follows calendar days across month and year boundaries. A neighboring lookup counts only when its kind is diary and its title exactly matches the requested date. Invalid date titles and entries of other kinds render no nav. The calendar link uses the existing month query format and opens the calendar with GET. The upper nav has the accessible name `日付の移動（上部）`, and the lower nav has `日付の移動（下部）`, so the multiple navigation regions are distinguishable. The navs are outside the sharing section, and EntryShare receives no date-navigation props.

On activation, the component calls `navigator.share({ title, url })` when available. It does not pass body text. A rejected share caused by `AbortError` is treated as user cancellation and does not produce an error message. If Web Share is unavailable, it calls `navigator.clipboard.writeText(url)` and reports success or failure in a `role="status"` live region. Clipboard errors are reported rather than attempting deprecated copy mechanisms. All actions remain behind a native button and do not navigate.

No server state, persistence, or external service is added. Canonical URLs come from existing route data: the entry's canonical `/e/{id}` URL for named entries.

## Open questions

None that block implementation.

Markdown for an article, a bookmark, and a page is rendered by one function, as the body HTML requirement says. A `[Title.icon]` bracket follows the page-icon rule above. Formulas and lines that start with `$` or `%` that remain in the body stay with the requirements of that rendering. Until those requirements exist, this feature shows that source text. The CPU time of this HTML render is unmeasured. That measurement does not change the routes above.
