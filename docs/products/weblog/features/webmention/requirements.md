# Receiving WebMention

[日本語](requirements.ja.md)

## About this document

The public host weblog.yamanoku.net receives WebMentions that arrive from other pages through the external service **webmention.io**, and shows them on the documents of public entries. Showing is delegated to webmention.io's rendering that has no dependencies, and this host does not store mentions. The parent product is [weblog.yamanoku.net](../../product.md).

### Scope

- The endpoint declaration a document of a public entry carries
- The place for showing mentions in that document, and loading webmention.io's rendering
- Showing every kind of received mention: `in-reply-to`, `like-of`, `repost-of`, `bookmark-of`, `mention-of`, and `rsvp`
- Receiving through the external service **webmention.io**

### Out of scope

- Sending WebMention to other sites
- Webhooks, server-side API calls, and storing mentions on this host
- Showing on an untitled page, the home page, and the three feeds. Their endpoint declaration is out of scope too
- An endpoint declaration and showing on the write host `weblog.yamanoku.app`
- Showing the replies the owner adds to a note. Those stay in [Public reading](../public-reading/requirements.md)
- ActivityPub replies, boosts, and favorites. Those stay in [ActivityPub](../activitypub/requirements.md)
- Deleting and rejecting mentions. That happens on the webmention.io dashboard
- Implementing the sending side of WebMention

## User stories

### Read the reactions that arrive on the page of a public entry

As a reader who is not logged in, I want to read WebMentions of a public entry's page on that page, so that replies and mentions of what was written stay in their context.

**Acceptance criteria:**

Scenario: The document of a public entry declares the endpoint

- Given: A request to the public host is a document of a public article, diary, note, or bookmark.
- When: Its head is read.
- Then: It contains `<link rel="webmention" href="https://webmention.io/weblog.yamanoku.net/webmention">`. The hostname is `weblog.yamanoku.net`. Documents of the write host do not carry this link.

Scenario: When at least one mention exists, the document loads the place for showing and the rendering

- Given: webmention.io holds at least one mention whose target is the canonical URL of that entry.
- When: A reader who is not logged in opens the document.
- Then: After the body there is a div whose `data-webmention-target` is that entry's canonical URL. The same document loads the rendering stylesheet and script that webmention.io provides. Showing does not change with the presence of a cookie.

Scenario: When no mention exists, the document adds no extra elements

- Given: webmention.io holds no mention whose target is the canonical URL of that entry.
- When: The document is read.
- Then: The div stays empty, with no heading and no list. The body, related pages, and feed links are unchanged.

Scenario: Mentions of different kinds mix into one showing

- Given: The mentions of one entry mix replies, likes, bookmarks, reposts, RSVPs, and plain mentions.
- When: The document is read.
- Then: All of them are targets of the same div. There is no filtering by kind. What webmention.io received as `pingback` also mixes into that same showing as a `mention-of`.

Scenario: The document opened at the reading path shows the same canonical URL as its target

- Given: A public article has a document at its reading path and a document carrying a canonical link to its canonical URL. webmention.io holds at least one mention whose target is that canonical URL.
- When: The document at the reading path is read.
- Then: The div's `data-webmention-target` is that canonical URL. Neither the reading path nor the home page is the target. The reading path's string is never the target.

Scenario: Faces that are not shown get neither endpoint nor showing

- Given: Documents of the write host, GET `/`, the three feeds, and an untitled page with no entry exist.
- When: Each response is read.
- Then: Neither `<link rel="webmention">` nor the showing div is present. The three feeds gain no mention items.

Scenario: The browser reads the parts from webmention.io and avatars from the author's image

- Given: A document response of a public entry.
- When: Its Content-Security-Policy is read.
- Then: The script and stylesheet that webmention.io provides, and calls to its API, are allowed from webmention.io only. Avatar images load only from the HTTP image URL the mention's author names. For script and stylesheet, sources outside webmention.io stay disallowed.

Scenario: A mention's body never enters the document as this host's markup

- Given: One mention holds a body containing `<script>` on webmention.io.
- When: The document is read.
- Then: There is no `data-webmention-html` attribute. A mention's body is never inserted into this host's document as raw HTML. The document's own body and headings are unchanged.

Scenario: Mentions are not stored

- Given: One mention has arrived at webmention.io.
- When: A reader opens the document.
- Then: No row is added to this host's database. This host makes no API call. The showing request goes from the reader's browser directly to webmention.io.

## KPI

### No numeric target

The parent product sets no ratio target. This feature is adopted or dropped by the acceptance criteria above.

- **Current value:** none. The feature is new
- **Target value:** none
- **Measurement method:** none
- **Measurement period:** none

