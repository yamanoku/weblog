# Clip design

[日本語](design.ja.md)

## About this document

This design decides how the separate clip package carries out [Clip](requirements.md) for [weblog.yamanoku.net](../../product.md). The owner chose to open the existing bookmark form.

### Audience

People and agents implementing or changing the clip package.

### Prior knowledge

The acceptance criteria in [Clip](requirements.md). The bookmark form and its save stay in [Owner writing](../owner-writing/requirements.md).

### Out of scope for this document

- A new entry kind or a new column for a source name
- A live fetch, oEmbed, or a transcript download
- Browser authentication after Access is removed
- A new Worker route or a paid Cloudflare product
- Publishing to a browser store

## Implementation policy

The deliverable is one package, `packages/clip`, separate from the Worker application. The package is not published with the Worker deploy. It adds no Cloudflare service.

The package entry is a Manifest V3 service worker. The toolbar button has no popup, so a click reaches the worker. The worker reads the active tab and opens one tab at the bookmark form. It does not read Node's `module` or `require`. The pure function `bookmarkFormHref` lives on `window.weblogClip` when a `window` global exists. Tests and the separate consumer call that function. They do not reimplement it.

`bookmarkFormHref` reads `title` and `url`. It returns `{ href }` or `{ refusal: "missing_bookmark_url" }`. It fetches nothing. A click opens a tab only when the result has `href`.

## Architecture and sequence

The package is in the owner's browser. The save stays the bookmark form on POST `/edit?bookmark`.

```mermaid
sequenceDiagram
  participant Owner as Owner
  participant Clip as Clip package
  participant Form as GET /new bookmark fields
  Owner->>Clip: Click the toolbar button on the active tab
  Clip-->>Owner: Open /new?title=&url=
  Owner->>Form: Review the fields and save
  Form-->>Owner: The existing bookmark create
```

An unusable tab URL returns before a tab opens. The host is unchanged.

## Data model

No new table and no new column. The source name is not stored. An ER diagram would invent a column this feature does not have, so this design has none.

`bookmarkFormHref` returns one of two objects.

- `href` is the absolute create URL when the trimmed tab URL starts with `http://` or `https://`.
- `refusal` is `missing_bookmark_url` otherwise. That result has no `href`.

The create URL is `https://weblog.yamanoku.net/new` plus a query. The query names are `title` then `url`. `title` is the normalized tab title, including the empty string. `url` is the trimmed tab URL. The function returns a new object on every call. It does not read `Date` or `Math.random`.

GET `/new` trims `url`. A non-empty value selects the bookmark tab and fills the bookmark title and the bookmark URL. The article title prop stays empty in that case. An absent or blank `url` leaves the article preset on `title` as it is today.

## APIs and interfaces

The service worker assigns `window.weblogClip` only when `window` exists. The object's function is `bookmarkFormHref`.

The manifest names the service worker `extension.js` as the background script. It declares a toolbar action and the permission `activeTab`. It declares no content script and no host permission. The Worker application does not load the script.

The host surface for the persisted create remains POST `/edit?bookmark`. This package does not send that request and does not add a route.

## External service integration

None. The script issues no request to X, YouTube, or a browser store. The only navigation is a tab whose URL is on `https://weblog.yamanoku.net`.

## Data handling

The tab title and URL are arguments. The result is a return value or one opened tab. The package writes no file and no browser storage. After the click handler returns, the package holds neither the title nor the URL.

## Authentication and authorization notes

The package does not read a CLI token, a cookie, or an Access JWT. GET `/new` keeps the owner gate that Owner writing already applies. The owner signs in there when the gate requires it, then saves the form.

## Security considerations

`tabs.create` receives only the `href` from `bookmarkFormHref`. That function always uses the origin `https://weblog.yamanoku.net`. The tab URL cannot replace that origin. `activeTab` limits the read to the tab the owner invoked. The manifest does not ask for a live fetch.

## Deployment notes

None. The package is not a Worker and is not deployed to Cloudflare. Publishing to a browser store is outside the requirements.

## Alternatives considered

### Submit with the CLI token

The earlier package appended a bookmark to a caller-held list when a CLI token string was present, and it did not call the host. The host now saves a bookmark from POST `/edit?bookmark`, and that route does not accept the CLI token. The owner chose the existing form. The selected design opens that form and leaves the save there.

### Prefill the article title as well

GET `/new?title=` already opens a new article for a missing title. Putting the clipped title in that field too would change that screen whenever `url` is present. The selected design fills only the bookmark fields when `url` is non-empty.

### Inject a content script on every page

A content script could read `document.title` on every site. The toolbar click already receives the active tab through `activeTab`. The selected design does not inject a script into other sites.

## Open questions

None. The owner chose the existing bookmark form. Access after that gate is removed stays in Owner writing.
