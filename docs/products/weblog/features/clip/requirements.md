# Clip

[日本語](requirements.ja.md)

## About this document

The owner clips the page open in the browser from a package separate from the Worker application. The package reads that page's title and URL, which the browser already holds, and opens the bookmark fields on the create screen. The owner saves with the existing bookmark form. The parent product is [weblog.yamanoku.net](../../product.md).

### Scope

- A clip package separate from the Worker application
- The title and URL of the page in the active tab
- Opening the bookmark fields on GET `/new` with those two values
- Leaving the save to the existing bookmark form in [Owner writing](../owner-writing/requirements.md)

### Out of scope

- A new entry kind, a new feed, and a new ActivityPub object type
- Posting into an existing Mastodon or Misskey
- Fetching the page body, oEmbed, a transcript, an author, a thumbnail, or a video id
- Classifying the URL as an article, a tweet, or a YouTube video
- Publishing the package to a browser store
- A new write route, a CLI token check, and browser authentication after Access is removed
- A new paid Cloudflare runtime
- Following other actors, replies, boosts, favorites, and WebMention

## User stories

### Clip the open page

As the owner, I want a separate package to open the bookmark form for the page I am looking at, so that I save it with the same form I already use.

**Acceptance criteria:**

Scenario: When the active tab is an http or https page, the package opens the bookmark form

- Given: The active tab has a non-empty title and an `http` or `https` URL. The owner is looking at that tab. The package does not fetch the page body.
- When: The owner invokes the package.
- Then: A tab opens at `https://weblog.yamanoku.net/new` with the query names `title` and `url`. `title` is the tab title after trimming both ends and collapsing each run of whitespace to one space. `url` is the tab URL after trimming both ends. The create screen selects the bookmark fields. Those fields show that title and that URL. The comment is empty. Visibility is Public. The posted day is empty. The article title field is empty. The package stores no entry.

Scenario: When the same page is clipped twice, the opened URL matches

- Given: One tab has a title and an `http` or `https` URL.
- When: The owner invokes the package twice for that tab.
- Then: Both opened URLs are the same string. The package adds no clock time and no random value.

Scenario: When the tab URL is not http or https, the package opens no tab

- Given: The tab URL is missing, is not a string, is empty after trimming, or does not start with `http://` or `https://`.
- When: The owner invokes the package.
- Then: No tab opens. The refusal is `missing_bookmark_url`. The package stores no entry.

Scenario: When the page title is empty, the bookmark form still opens

- Given: The tab URL is `http` or `https`. The title is missing or empty after the whitespace normalization.
- When: The owner invokes the package.
- Then: The bookmark form opens with that URL and an empty title. The host still refuses a save whose title is empty, as [Owner writing](../owner-writing/requirements.md) already states.

Scenario: When the opened form is saved, the host stores a bookmark

- Given: The bookmark form was opened by the package. It shows the page title and the page URL. The comment is empty. Visibility is Public.
- When: The owner saves that form.
- Then: The host stores one bookmark under the existing bookmark create. An empty public comment is stored. The URL stays out of the comment body. The package does not send that save.

Scenario: When `/new` has a title and no url, the article form stays selected

- Given: The request is GET `/new` with a `title` query and without a non-empty `url` query.
- When: The owner opens that URL.
- Then: The article fields are selected and the article title is that query. The bookmark URL field is empty. This is the missing-title article link, unchanged.

## KPIs

### No numeric target

The parent product sets no percentage target. This feature is accepted or rejected by the acceptance criteria above.

- **Current value:** None, because the feature is new
- **Target value:** None
- **Measurement method:** None
- **Measurement period:** None

## Functional requirements

### Open the bookmark form

**Overview:** The package reads the active tab's title and URL and opens the bookmark fields on the create screen. It does not write an entry.

**Input:** The active tab's title and URL.

**Output:** A navigation to GET `/new?title=&url=`, or no navigation and the refusal `missing_bookmark_url`.

#### Applicable conditions

##### Page address

The URL is usable when, after trimming both ends, it starts with `http://` or `https://`. Comparison of the scheme is case-insensitive. The stored form value is that trimmed string.

##### Title

The form title trims both ends and replaces each run of whitespace with one space. A missing title becomes the empty string. The package does not refuse an empty title.

##### Create screen

GET `/new` reads `title` and `url`. When `url` is non-empty after trimming, the response selects the bookmark fields, puts `title` in the bookmark title, and puts the trimmed `url` in the bookmark URL. The article title stays empty. The comment, visibility, and posted day stay at the form defaults: an empty comment, Public, and an empty posted day. When `url` is absent or empty after trimming, `title` continues to preset the article title and the article fields stay selected when that title is non-empty.

##### Repeated open

Two opens of the same title and URL produce the same navigation string. The package adds no clock time and no random value.

#### Exception behavior

##### Unusable address

The package opens no tab. The refusal is `missing_bookmark_url`.

##### Empty title on save

The package still opens the form. The host refuses an empty title on save. That refusal stays in [Owner writing](../owner-writing/requirements.md).

### Save stays on the existing form

**Overview:** The owner reviews the title, URL, comment, visibility, and posted day, then saves with the bookmark form. The package does not send the save and does not read a CLI token.

**Input:** The bookmark form the package opened.

**Output:** The bookmark create result that [Owner writing](../owner-writing/requirements.md) already returns.

#### Applicable conditions

##### No new write route

This feature adds no route and no second database. The save remains POST `/edit?bookmark`.

#### Exception behavior

##### The owner does not save

Closing the form stores nothing. The package holds neither the title nor the URL after the navigation starts.

## Data requirements

### Required data

- **Active tab:** A title and a URL the browser already has. The package does not keep them after it opens the form.
- **Create query:** `title` and `url` on GET `/new`. `url` selects the bookmark fields.
- **Bookmark:** The entry the owner saves from that form. The host entry stays the one [Owner writing](../owner-writing/requirements.md) defines.

### Relationships

One invocation reads one tab and opens one create URL. One save of that form stores one bookmark. The bookmark URL is a field of that bookmark and is separate from the comment.

### Personal information

The tab title and URL can name a page the owner was reading, and that text can include a person's name. A public bookmark follows the personal-information rules in Owner writing and is readable without authentication. A draft comment stays with the owner. The package does not put a token in the create URL.

## Dependencies on external services

None. The package calls neither X nor YouTube nor a browser store. Opening GET `/new` uses the host the owner already has.

## Security considerations

The navigation target is always `https://weblog.yamanoku.net/new`. The tab URL is a query value, not the navigation target. The package requests no host permission for a live fetch. It reads the active tab when the owner invokes it. It does not read a cookie or an Access JWT. It does not send a cross-site POST.

## Open questions

None. The owner chose to open the existing bookmark form. The save rules stay in Owner writing.