## Functional requirements

### Declare the endpoint

**Overview:** The document of a public entry announces where WebMentions are received. webmention.io receives them, and this host implements no WebMention receiving endpoint.

**Input:** The canonical URL of the public entry that document serves.

**Output:** One `<link rel="webmention" href="…">`. Its href is the endpoint webmention.io gives, with the username `weblog.yamanoku.net`.

#### Conditions that apply

##### Documents in scope

Only the document at a public entry's reading path, the document at its canonical URL, and the document of a note's thread declare the endpoint. The write host, GET `/`, the three feeds, and an untitled page do not.

#### Behavior in failure cases

##### Faces that are not shown

A response outside that scope carries no link tag. Feeds keep only their feed items.

### Show mentions

**Overview:** The document of a public entry places one place for showing after the body and loads webmention.io's rendering that has no dependencies. Every kind of received mention mixes into one showing.

**Input:** The entry's canonical URL, used as the value of `data-webmention-target`.

**Output:** One showing area on the documents of articles, diaries, notes, and bookmarks. No stored mention rows are created.

#### Conditions that apply

##### Target URL

`data-webmention-target` is the entry's canonical URL. The shown target URL matches between the document at the reading path and the document at the canonical URL. This host follows its canonical rules, so the URL handed to webmention.io is canonical too.

##### Kinds shown

No filtering by kind. Replies, likes, bookmarks, reposts, RSVPs, and mentions are all shown. What webmention.io received as `pingback` mixes into the same showing as a `mention-of`. Deciding which kind one mention is belongs to webmention.io, reading the microformats of the page on the source side. That decision is the external service's work, and this host cannot change the markup of what arrives.

##### Position and order of the showing

The showing comes after the body. No second showing is placed on the same document. The order and shape inside the showing follow webmention.io's rendering.

#### Behavior in failure cases

##### Not a single mention exists

The div stays empty. This host prints no heading for an empty list.

##### Mentions above the limit

There is a cap on how many are read at once. Older mentions above that cap do not appear on the document. Design decides the value. The webmention.io API defaults to 100 items and accepts up to 1000.

##### No HTML is inserted into the body

No `data-webmention-html` attribute is added. webmention.io's rendering handles a mention's body, and this host's document never accepts it.

## Data requirements

### Required data

- **Canonical URL:** The value that decides the showing target. It comes from the canonical URL an existing entry already has. No new column is created.
- **webmention.io username:** `weblog.yamanoku.net`, part of the endpoint href.
- **Mentions:** not stored. Never written to D1 or to a file on this host.

### Relationships between data

One showing targets one canonical URL. A showing reads only the mentions webmention.io holds. No stored relationship exists between this host's entries and mentions.

### Personal information

A mention's body and author are content a third party published on their own page. It never enters this host's database, and deleting it does not move it elsewhere. Readers call webmention.io directly, without routing through this host. The access credential and an entry's cookie are never used in that call. A mention may name a reader, but it is public content.

## External services this depends on

**webmention.io** (receiving, free of charge). The owner signs in to webmention.io and adds `weblog.yamanoku.net` under Sites by hand. Receiving, verification, deleting, and showing all depend on this service's rendering and API.

This service can be used free of charge. The owner confirmed that on 2026-12-25. The [webmention.io home page](https://webmention.io/) and the [API documentation](https://webmention.io/api) read on 2026-12-25 carry no pricing. Separate from that absence of pricing, three statements back the free use: [SeeTheStack's list](https://seethestack.com/tools/webmention-io) records `Pricing: free` as checked on 2026-10-17, [Max Böck's walkthrough](https://mxb.dev/blog/using-webmentions-on-static-sites/) calls webmention.io a free service and writes the steps to create a free account, and [CommentCamp's comparison](https://commentcamp.com/guides/static-site-comments) records `it publishes no price`. This feature is used at zero cost, which does not contradict the parent product's principle of zero new cost.

## Security notes

Content-Security-Policy limits the script, the stylesheet, and API calls to webmention.io, and allows no other external source. Avatar images alone are allowed, so that the image a mention's author keeps on their own page can load. That URL also lies outside webmention.io. Since no `data-webmention-html` attribute is added, a mention's body never enters this host's document as raw HTML. webmention.io verifies that the source links to the target before receiving it, and this host does not verify twice.

Neither the endpoint nor the showing appears on the write host, so that the writing face never receives external writing. Public responses stay unchanged by cookies, following the existing rule of [Public reading](../public-reading/requirements.md). The Worker of this host never calls webmention.io for the sake of showing.

## Open questions

- **The limit.** Design decides how many mentions are read at once. Whether the default of 100 suffices is unmeasured.
