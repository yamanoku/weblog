# Receiving WebMention: design

[日本語](design.ja.md)

## About this document

This design decides how [Receiving WebMention](requirements.md) is executed on this host. The parent product is [weblog.yamanoku.net](../../product.md). The external service **webmention.io** receives the mentions, and this host stores none.

### Intended readers

People and agents implementing or changing the documents of the public host, their heads, and their response headers.

### Prerequisites

The acceptance criteria of [Receiving WebMention](requirements.md). How the canonical and head of an entry document are built is in [Public reading](../public-reading/requirements.md). The dispatch between the public host and the write host is `src/domain/hosts.ts`.

### Not covered here

- Sending WebMention to other sites
- Webhooks, server-side API calls, and storing mentions
- Showing the replies the owner adds to a note. Those stay in [Public reading](../public-reading/requirements.md)
- ActivityPub replies, boosts, and favorites
- The operation of deleting and rejecting a mention. That lives on the webmention.io dashboard

## Implementation approach

The deliverable is one Svelte component, `src/ui/webmentions.svelte`. It declares the WebMention endpoint and the rendering in the head, and places one place for showing after the body. The Worker of the public host neither receives WebMention nor calls webmention.io. No new table, no new column, and no new file is created.

Exactly two documents mount it. `src/pages/[title].svelte` is the document at the reading path, and `src/pages/e/[id].svelte` is the document at the canonical URL and in a note's thread. Each mounts it only when an entry exists, its visibility is public, and the reading face is in effect. The judgment of the reading face stays `useReading()`. The write host's draft preview is not the reading face, so it never shows. An untitled page with no entry does not mount it. Neither do the home page and the three feeds. `src/pages/layout.svelte` does not change.

The endpoint href is built from `publicOrigin` in `src/domain/hosts.ts`. No literal is hardcoded. The showing target is the same `publicOrigin` plus `/e/{id}`, a canonical URL. A reading path's string is never the target.

No `data-webmention-limit` attribute is added. The webmention.io API default of **100 items** is the cap. Mentions older than the first 100 in oldest-first order do not appear on that document. There is no measurement backing a higher value, and a higher value makes each reader's external request heavier. No `data-webmention-api` attribute either: the default feed is what gets read, and `wm-property` never filters the kind. Mixing responses of different kinds into one showing is what Requirements sets. When the example feed is needed during development, add the attribute by hand to check, and build no branch for it.

## Architecture and sequence diagram

Receiving and showing both bypass this host's Worker. The reader's browser reaches webmention.io directly.

```mermaid
sequenceDiagram
  participant Reader as Reader
  participant Doc as Document of a public entry
  participant WM as webmention.io

  Reader->>Doc: GET /e/{id}
  Doc-->>Reader: link rel=webmention, div, the rendering script and style
  Reader->>WM: the script reads the API with target=canonical URL
  WM-->>Reader: jf2 feed
  Reader->>Reader: the script draws the mentions with the DOM
```

When not a single mention exists, the div stays empty. When webmention.io cannot be read, the document's body and related pages remain readable.

## Data model and ER diagram

No new table and no new column. An ER diagram is omitted because this feature creates no column at all.

Mentions belong to webmention.io's side and are written neither to this host's D1 nor its R2. This feature reads the two values a document already holds: the canonical URL of the target, and the hostname used in the endpoint href.

## API and interfaces

### The head it emits

The `<svelte:head>` of `src/ui/webmentions.svelte` emits three things.

1. An endpoint declaration of the shape `<link rel="webmention" href="{host of publicOrigin}/webmention">`. The actual value is `https://webmention.io/weblog.yamanoku.net/webmention`. The username is `publicHost`.
2. `<link rel="stylesheet" href="https://webmention.io/assets/webmention-render.css">`
3. `<script src="https://webmention.io/js/webmention-render.js" defer></script>`

`defer` stays. The script looks for the div after the DOM is ready. All three come from the same component, so the endpoint declaration and the place for showing always land in the same document. Both documents mount under the same condition, so the presence of the declaration never differs between the reading path and the canonical URL.

### Where it is placed

There is exactly one div, placed as follows.

- `src/pages/[title].svelte`: inside `<article class="entry-article">`, directly after the body block, before `SameDay`.
- The thread branch of `src/pages/e/[id].svelte`: directly after `{#each thread}`, before `RelatedPages`. However many notes are opened, that document holds one div.
- The entry branch of `src/pages/e/[id].svelte`: directly after the body block. When `draft` is true, it does not mount.

### The div's value

```svelte
<div data-webmention-target={`${publicOrigin}/e/${entry.id}`}></div>
```

`data-webmention-target` names the canonical URL explicitly, never the current URL. This host has two forms, the reading path and the canonical URL, and webmention.io folds a target into its `rel="canonical"`. The showing names the same canonical URL so that both documents read the same mentions. In a note's thread it is the opened note's own `/e/{id}`, never the id of another note listed in the thread.

No `data-webmention-html` attribute. The webmention.io rendering draws a mention's body as plain text.

### Microformats

[XRay](https://github.com/aaronpk/XRay) performs the source verification. Its Parser looks for the link inside the microformats tree when there is microformats, and falls back to the raw HTML when there is not. That raw search compares the `href` string to the target with **exact equality and does not resolve a relative URL**. This host's body links are relative paths, so a source without microformats fails verification even for a link between two articles on this same site (confirmed with `no_link_found` on 2026-12-25).

The same judgment runs when this host is the source, that is, when two articles here link to each other. The document of an entry therefore carries microformats:

- `h-entry` on `<article>`
- `e-content` on the body. A note's body is plain text, so it gets `p-content`
- `p-name` on the heading's `<h1>`
- `u-url` on a note's permalink `<a>`
- The canonical URL is the `rel="canonical"` above; an h-entry's url decision reads it

An untitled page emits no `h-entry`, because there is no entry and nothing for microformats to describe. A draft on the write host keeps its `h-entry`, but it stays `noindex` and never becomes a source that anyone verifies.

The author comes from one part, `src/ui/author-card.svelte`. Its `p-name` is `Okuto Oyama`, the same name the footer credits, its `u-url` is `publicOrigin`, and its `u-photo` is `publicOrigin`'s `icons/icon-192.png`. The part appears in two places: wrapped as `<span class="p-author h-card">` as a child of an entry's `<article>`, and as a `<div class="h-card">` on the page. A mention received from such a page then carries `author.name` and `author.photo`. A microformats parser does not implement the fallback that would take the page's first h-card as the author; it reads the `p-author` property only. On 2026-12-25 the page card alone left the author empty, and adding `p-author` filled it. Both carry `hidden`, so the view does not change, and a microformats parser does not exclude `hidden` from parsing.

### Response headers

A document response of a public entry carries this Content-Security-Policy:

```text
default-src 'none'; script-src 'self' https://webmention.io; style-src 'self' https://webmention.io; connect-src 'self' https://webmention.io https://weblog.yamanoku.app; img-src 'self' https:; media-src 'self'; frame-src https://www.youtube-nocookie.com https://open.spotify.com https://speakerdeck.com https://platform.twitter.com; base-uri 'none'; form-action 'none'
```

`script-src` and `style-src` carry `'self'` and webmention.io. `connect-src` adds `https://weblog.yamanoku.app` to those values so a public page can check the login status before showing owner-only edit and create links. `'self'` is this host's own assets and routes, and without it `default-src 'none'` refuses the same origin's CSS, JavaScript, and fetch (confirmed on 2026-12-25: the reading face lost its styles while that grant was missing). webmention.io is there for the receiving parts. Avatars are accepted through `img-src 'self' https:`. The rendering script does `img.src = author.photo`, using the photo URL the author returns in the API as-is. That URL also lies outside webmention.io, so the grant widens to `https:`. An `http` photo cannot load in an https document as mixed content, so an avatar may be missing. That is accepted. The `referrer` from the document's `<meta>` stays `strict-origin-when-cross-origin`.

A search on 2026-12-25 found no code in `src` or `packages` that attaches this header to a document response. The value exists only as written in the design of [Public reading](../public-reading/requirements.md), and only the image routes' `default-src 'none'` is implemented. This feature's implementation includes actually attaching the value above to document responses. In the same change, the CSP value written in the design of Public reading is updated to this one. The image routes' `default-src 'none'` does not change.

When GET `/e/{id}` contains the reply form, its `form-action` stays this host's `/edit` as Public reading defines. This feature does not change `form-action`.

## How it connects to external services

**webmention.io** is used. It is free of charge. The grounds are in the Requirements.

Receiving is registered by hand. The owner signs in to webmention.io and adds `weblog.yamanoku.net` under Sites. Without that registration, webmention.io does not accept WebMentions for the domain even with the endpoint declared.

Signing in goes through IndieLogin.com. Its flow looks on this host's home page for a `rel="me"` link to a GitHub profile. The shared head emits that link, and the owner puts `https://weblog.yamanoku.net` on the GitHub profile in return. Until both exist, signing in stops at `We couldn't find any way to authenticate you using your website.` On 2026-12-25 this host was confirmed to have no such link.

The connection goes from the reader's browser to `https://webmention.io/api/mentions.jf2?target=…`. That API answers with `Access-Control-Allow-Origin: *`, so a browser can call it directly. A `target` query is public and needs no token. Tokens exist for `domain` queries and export, and this feature uses neither. The host side never calls webmention.io for showing.

Failure handling prefers the readable side. When webmention.io cannot be read, the script's fetch fails and the div stays empty. The document's body, related pages, and same-day links stay readable. When the script itself fails, only the showing place is empty and nothing else breaks. This failure never adds a fetching path to this host's Worker.

Alignment after a URL change happens on webmention.io's side. On first sight of a target it fetches the page, follows redirects and `rel="canonical"`, and files the mention under the canonical URL. This host already emits a canonical link to its canonical URL. When a reading path changes later, re-file with `Moved a page?` under Sites on webmention.io. The hostname itself does not change, because the parent product's principle forbids changing it.

## How data is handled

Mentions are neither fetched nor stored. They are drawn where the browser reads them, so no D1 row and no Worker artifact grows. Deleting and retention belong to webmention.io's dashboard.

The showing request carries neither an entry's cookie nor an access credential. A `target` query is public. Documents keep their existing `Cache-Control`, so a new mention appears only after the reader reloads the document. This feature creates no cache.

## Notes on authentication and authorization

None. An unauthenticated reader performs the showing. A `target` query is public and needs no token. Tokens serve `domain` queries and export only, and appear neither in HTML nor in JavaScript. Neither the endpoint nor the showing appears on the write host, so the writing path never receives external writing.

## Security notes

Without the `data-webmention-html` attribute, a mention's body never enters this host's document as raw HTML. The webmention.io rendering assembles API values with DOM calls only, and puts an HTML string into `innerHTML` only when that attribute is present.

Script, style, API, and avatar images are the only external reads, and they stay inside the CSP grant. No SRI hash is provided by the service, so script integrity rests on TLS and the origin grant in the CSP. Requirements accepted that this external script enters the document; the reason it is not self-hosted is under alternatives.

Neither the endpoint nor the showing appears on the write host, the home page, the three feeds, or an untitled page. Three conditions filter them: `useReading()`, the existence of an entry, and `visibility`.

## Deployment notes

Two items.

1. Registering `weblog.yamanoku.net` on webmention.io is manual. The owner does it after deployment. Without it nothing is received.
2. Attaching CSP to document responses does not exist in the code today. This feature's implementation adds it, and the value written in the design of Public reading is updated in the same change.

No switchover involving a hostname change is performed. The parent product's principle forbids changing the hostname, and the endpoint's username follows the hostname.

## Alternatives considered

### Ship the script and style from this host

Keeps `script-src 'self'` and puts script integrity in our own delivery. Not adopted. Requirements' acceptance criteria state that the document loads the rendering stylesheet and script webmention.io provides. Shipping a copy also moves the work of tracking any change in how webmention.io renders onto us.

### Let the Worker read the API and embed mentions in the document

Moves per-reader external requests off the reader and drops the need for `connect-src`. Not adopted. Requirements state that this host's Worker never calls webmention.io for showing alone. It would consume Worker execution from the free allowance, and a new mention would wait for a Worker re-run.

### Write the fetching and drawing ourselves

Lets the shape of the parts follow the reading face. Not adopted. Requirements decided that showing is delegated to webmention.io's rendering with no dependencies.

### Leave `data-webmention-target` to the current URL

One line of markup. Not adopted. On this host's reading-path document, `window.location.href` is the reading path's string, which never matches the mentions webmention.io folded under the canonical URL. The target would differ per document.

### Put the endpoint in `src/pages/layout.svelte`

Collects the head in one place. Not adopted. The layout also serves the home page, the feeds, and the write screens. Only documents of public entries are in scope, so carrying the condition into the layout would separate the endpoint declaration from the presence of the showing. Endpoint and showing stay in one component.

### Grant `img-src` only `https://avatars.webmention.io`

Keeps the grant minimal. Not adopted. The script does not rewrite anything for webmention.io and does `img.src = author.photo`, reading the photo URL the author's own page returns as-is. That URL lies outside webmention.io and its domain varies per author. It has to be accepted within `https:`.

## Open questions

- **Whether the 100 items behind `data-webmention-limit` suffice.** Unmeasured. When a page accumulates enough mentions, measure before changing the value.
- **Mentions whose photo is `http` show no avatar.** They cannot load as mixed content. Also unmeasured, and not prioritized.
- **The document CSP does not exist in the code today.** Public reading's design holds the value, and the implementation covers only the image routes' `default-src 'none'`. This design attaches it to document responses too, and that point also appears as an implementation delta on the Public reading side.
