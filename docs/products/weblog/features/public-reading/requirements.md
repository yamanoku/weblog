# Public reading

[日本語](requirements.ja.md)

## About this document

An unauthenticated reader reads public entries, human-readable feeds, empty pages, and Gyazo images without logging in. The canonical body stays plain text. HTML for display is produced from that text.

The parent product is [weblog.yamanoku.net](../../product.md). Write rules are in [Owner writing](../owner-writing/requirements.md).

### Scope

- Unauthenticated HTML for `GET /`, `GET /{title}`, and `GET /e/{id}`
- The month calendar on the home page
- Links, under a date-titled diary, to the public entries created on that day
- A related-pages list on an individual entry
- Human-readable feeds (Atom / JSON Feed)
- The unauthenticated HTML feed list at `GET /feed`, including a one-kind selection
- Empty pages for titles that have public inbound edges and no public entry
- The public Gyazo image URL and the bytes it returns
- Links in public HTML
- After the first HTML response, a link to another public HTML page on this host updates the page in the browser and does not replace the whole document

### Out of scope

- Owner create, update, delete, browser authentication, and the CLI token
- The ActivityPub actor, Follow, signatures, sending activities, and Activity Streams for a live entry
- WebFinger, the outbox, followers, and the inbox
- Bulk import from Cosense
- The order of turning formulas and lines that start with `$` or `%` that remain in the body into HTML other than that source text
- The ORM
- The owner's write API and the owner's list of 50 entries
- Applying the HTML feed's kind selection to Atom or JSON Feed
- A new Atom path for diaries or pages
- Listing kind page on the HTML feed

## User stories

### Move between public HTML pages

As an unauthenticated reader, I want the next public HTML page on this host to open in the browser so that the whole document is not replaced.

**Acceptance criteria:**

Scenario: When the reader follows a link to another public HTML page on this host

- Given: The reader has the first HTML for a public page.
- When: The reader follows a link to another public HTML page on this host.
- Then: The browser updates that page and does not replace the whole document. A direct request for either URL still returns 200 HTML. Feeds and image bytes are not this navigation.

### Read a public entry

As an unauthenticated reader, I want to open a public entry without logging in so that articles, short posts, bookmarks, and pages on this host can be read.

**Acceptance criteria:**

Scenario: When a public entry has a view path, that path returns the entry

- Given: A public entry has a view path and a body.
- When: An unauthenticated client requests that view path.
- Then: The response is 200 HTML. It includes the body. Page edges in the body are links. The line text remains. The response does not require login.

Scenario: When the reader opens the canonical URL, the same public entry is returned

- Given: A public entry has the canonical URL `https://weblog.yamanoku.net/e/{id}`.
- When: An unauthenticated client requests that URL and does not ask for Activity Streams.
- Then: The response is 200 HTML for that entry. The canonical URL stays the one issued at creation.

Scenario: When the browser is not verified as the owner, a public page omits the edit link

- Given: One public article, one public bookmark, and one public page each have a view path. One public note exists. The browser is not verified as the owner.
- When: A caller opens each article, bookmark, and page view path and canonical URL on the public host, and also opens the note's canonical URL.
- Then: Each response is 200 and includes the body. Neither the first HTML nor the page after its login-status check includes an edit link. The link also stays absent when the status check fails, the script does not run, or the browser cannot send the write-host cookie. Adding an admin cookie does not change the public host's first HTML, and the public host does not read the admin session. The stored body is unchanged.

Scenario: When the owner is logged in, a public page shows the edit link after checking the login status

- Given: One public article, one public bookmark, and one public page each have a view path. The write host can verify this browser as the owner.
- When: The owner opens each view path and canonical URL on the public host, and the page script checks the login status.
- Then: The first HTML does not include an edit link. After the browser is verified as the owner, each page shows a link whose text is `edit` and whose target is `https://weblog.yamanoku.app/edit/{id}` inside the heading beside the title. The stored body is unchanged.

Scenario: When a body line is only hyphens, the page shows a horizontal rule

- Given: A public article, diary, bookmark, and page each have a body that is a paragraph, a line of exactly three `-` characters, and another paragraph, with no blank line around that hyphen line. Another line is four hyphens with spaces at both ends. One quotation line is `>` followed by three hyphens.
- When: An unauthenticated client opens each view path.
- Then: Each response is 200 HTML. One `hr` sits between the two paragraphs. The four-hyphen line is also an `hr`. The quotation contains one `hr`. No `hr` is inside a `p`. The stored body still has the hyphen lines.

Scenario: When a line is not only hyphens, the page does not show a horizontal rule

- Given: A public article body contains `see --- this` on one line, a line of two hyphens, a line of only `***`, a list item whose text is `---`, a `---` used as a pipe-table separator, a `---` inside fenced code, and an inline `` `---` ``. A public note body is a line of exactly three hyphens.
- When: An unauthenticated client opens the article view path and the note's canonical URL.
- Then: The article response has no `hr`. `see --- this`, the two hyphens, and `***` stay characters. The list item's text is `---`. The pipe table stays a table. The fenced code and the inline code keep the hyphen characters. The note shows the hyphen line as text. The stored bodies stay unchanged.

Scenario: When ordered-list lines follow one another, the page shows one ordered list

- Given: A public article, diary, bookmark, and page each have this body, with no blank line between the items. The lines are `1. first`, `2. second`, two spaces then `1. nested`, `3. > quoted`, `4. ``` ` followed by `kept` and a closing fence, `5. <b>raw</b>`, and `6. code:js` followed by two spaces then `1. const n = 1;`.
- When: An unauthenticated client opens each view path.
- Then: Each response is 200 HTML. It has one `ol` and no `start` attribute. The items are in the written order. The second item contains one nested `ol` whose item text is `nested`. That nested `ol` has no `start` attribute. The item that starts with `>` is a `blockquote` inside its `li`, not another list. The fenced item is `pre` inside `code` inside that `li`, and the code text is `kept`. The `code:js` item is also `pre` inside `code` inside its `li`, the code text is `const n = 1;`, and the marker digits are not in the code. `<b>` is escaped text, not an element. No `li` has a `value` attribute. The markers `1.` and `2.` are not shown. The stored body is unchanged.

Scenario: When the first ordered item is not numbered 1, the list starts at that number

- Given: A public article body is `3. third`, `4. fourth`, two spaces then `8. inner`, a blank line, `0. zero`, a blank line, `01. padded`, a blank line, and `03. also`.
- When: An unauthenticated client opens that view path.
- Then: The first `ol` has `start="3"` and two items. The second item contains an `ol` with `start="8"`. The written `4` is not an attribute. No `li` has a `value` attribute. After the blank line, one `ol` has `start="0"` and one item. The next `ol` has no `start` attribute and its item text is `padded`. The last `ol` has `start="3"` and its item text is `also`. The stored body is unchanged.

Scenario: When a line is not an ordered-list marker, the page keeps that line as text

- Given: A public article body contains, each separated by a blank line, `1) item`, `1.item`, `1234567890. ten`, a line of one leading space then `1. odd`, a fenced block whose line is `1. kept`, and an inline `` `1. kept` ``.
- When: An unauthenticated client opens that view path.
- Then: None of those lines is an `ol`. The digits, the period, and the parenthesis stay characters. The fenced code and the inline code stay text. The stored body is unchanged.

Scenario: When a blank line or a bullet ends an ordered list, the page shows separate lists

- Given: A public article body is `1. one`, a blank line, `5. five`, `- bullet`, `2. after`, and `- parent` followed by two spaces then `1. child`. The blank line is only between `1. one` and `5. five`.
- When: An unauthenticated client opens that view path.
- Then: The lists are separate. The first `ol` has one item and no `start` attribute. The next `ol` has `start="5"` and one item. The next list is a `ul` whose item text is `bullet`. The next `ol` has `start="2"` and one item. The last list is a `ul` whose item text is `parent` and that item contains an `ol` whose item text is `child`. That nested `ol` has no `start` attribute. These are not one list. The stored body is unchanged.

Scenario: When the entry is a note, ordered-list lines stay text

- Given: A public note body is `1. first` and `2. second`.
- When: An unauthenticated client opens that note's canonical URL.
- Then: The response shows those lines as text. It has no `ol`. The stored body is unchanged.

### Share an entry page

As a reader, I want to share a public entry from its page so that I can send its title and URL to another app or copy its link.

**Acceptance criteria:**

Scenario: When the browser supports Web Share, the reader shares the current entry

- Given: The reader is viewing a public entry page.
- When: The reader activates the share button and the browser provides `navigator.share`.
- Then: The browser's native share UI receives the entry title and its canonical URL. A successful share and a user cancellation do not navigate away or change the page.

Scenario: When Web Share is unavailable, the reader copies the canonical URL

- Given: The reader is viewing a public entry page in a browser without `navigator.share`.
- When: The reader activates the share button.
- Then: The canonical URL is copied to the clipboard, and the page announces whether copying succeeded or failed.

Scenario: The share section appears only on an entry page

- Given: A public article, diary, note, bookmark, and page exist, as well as the home page and an empty title page.
- When: The reader opens each page.
- Then: Each public entry page has one share section after its entry content. The home page and empty title page do not have one.

Scenario: A dated diary shows its month calendar link above the sharing controls

- Given: A public diary has the real date title `2026-12-19`.
- When: An unauthenticated client opens its view path or canonical URL.
- Then: A date-navigation nav immediately before EntryShare contains one link to `/?month=2026-12`. It appears before the share heading and button, opens the home calendar, and does not change the diary.

Scenario: A non-date title or a non-diary page has no month calendar link

- Given: A public entry has a title that is not a real date, or the entry is not a diary.
- When: An unauthenticated client opens its page.
- Then: The date-navigation nav has no month calendar link.

Scenario: Show links for adjacent days that have public diaries

- Given: A public diary has the title `2026-12-19`, and public diaries also exist for `2026-12-18` and `2026-12-20`.
- When: An unauthenticated client opens the `2026-12-19` page.
- Then: Next to `カレンダーを見る`, `前日` links to `/2026-12-18` and `翌日` links to `/2026-12-20`.

Scenario: Hide an adjacent-day link when that date has no public diary

- Given: A dated public diary has no public diary on its previous day or next day.
- When: An unauthenticated client opens that diary page.
- Then: The corresponding `前日` or `翌日` link is absent. A link is still shown on the side where a public diary exists.

### Share an article page

As a reader, I want the public HTML of an article to name one image, so that a preview of that page can show it.

**Acceptance criteria:**

Scenario: When an article has a share image, the page names that image with a large card

- Given: A public article has a view path. One of its stored images is the share image. [Owner writing](../owner-writing/requirements.md) defines that mark.
- When: An unauthenticated client requests the view path and the canonical URL, and does not ask for Activity Streams.
- Then: Each response is 200 HTML. The head starts the share tags with `meta name="twitter:card"` and content `summary_large_image`. It also includes `meta property="og:title"` and `meta name="twitter:title"` with the document title, `meta property="og:type"` with content `article`, `meta property="og:url"` with `https://weblog.yamanoku.net/e/{id}`, and `meta property="og:image"` and `meta name="twitter:image"` with `https://weblog.yamanoku.net/note-images/{id}` for that image. `meta property="og:description"` and `meta name="twitter:description"` follow the description rule below and use the same content.

Scenario: When an article has no share image, the page names the default image with a summary card

- Given: A public article has a view path and no share image. It may still have other stored images.
- When: An unauthenticated client requests the view path and the canonical URL, and does not ask for Activity Streams.
- Then: Each response is 200 HTML. `twitter:card` has content `summary`. `og:image` and `twitter:image` are `https://weblog.yamanoku.net/default-og-image.png`. The title, type, url, and description tags match the article that has a share image.

Scenario: The description is the first 200 characters of the visible body

- Given: One public article's stored body renders to more than 200 Unicode scalar values of visible text. A second public article's visible text is shorter. A third public article has no visible text.
- When: An unauthenticated client requests each view path and does not ask for Activity Streams.
- Then: The long article's `og:description` and `twitter:description` are the first 200 Unicode scalar values of that visible text and add no ellipsis. The short article uses the whole visible text for both tags. The empty article omits both tags.

Scenario: Other public pages do not include the share tags

- Given: A public diary, a public note, a public bookmark, and a public page exist.
- When: An unauthenticated client requests each of those HTML pages.
- Then: Those responses do not include `twitter:card`, `og:image`, or `og:title`.

Scenario: The home page names the site image with a large card

- When: An unauthenticated client requests `GET /`. Another request is `GET /?month=2026-10`. A third request is `GET /?page=2`.
- Then: Each response is 200 HTML. The head starts the share tags with `meta name="twitter:card"` and content `summary_large_image`. It also includes `meta property="og:title"` and `meta name="twitter:title"` with the document title, `meta property="og:type"` with content `website`, and `meta property="og:image"` and `meta name="twitter:image"` with `https://weblog.yamanoku.net/og-image-weblog.png`. `og:url` is `https://weblog.yamanoku.net/` when the month is the current Tokyo month, and `https://weblog.yamanoku.net/?month=2026-10` for that October request. The head omits `og:description` and `twitter:description`. `GET /?month=2026-13` stays plain text `invalid_month` and does not include those tags.

Scenario: The home share image is the shipped PNG

- When: A client requests `https://weblog.yamanoku.net/og-image-weblog.png`.
- Then: The response is 200 and the body is the PNG shipped as `public/og-image-weblog.png`.

Scenario: A draft article shows the share tags only to the owner

- Given: An article is draft. It may have a share image.
- When: The verified owner requests its canonical URL and does not ask for Activity Streams. An unverified client requests that URL and the view path.
- Then: The owner's response includes the same tags as a public article. A stored share image uses that image's URL. No share image uses the default image. The unverified response matches a missing entry and does not include those tags.

Scenario: The default share image is the shipped PNG

- When: A client requests `https://weblog.yamanoku.net/default-og-image.png`.
- Then: The response is 200 and the body is the PNG shipped as `public/default-og-image.png`.

### Read the notes connected to a note

As an unauthenticated reader, I want the canonical page of a note to list that note and the owner's replies together, oldest first, so that I can read the connected posts in one place.

**Acceptance criteria:**

Scenario: When a note has no reply, the canonical page shows that note

- Given: A public note does not reply to another note. No public note replies in its thread. One public article exists.
- When: An unauthenticated client requests the note's canonical URL and does not ask for Activity Streams.
- Then: The response is 200 HTML and includes that note's body. It does not include the article's body. It does not include a reply field.

Scenario: When any note in a thread is opened, the same posts appear oldest first

- Given: Public note A does not reply to another note. Public note B replies to A. Public note C replies to B. One public article exists.
- When: An unauthenticated client requests the canonical URL of A, of B, and of C, and does not ask for Activity Streams.
- Then: Each response is 200 HTML. Each includes the bodies of A, B, and C. The order is created time ascending, then the immutable id ascending. B shows that it replies to A. C shows that it replies to B. A shows no reply target. The article body is absent. B and C are absent from GET `/` and from the note feed.

Scenario: When one note in the thread was deleted, the remaining notes stay together

- Given: Public note A does not reply to another note. Public note B replies to A. Public note C replies to B. B was deleted and has no delivered record.
- When: An unauthenticated client requests the canonical URL of C and does not ask for Activity Streams.
- Then: The response is 200 HTML. It includes the bodies of A and C. It does not include B's body. C shows no reply target. The canonical URL of B is 404.

Scenario: When the first note was deleted, a remaining reply stays on its canonical page

- Given: Public note A does not reply to another note. Public note B replies to A. A was deleted and has no delivered record.
- When: An unauthenticated client requests the canonical URL of B and does not ask for Activity Streams.
- Then: The response is 200 HTML and includes B's body. It does not include A's body. B shows no reply target. The canonical URL of A is 404.

Scenario: When the entry is not a note, the page does not list a note thread

- Given: A public article exists. A public note replies to another public note.
- When: An unauthenticated client requests the article's canonical URL and does not ask for Activity Streams.
- Then: The response is 200 HTML for that article. It does not include the note bodies.

Scenario: When the entry is a draft, the response matches a missing entry

- Given: An entry is draft. It may have a view path.
- When: An unauthenticated client requests its canonical URL or its view path.
- Then: The response matches a missing entry. It does not include the draft body. It does not say that the entry is a draft.

Scenario: When the owner opens a draft canonical URL, the page shows the draft

- Given: The request is verified as the owner. One entry is draft.
- When: The owner requests its canonical URL and does not ask for Activity Streams. An unverified client requests the same URL and the view path.
- Then: The owner's response is 200 HTML. It includes the body and says the entry is a draft. The unverified response matches a missing entry and does not say that the entry is a draft. The view path does not include the draft body.

Scenario: When a delivered entry was deleted, the HTML does not include the deleted body

- Given: The entry was delivered and then deleted. Owner writing defines the 410 response.
- When: An unauthenticated client requests the canonical URL and does not ask for Activity Streams.
- Then: The response is 410. It does not include the deleted body.

Scenario: When a bookmark is public, the HTML includes its external URL beside the title

- Given: A public bookmark has an external URL that is not a YouTube, Spotify, or Speaker Deck media URL from the later rules. The body may also mention other URLs. A public article exists.
- When: An unauthenticated client requests the bookmark's view path and its canonical URL, and does not ask for Activity Streams. The client also requests the article's view path.
- Then: On the bookmark's view path and canonical URL, the HTML shows that URL beside the title. When the URL starts with `http://` or `https://`, it is an external link whose text is the URL. Any other non-empty value is text, and it is not a link. The title text stays the stored title. The stored body is unchanged. The article page does not show a bookmark URL.

Scenario: When a body link is a YouTube or Spotify URL, the page shows an embed

- Given: A public article, bookmark, or page contains a Markdown link, or a bare `http` or `https` URL, for a YouTube video, short, live video, or playlist, or for a Spotify track, album, playlist, episode, show, or artist. The same URL also appears in fenced code. A public note contains that URL in its body.
- When: An unauthenticated client requests each entry's HTML.
- Then: The article, bookmark, or page shows an iframe for that media. A YouTube frame uses `https://www.youtube-nocookie.com`. A Spotify frame uses `https://open.spotify.com`. The stored body is unchanged. The fenced code stays text. The note shows the stored text and does not show an iframe.

Scenario: When a bookmark URL is a YouTube or Spotify URL, the page shows that embed in the article

- Given: A public bookmark's external URL is one of those media URLs. The bookmark also has a view path.
- When: An unauthenticated client requests the bookmark's view path and its canonical URL.
- Then: The article shows that embed after the heading. The heading does not contain the iframe. The page does not show an anchor whose text is the URL. The stored bookmark URL is unchanged.

Scenario: When a body link is a Speaker Deck URL, the page shows an embed

- Given: A public article, bookmark, or page contains a Markdown link, or a bare `http` or `https` URL, for `https://speakerdeck.com/{user}/{slug}`. One of those URLs has `?slide=` and a positive integer. The same URL also appears in fenced code. A public note contains that URL. Speaker Deck names a player for the deck.
- When: An unauthenticated client requests each entry's HTML.
- Then: The article, bookmark, or page shows an iframe whose src is `https://speakerdeck.com/player/` plus the player id Speaker Deck named. The positive `slide` value is on that src. The stored body is unchanged. The fenced code stays text. The note shows the stored text and does not show an iframe. The iframe title is the link text when that text is not itself a URL, and otherwise `Speaker Deck`.

Scenario: When Speaker Deck does not name a player, the deck URL stays a link

- Given: A public page contains a Speaker Deck deck URL. Speaker Deck does not name a player for it.
- When: An unauthenticated client requests that page's HTML.
- Then: The response is 200. That URL is an anchor. The page does not show an iframe for it. The stored body is unchanged.

Scenario: When a bookmark URL is a Speaker Deck URL, the page shows that embed in the article

- Given: A public bookmark's external URL is a Speaker Deck deck URL. Speaker Deck names a player for it. The bookmark also has a view path.
- When: An unauthenticated client requests the bookmark's view path and its canonical URL.
- Then: The article shows that embed after the heading. The heading does not contain the iframe. The page does not show an anchor whose text is the URL. The stored bookmark URL is unchanged.

Scenario: When a bare URL is an X post and the entry was created on or after 2026-11-27 in Tokyo, the page shows an embed

- Given: A public article, diary, bookmark, or page has `created_at` `2026-11-26T15:00:00.000Z`, which is 2026-11-27 00:00 in Tokyo. Its body contains a Markdown link and a bare `http` or `https` URL for one post at `https://x.com/{user}/status/{id}`, `https://twitter.com/{user}/status/{id}`, `https://twitter.com/{user}/statuses/{id}`, or `https://x.com/i/web/status/{id}`. `www` and `mobile` hosts count. One link's text is not a URL. The same post URL also appears in fenced code and in inline code. A public note created at that time contains that URL. A public page created at `2026-11-26T14:59:59.999Z`, which is still 2026-11-26 in Tokyo, contains the same post URL as a Markdown link and as a bare URL. None of these titles is a calendar date on or after `2026-12-01`.
- When: An unauthenticated client requests each entry's HTML.
- Then: The article, diary, bookmark, or page created on 2026-11-27 shows an `iframe` with class `twitter-embed` for the bare URL. Its `src` is `https://platform.twitter.com/embed/Tweet.html?id={id}&dnt=true&lang=ja&theme=light`. The frame has no `srcdoc` and no `sandbox`. The page does not load `https://platform.x.com/widgets.js` and does not show a `blockquote` of class `twitter-tweet`. The iframe is not inside a `p`. The page does not add an empty paragraph before or after it. X's page in the frame shows the post. That page reports its height to the parent, and the parent sets that height. The written URL, its user name, and its query are not copied into the frame's `src`. The Markdown link stays an anchor. The iframe title is `X`. The stored body is unchanged. The fenced code and the inline code stay text. The note shows the stored text and does not show the iframe. The page created on 2026-11-26 keeps the Markdown link as an anchor and the bare URL as text. That page does not show the iframe.

Scenario: When an X URL is not a post, it stays a link

- Given: A public page was created on 2026-11-27 in Tokyo. Its body contains a Markdown link to `https://x.com/yamanoku` and a Markdown link to `https://twitter.com/intent/tweet`.
- When: An unauthenticated client requests that page's HTML.
- Then: Both URLs are anchors. The page does not show an iframe for them. The stored body is unchanged.

Scenario: When a bookmark URL is an X post, the embed follows the entry's creation date

- Given: One public bookmark was created at `2026-11-26T15:00:00.000Z`. Its external URL is `https://twitter.com/yamanoku/status/20`. Another public bookmark was created at `2026-11-26T14:59:59.999Z` and has the same external URL. Both have a view path. Neither title is a calendar date on or after `2026-12-01`.
- When: An unauthenticated client requests each bookmark's view path and its canonical URL.
- Then: The later bookmark shows that embed after the heading. The heading does not contain the iframe. That page does not show an anchor whose text is the URL. The earlier bookmark shows the URL as an anchor beside the title and does not show an iframe. Both stored bookmark URLs are unchanged.

Scenario: When the title is a calendar date on or after 2026-12-01, an X post embeds even if the entry was created earlier

- Given: A public diary is titled `2026-12-05`. Its `created_at` is `2026-11-26T01:11:42.334Z`, which is 2026-11-26 in Tokyo. Its body contains a bare `https://x.com/{user}/status/{id}`. A public diary titled `2026-12-01` has no `created_at` and contains the same bare URL. A public page titled `2026-11-30` has that same `created_at` and contains the URL as a Markdown link and as a bare URL. A public page titled `2026-12-32` has that same `created_at` and the same bare URL. A public note titled `2026-12-05` has that same `created_at` and contains the URL. A public bookmark titled `2026-12-05` was created at that same instant. Its external URL is `https://twitter.com/yamanoku/status/20`, and it has a view path. Another public bookmark titled `2026-11-30` has the same `created_at`, the same external URL, and a view path.
- When: An unauthenticated client requests each entry's HTML.
- Then: The diaries titled `2026-12-05` and `2026-12-01` show the same `twitter-embed` iframe as an entry created on 2026-11-27. The bookmark titled `2026-12-05` shows that embed after the heading, and the heading does not contain the iframe. The page titled `2026-11-30` keeps the Markdown link as an anchor and the bare URL as text, and does not show the iframe. The page titled `2026-12-32` does the same, because that title is not a calendar date. The bookmark titled `2026-11-30` shows the URL as an anchor beside the title and does not show an iframe. The note shows the stored text and does not show the iframe. The stored bodies and bookmark URLs are unchanged.

Scenario: When a link href is http or https, its underline is dotted and its background is yellow

- Given: Public HTML has an anchor whose href is `https://example.com/a` and an anchor whose href is a path on this host. Another anchor has the href `HTTPS://example.com/b` and contains an image. Another anchor has the href `https://weblog.yamanoku.app/edit/a`. Another has the href `https://weblog.yamanoku.app.example/a`.
- When: An unauthenticated client opens that public HTML.
- Then: The underline of `https://example.com/a` is dotted, and its background is yellow. The path anchor's underline is solid, and it has no yellow background. Both keep the link text color they already had. `https://example.com/a` does not open a new browsing context. The href and the visible text stay unchanged. `HTTPS://example.com/b` has no underline, its background is yellow, and a dotted line surrounds its image. An anchor that contains a video is the same. An anchor that contains an audio element is the same. `https://weblog.yamanoku.app/edit/a` has a solid underline and no yellow background, including while focused or pressed. `https://weblog.yamanoku.app.example/a` is dotted and yellow, the same as `https://example.com/a`. The feed HTML fragment and the stored body stay unchanged.

### Read a note image

As an unauthenticated reader, I want the one image on a public note so that I can see it with that note. The image is not a Gyazo archive object. Owner writing decides when a note has that image.

**Acceptance criteria:**

Scenario: When a public note has an image, the page shows it under the body

- Given: One public note has a body and one image. Another public note has a body and no image.
- When: An unauthenticated client opens GET `/` and the canonical URL of each note, and does not ask for Activity Streams.
- Then: The note with an image includes its body and one image under that body. The image refers to this host at `/note-images/{id}` for that note. The image alt is the alternative text stored with that note. The note without an image includes no such image. The stored body does not contain that URL or that text.

Scenario: When the image URL is requested, the host returns the bytes

- Given: That note is public and the bytes are stored.
- When: An unauthenticated client requests `GET /note-images/{id}`.
- Then: The response is those bytes. The content type is `image/jpeg`, `image/png`, `image/gif`, or `image/webp`. The host does not list a bucket.

Scenario: When the entry is missing or not public, the image URL returns no bytes

- Given: The id is missing, the entry is missing or not public, or the entry has no image. A public note, article, bookmark, or page that stores the image is not this case.
- When: An unauthenticated client requests that image URL.
- Then: The response is 404 and includes no image bytes.

Scenario: When a public page stores an image, the image URL returns the bytes

- Given: One public page stores an image.
- When: An unauthenticated client requests `GET /note-images/{id}` for that image.
- Then: The response is those bytes. The page HTML does not list the image under the body. The image appears only where the stored Markdown places it.

### Open a dated diary from the month calendar

As an unauthenticated reader, I want the home page to show one month of dates so that I can open that day's diary.

**Acceptance criteria:**

Scenario: When the query is absent, the page shows the current month in Tokyo

- Given: Today's date in Tokyo is 2026-11-26. One public diary is titled `2026-11-26` and has a view path. Another public diary is titled `2026-11-01` and has a view path. A public article, a public note that is not a reply, a public bookmark, a public diary whose title is not a date, and a public page also exist. A draft diary is titled `2026-11-20`. A public article is titled `2026-11-21`. A public diary is titled `2026-11-22` and has no view path.
- When: An unauthenticated client requests `GET /`.
- Then: The response is 200 HTML. The month shown is November 2026, and the page lists every date from the first through the last day of that month. It marks the 26th as today. The dates `2026-11-26` and `2026-11-01` are links to those diaries' view paths. The 22nd and every other date are not links. The page does not show the body or title of the article, note, bookmark, non-date diary, page, or draft. It does not show a card grid. Dates outside the month are not links.

Scenario: When the reader moves to another month, a month with no diary is still shown

- Given: Today's date in Tokyo is 2026-11-26. No public diary is titled with a date in October 2026.
- When: An unauthenticated client requests `GET /?month=2026-10`.
- Then: The response is 200. The month shown is October 2026. No date in that month is a link. The HTML includes a link to September 2026 with the text `前の月` and a link to November 2026 with the text `次の月`. The November link target is `/`. The September link target is `/?month=2026-09`.

Scenario: When the month query is the current Tokyo month, the page matches GET /

- Given: Today's date in Tokyo is 2026-11-26.
- When: An unauthenticated client requests `GET /?month=2026-11`.
- Then: The response is 200. The month and the linked dates match `GET /`.

Scenario: When month is not a calendar month, the response is 400

- Given: One public diary exists.
- When: An unauthenticated client requests `GET /?month=2026-13`, `GET /?month=2026-1`, or `GET /?month=2026-11-26`.
- Then: The response is 400. The body is `invalid_month`. The response is not a calendar.

Scenario: When a page query is present, the calendar ignores it

- Given: Today's date in Tokyo is 2026-11-26. Twenty-five deliverable entries exist.
- When: An unauthenticated client requests `GET /?page=2`, `GET /?page=0`, or `GET /?page=2a`. Another request is `GET /?month=2020-01&page=2`.
- Then: Each response that has only `page` is 200 and shows the same month as `GET /`. It does not list items from the thirteenth onward. The body is not `invalid_page`. The response that has both `month` and `page` is 200 and shows January 2020.

### Tell an anniversary on the month calendar

As an unauthenticated reader, I want the home month calendar to mark each anniversary, so that I can tell that the day is an anniversary. A yearly item repeats. An item with a start year repeats in that year and later, and does not match an earlier year. An item with a year appears once. An item with both a year and a start year does not match. The cell shows an emoji, not the name text. The spoken name stays the name.

**Acceptance criteria:**

Scenario: When the list has that month and day, the cell shows the emoji every year

- Given: Today's date in Tokyo is 2026-11-26. The anniversary list has 「誕生日」 on October 30 with the emoji 🎂 and the start year 1989, 「記念」 on the same day with the emoji 🎉, an October 30 item whose name is only whitespace, and an October 30 item 「空」 whose emoji is only whitespace.
- When: An unauthenticated client requests `GET /?month=2026-10`.
- Then: The cell for the 30th shows the day number and the emoji 🎂🎉. It does not show the name text. That cell's accessible name is `2026年10月30日、誕生日、記念`. The cell for the 1st shows no emoji. Whether a diary exists still decides whether the day is a link.

Scenario: When the year has no such day, the emoji is absent

- Given: Today's date in Tokyo is 2026-11-26. The anniversary list has 「うるう」 on February 29 with the emoji 🌙. 2026 is not a leap year.
- When: An unauthenticated client requests `GET /?month=2026-02`.
- Then: February has no cell for the 29th. That emoji is absent.

Scenario: When a leap year has that day, the cell shows the emoji

- Given: The anniversary list has 「うるう」 on February 29 with the emoji 🌙. 2024 is a leap year.
- When: An unauthenticated client requests `GET /?month=2024-02`.
- Then: The cell for the 29th shows the day number and the emoji 🌙. It does not show the name 「うるう」.

Scenario: When an item has a year, that year shows its emoji with any yearly emoji

- Given: The anniversary list has 「迎え入れた日」 on 2019-04-03 with the emoji 🚪, 「記念」 on April 3 with no year and the emoji 🎉, and a 2019-04-03 item whose name is only whitespace.
- When: An unauthenticated client requests `GET /?month=2019-04`.
- Then: The cell for the 3rd shows the day number and the emoji 🚪🎉. It does not show the name text. That cell's accessible name is `2019年4月3日、迎え入れた日、記念`. The cell does not show the year or a count of years.

Scenario: When an item has a year, another year omits that emoji

- Given: The anniversary list is the one in the previous scenario.
- When: An unauthenticated client requests `GET /?month=2020-04`.
- Then: The cell for the 3rd shows the day number and the emoji 🎉. The name 「迎え入れた日」 is absent. That cell's accessible name is `2020年4月3日、記念`.

Scenario: When the displayed year is before the start year, that emoji is absent

- Given: Today's date in Tokyo is 2026-11-26. The anniversary list has 「誕生日」 on October 30 with the emoji 🎂 and the start year 1989, and 「記念」 on the same day with the emoji 🎉 and neither a year nor a start year.
- When: An unauthenticated client requests `GET /?month=1988-10`.
- Then: The cell for the 30th shows the day number and the emoji 🎉. 🎂 is absent. The name 「誕生日」 is absent. That cell's accessible name is `1988年10月30日、記念`.

Scenario: When the displayed year is the start year or later, the cell shows that emoji

- Given: The anniversary list is the one in the previous scenario.
- When: An unauthenticated client requests `GET /?month=1989-10`.
- Then: The cell for the 30th shows the day number and the emoji 🎂🎉. That cell's accessible name is `1989年10月30日、誕生日、記念`. The cell does not show the year or a count of years.

Scenario: When an item has both a year and a start year, it does not match

- Given: The anniversary list has 「両方」 on October 30 with the emoji 🎈. Its year is 1989, and its start year is also 1989.
- When: An unauthenticated client requests `GET /?month=1989-10` and `GET /?month=2026-10`.
- Then: Neither cell for the 30th shows 🎈. The name 「両方」 is absent.

### Open the same day's writing under a dated diary

As an unauthenticated reader, I want to open the article or bookmark written on a diary's date from below that diary, so that I can move between the diary and the other public entries from that day.

**Acceptance criteria:**

Scenario: When a public entry's creation date in Tokyo matches the diary title, the diary page lists it below the body

- Given: A public diary is titled `2026-11-26` and has a view path. Public article A has `created_at` `2026-11-25T15:00:00.000Z`, which is 2026-11-26 00:00 in Tokyo. Public bookmark C has a non-empty title and a view path, and its `created_at` is `2026-11-26T03:00:00.000Z`. Public note B is not a reply to another note, has no view path, and its `created_at` is `2026-11-26T14:59:59.999Z`, which is 2026-11-26 23:59:59.999 in Tokyo. Public article D has `created_at` `2026-11-26T15:00:00.000Z`, which is 2026-11-27 00:00 in Tokyo.
- When: An unauthenticated client requests that diary's view path and its canonical URL.
- Then: Both responses are 200. After the diary body, the heading is `当日書いたコンテンツ`. The links under it are A, then C. An equal creation time is ordered by the immutable id ascending. The links for A and C are their view paths. Each link's text is that entry's non-empty title. B and D are absent. C's link is not the bookmark's external URL.

Scenario: When a same-day entry has an empty title, the link text is the canonical URL

- Given: A public diary is titled `2026-11-26`. A public article's title is empty. The Tokyo date of its `created_at` is 2026-11-26.
- When: An unauthenticated client requests that diary's view path.
- Then: The same-day link's text is that article's canonical URL. The link target is the path of that canonical URL.

Scenario: When a public note was created that day, the diary page omits it

- Given: A public diary is titled `2026-11-26`. A public note is not a reply. The Tokyo date of its `created_at` is 2026-11-26. No public article or bookmark was created that day.
- When: An unauthenticated client requests that diary's view path.
- Then: The response is 200 and includes the diary body. The heading `当日書いたコンテンツ` is absent. The note is absent.

Scenario: When a same-day article was brought in from Cosense, the diary page omits it

- Given: A public diary is titled `2026-11-26` and has a view path. Public article A stores a Cosense page ID, and the Tokyo date of its `created_at` is 2026-11-26. Public article B does not store a Cosense page ID, and the Tokyo date of its `created_at` is 2026-11-26.
- When: An unauthenticated client requests that diary's view path and its canonical URL.
- Then: Both responses are 200. The heading `当日書いたコンテンツ` lists B and does not list A.

Scenario: When the only same-day rows are a reply, a draft, another diary, or a page, the heading is absent

- Given: A public diary is titled `2026-11-26`. Each of the following has a Tokyo creation date of 2026-11-26: a public note that replies to another note, a draft article, a public diary whose title is not a date, and a public page. No public article or bookmark was created that day.
- When: An unauthenticated client requests that dated diary's view path.
- Then: The response is 200 and includes the diary body. The heading `当日書いたコンテンツ` is absent. The reply, the draft, the other diary, and the page are absent.

Scenario: When the diary title is not a date, the page omits the same-day list

- Given: A public diary's title is not a date. A public article's Tokyo creation date matches the Tokyo date of that diary's `created_at`.
- When: An unauthenticated client requests that diary's view path.
- Then: The response is 200 and includes the diary body. The heading `当日書いたコンテンツ` is absent.

Scenario: When the owner opens a draft diary whose title is a date, the page lists the public entries from that day

- Given: The request is verified as the owner. The diary is a draft titled `2026-11-26`. A public article's Tokyo creation date is 2026-11-26.
- When: The owner requests that canonical URL without asking for Activity Streams. An unverified client requests the same URL.
- Then: The owner's response is 200. It includes the draft body, says the entry is a draft, and includes the heading `当日書いたコンテンツ` plus a link to that article. The unverified response matches a missing entry and omits that list.

### Read the human-readable feeds

As an unauthenticated reader, I want to read a feed of deliverable entries so that I can follow new articles, short posts, and bookmarks.

**Acceptance criteria:**

Scenario: When deliverable entries exist, the first feed page lists ten of them

- Given: More than ten deliverable entries exist. A page is public and is not deliverable.
- When: An unauthenticated client requests `GET /feed.xml` or `GET /feed.json`.
- Then: Each response lists ten deliverable entries. Order is `updatedAt` descending, then the immutable id descending. A public page is absent. Each item includes the full body. The item id is the canonical URL. The feeds are not divided by date.

Scenario: When more than ten deliverable entries exist, the response offers the next page

- Given: Eleven deliverable entries exist.
- When: An unauthenticated client requests the first feed page.
- Then: The response includes the URL of the next page. That page contains the remaining entry and no URL for a further page.

Scenario: When no deliverable entry exists, the feed is an empty success

- Given: No deliverable entry exists.
- When: An unauthenticated client requests `GET /feed.xml` or `GET /feed.json`.
- Then: The response is 200. It has no items. The response is not 404.

Scenario: When the reader asks for one kind, the Atom feed contains only that kind

- Given: Deliverable articles, notes, and bookmarks exist.
- When: An unauthenticated client requests `GET /feed/articles.xml`, `GET /feed/notes.xml`, or `GET /feed/bookmarks.xml`.
- Then: Each feed contains only that kind, with the same page size and order as `GET /feed.xml`.

Scenario: The HTML feed breadcrumb navigates to the home page

- Given: A reader is on the feed page.
- When: The reader selects `トップ` in the breadcrumb.
- Then: The browser navigates to the home page `/`.

Scenario: The HTML feed shows at most ten cards ordered by update time

- Given: At least eleven public deliverable entries exist, along with a public page and a reply.
- When: An unauthenticated reader opens `GET /feed`.
- Then: The 200 HTML response shows only the first ten deliverable entries as cards, ordered by `updated_at` descending and then id descending. It omits public pages, replies, and drafts. Each card is a single link to its entry and contains its title and an excerpt of at most 100 body characters. A bookmark card shows its saved external URL as text, not as a second link. Hovering a card changes its border to the active key color. When more entries remain, it includes a link to the next page. The first page has no previous-page link.

Scenario: The HTML feed uses a cursor to show the next ten entries

- Given: At least eleven deliverable entries exist and the first page has a next-page link.
- When: The reader follows that link.
- Then: The page uses `before` and `before_id` to show entries after the first page without duplicates. It includes a next-page link only when more entries remain, and a previous-page link when newer entries exist. Following that link shows the immediately preceding ten entries. The first page has no previous-page link.

Scenario: An invalid HTML feed cursor does not return a list

- Given: The `before` / `before_id` or `after` / `after_id` pair is incomplete, both pairs are present, or a value does not meet the cursor format.
- When: An unauthenticated reader requests `GET /feed`.
- Then: The response is 400 `invalid_cursor` and does not display an HTML list.

Scenario: An HTML feed with no entries shows an empty list

- Given: No deliverable entries exist.
- When: An unauthenticated reader requests `GET /feed`.
- Then: The response is 200 HTML with no cards or previous- or next-page link.

Scenario: When the HTML feed has no kind query, it offers one control per kind and marks すべて current

- Given: Public deliverable entries exist, and a public page exists.
- When: An unauthenticated reader opens `GET /feed` with no `kind` query.
- Then: The response is 200 HTML. The list still omits the public page. The controls are `すべて`, `日報`, `記事`, `ブックマーク`, and `ノート`, in that order. `すべて` is current, and its target is `/feed` with no `kind` query. Each other control's target is `/feed` with one `kind` value: `diary`, `article`, `bookmark`, or `note`. None of those targets includes a cursor. There is no control for page.

Scenario: When the reader selects one deliverable kind, the HTML feed lists only that kind

- Given: Public deliverable diaries, articles, notes, and bookmarks exist, along with a public page and a reply.
- When: An unauthenticated reader opens `GET /feed?kind=diary`, `GET /feed?kind=article`, `GET /feed?kind=note`, or `GET /feed?kind=bookmark`.
- Then: Each response is 200 HTML. It lists only that kind, at most ten cards, ordered by `updated_at` descending and then id descending. A reply is absent from the note list. A public page is absent from these four lists. Each card follows the unfiltered HTML feed's card rules. The selected control is current. The other controls are present and are not current. A pagination link, when present, keeps that `kind` value. The first page has no previous-page link.

Scenario: When the reader selects すべて, the HTML feed returns to the unfiltered list

- Given: The reader is on `GET /feed?kind=diary`.
- When: The reader selects `すべて`.
- Then: The browser opens `GET /feed` with no `kind` query. The list matches the unfiltered HTML feed, so a public page is absent. `すべて` is current.

Scenario: When a selected kind has more than ten entries, the next page stays inside that kind

- Given: At least eleven public diaries exist, and public entries of other kinds exist.
- When: The reader opens `GET /feed?kind=diary`, follows the next-page link, and then follows the previous-page link.
- Then: Both pages contain only diaries. The next page does not repeat a diary from the first page. The previous page shows the first ten diaries and has no previous-page link. Each of those URLs includes `kind=diary`.

Scenario: When the reader selects a kind from a later page, the HTML feed opens the first page of that kind

- Given: The reader is on a later page of `GET /feed?kind=diary`.
- When: The reader selects `記事`.
- Then: The browser opens `GET /feed?kind=article` with no cursor. The list is the first page of public deliverable articles.

Scenario: When the selected kind has no entries, the HTML feed shows an empty list and keeps the controls

- Given: No public diary exists. Other public deliverable entries exist.
- When: An unauthenticated reader opens `GET /feed?kind=diary`.
- Then: The response is 200 HTML. It shows no cards and no previous- or next-page link. It shows `公開エントリはありません。` The kind controls remain, and `日報` is current. The link `カレンダービューに切り替える` remains.

Scenario: When kind is not one allowed value, the HTML feed shows the same empty list

- Given: Public deliverable entries exist.
- When: An unauthenticated reader requests `GET /feed` with a `kind` value that is not exactly one of `diary`, `article`, `bookmark`, and `note`. This includes `page`, an empty value, a different spelling, and more than one `kind` value.
- Then: The response is 200 HTML. It shows no cards and no previous- or next-page link. It shows `公開エントリはありません。` The kind controls remain, and none of them is current. The response is not 400.

Scenario: An invalid HTML feed cursor is still refused when a kind is present

- Given: The cursor pair is invalid. `kind` may be `diary` or an unknown value.
- When: An unauthenticated reader requests `GET /feed`.
- Then: The response is 400 `invalid_cursor` and does not display an HTML list. The kind controls are absent.

Scenario: Atom and JSON Feed ignore the HTML kind query

- Given: Deliverable entries of several kinds exist, and a public page exists.
- When: An unauthenticated client requests `GET /feed.xml`, `GET /feed.json`, `GET /feed/articles.xml`, `GET /feed/notes.xml`, or `GET /feed/bookmarks.xml`, including when `kind` is present.
- Then: Each response matches the existing feed for that path. A public page is absent. The HTML kind controls are absent.

### See related pages

As an unauthenticated reader, I want each entry to list the public entries that link with it so that I can move between those pages by title.

**Acceptance criteria:**

Scenario: When public entries link to each other, each page lists the other as a related page

- Given: Public page Alpha has view path `Alpha`. Its body contains `[Beta](/Beta)` and then `[Gamma](/Gamma)`. Public page Beta has view path `Beta` and its body contains `[Alpha](/Alpha)`. Public page Gamma has view path `Gamma` and does not link to Alpha. Public page Delta has view path `Delta`, its body contains `[Alpha](/Alpha)`, and its `updated_at` is later than public page Epsilon. Epsilon has view path `Epsilon` and its body contains `[Alpha](/Alpha)`. Alpha's body also repeats the link to Beta.
- When: An unauthenticated client requests Alpha's view path and Alpha's canonical URL, and also requests Beta's view path.
- Then: Each Alpha response is 200 HTML. After the body, the heading is `関連ページ`. The links under it are Beta, then Gamma, then Delta, then Epsilon. Each link's text is that entry's current title. Each href is that entry's view path. Beta appears once. Alpha does not list itself. Beta's response lists Alpha. The stored bodies stay unchanged. A bookmark in this list links to its view path or canonical URL, not to its external URL.

Scenario: A link that is not a created public page is omitted

- Given: Public page Host links to a title that has no public entry, to an `https` URL, to its own title, and to a draft. A fenced code block, an inline code span, and a pipe table in Host's body each contain a path link to a different public page. No other page links to Host.
- When: An unauthenticated client requests Host's view path.
- Then: The response does not include the heading `関連ページ`. It does not include the draft body. It does not create an entry.

Scenario: A renamed public page is listed under its current title

- Given: A public page's current title is `New` and it records the past title `Old`. Another public page's body contains `[Old](/Old)`.
- When: An unauthenticated client requests that other page's view path.
- Then: The related-pages list includes one link whose text is `New` and whose href is `New`'s view path.

Scenario: The home page and the feeds omit the related-pages list

- Given: Two public entries link to each other.
- When: An unauthenticated client requests `GET /`, `GET /feed.xml`, and `GET /feed.json`.
- Then: Those responses do not include the heading `関連ページ`.

Scenario: When there are 10 or fewer related pages, every link is visible and there is no button to reveal more

- Given: Public page Host has 10 related pages in a fixed order.
- When: An unauthenticated client requests Host's view path.
- Then: The response is 200 HTML. Under the heading `関連ページ`, those 10 links appear in that order. All of them are visible. There is no button whose text starts with `残り` and ends with `件を表示`.

Scenario: When there are 11 or more related pages, the first 10 are visible and one button reveals the rest

- Given: Public page Host has 12 related pages, ordered 1 through 12.
- When: An unauthenticated client requests Host's view path, and the reader activates the button that reveals the rest once.
- Then: The first HTML is 200. Under the heading `関連ページ`, the first 10 links are elements, in that order. The 11th and the 12th are not elements in that HTML. The button text is `残り2件を表示`. After the activation, all 12 links are elements, in that order, and all of them are visible. Activating that button again does not remove the 11th or the 12th. The button remains. The order does not change. Find-in-page does not reveal a link that is not an element. When the page script does not run, the first HTML stays as it was: the 11th and the 12th are absent, and the button remains.

### Walk titles

As an unauthenticated reader, I want to open a title that has no entry yet so that public pages form a link graph.

**Acceptance criteria:**

Scenario: When a title has no public entry and has a public inbound edge, the host returns an empty page

- Given: No public entry has the title. A public entry has an inbound edge to that title. A draft with that title may exist.
- When: An unauthenticated client requests that title path.
- Then: The response is 200. It includes a breadcrumb from `トップ` to the requested title, with the requested title marked as the current page. It includes the title and the current titles of the public sources. It does not include a draft body. It does not create an entry.

Scenario: When a title has no public entry and no public inbound edge, the host returns an empty page

- Given: No public entry has the title. No public inbound edge points at the title.
- When: An unauthenticated client requests that title path.
- Then: The response is 200 HTML and includes a breadcrumb from `トップ` to the requested title, with the requested title marked as the current page. It shows the title. It has no source list, includes no draft body, and creates no entry.

Scenario: The public host omits a create link from the first HTML of a missing title

- Given: No public entry has the title `ぼくのなつやすみ`.
- When: A caller opens that title path on the public host, with or without an admin cookie.
- Then: The first HTML omits the `作成` link. It stores no entry. The page script shows that link only after the write host says the browser is the owner, as [Write host](../write-host/requirements.md) states. The local dev server still includes that link for the owner in the first HTML.

### Read a Gyazo image

As an unauthenticated reader, I want public HTML to refer to this host for a Gyazo image so that the bytes can be read from the existing archive without changing the stored body.

**Acceptance criteria:**

Scenario: When the index has the image id and extension, the host returns the bytes

- Given: The index has one object key for that image id and extension. The bucket already stores the object.
- When: An unauthenticated client requests `GET /gyazo/{imageId}.{extension}`.
- Then: The response is the object's bytes. The host does not list the bucket. The stored entry body stays the original Gyazo URL. This response counts as one Worker request.

Scenario: When the index has no such object, the response is 404

- Given: The index has no object key for that image id and extension.
- When: An unauthenticated client requests that image URL.
- Then: The response is 404. It includes no image bytes. The host does not list the bucket.

Scenario: When the written URL identifies one object, public HTML refers to this host

- Given: A public body contains a `i.gyazo.com` or `gyazo.com` URL. The index can select one extension for that image id.
- When: An unauthenticated client requests the entry HTML.
- Then: The HTML refers to `https://weblog.yamanoku.net/gyazo/{imageId}.{extension}`. The stored body still contains the original URL.

Scenario: When one bracket holds a Gyazo URL and another URL, the image links there

- Given: A public body contains a bracket whose text is only a Gyazo URL and one other `http` or `https` URL. The index can select one image or video extension for that image id.
- When: An unauthenticated client requests the entry HTML.
- Then: The HTML shows that image or video inside a link to the other URL. The image alt is the original Gyazo URL. The stored body still contains the original bracket.

Scenario: When that bracket does not identify one image or video, both URLs are links

- Given: A public body contains that same bracket. The index cannot select one image or video extension for that image id.
- When: An unauthenticated client requests the entry HTML.
- Then: The HTML shows no image and no video for that bracket. Both URLs are links. A Gyazo URL with one non-image extension links to this host. Any other Gyazo URL stays the original URL.

Scenario: When the written URL does not identify one object, the HTML keeps the original URL

- Given: A public body contains a Gyazo URL with no extension. The index has more than one object key for that image id.
- When: An unauthenticated client requests the entry HTML.
- Then: The HTML keeps that original URL. It does not choose one of the objects.

### Read a copied Scrapbox file

As an unauthenticated reader, I want a copied `scrapbox.io/files` URL to appear like a Gyazo URL so that the page still shows the file after the Cosense URL expires.

**Acceptance criteria:**

Scenario: When the index can select one extension, public HTML refers to this host

- Given: A public body contains a `scrapbox.io/files` URL outside inline code and fenced code. The index can select one extension for that file id. The entry is not a note.
- When: An unauthenticated client requests the entry HTML.
- Then: An image extension or `mp4` is an image or video whose source is `https://weblog.yamanoku.net/files/{fileId}.{extension}`. An audio extension is an `audio` element with that same source. Any other selected extension is a link to that URL. The stored body still contains the original URL.

Scenario: When the selected extension is audio, the page shows browser controls and does not play by itself

- Given: A public body contains a `scrapbox.io/files` URL outside inline code and fenced code. The index selects one audio extension for that file id. The audio extensions are `aac`, `aif`, `aiff`, `flac`, `m4a`, `mp3`, `oga`, `ogg`, `opus`, `wav`, and `wave`. The entry is not a note. The same URL also appears inside a fenced code block. A bracket that holds only that URL and one other `http` or `https` URL is also present.
- When: An unauthenticated client requests the entry HTML.
- Then: Outside the code block, the HTML shows an `audio` element with `controls`, `preload="none"`, and `loading="lazy"`. Its source is `https://weblog.yamanoku.net/files/{fileId}.{extension}`. It does not autoplay. It is not an image, a video, or a link to the original URL. The fenced code keeps the original URL string. The bracket shows that `audio` element inside a link to the other URL. The stored body still contains the original URL.

Scenario: When an audio extension is requested, the byte response uses that audio type

- Given: The index has one object key for that file id and extension. The bucket already stores the object. The stored label is `text/html`.
- When: An unauthenticated client requests `GET /files/{fileId}.wav`, `GET /files/{fileId}.mp3`, and `GET /files/{fileId}.m4a`.
- Then: Each response is that object's bytes. The content type is `audio/wav`, `audio/mpeg`, and `audio/mp4` in that order. It is not the stored label and not `application/octet-stream`. The response sends `X-Content-Type-Options: nosniff`. The host does not list the bucket.

Scenario: When the index cannot select one extension, the HTML keeps the original URL

- Given: A public body contains a `scrapbox.io/files` URL. The index has no row that selects one extension.
- When: An unauthenticated client requests the entry HTML.
- Then: The HTML keeps that URL string. It does not show an image for that URL. The host does not list the bucket.

Scenario: When the index has the file id and extension, the host returns the bytes

- Given: The index has one object key for that file id and extension. The bucket already stores the object.
- When: An unauthenticated client requests `GET /files/{fileId}.{extension}`.
- Then: The response is the object's bytes. The host does not list the bucket. The content type is not taken from a stored HTML or SVG label.

Scenario: When the index has no such object, the response is 404

- Given: The index has no object key for that file id and extension.
- When: An unauthenticated client requests that file URL.
- Then: The response is 404. It includes no bytes. The host does not list the bucket.

### Read a page icon

As an unauthenticated reader, I want a `[Title.icon]` bracket in a public article, bookmark, or page to show that page's icon image. A Gyazo still image comes from the existing Gyazo archive. Any other displayable image file uses that file's URL. The host does not copy that file. The stored body stays the bracket.

**Acceptance criteria:**

Scenario: The named public entry's first image is one archived Gyazo still image

- Given: The public body contains `[Copilot.icon]` outside inline code and fenced code. Exactly one public entry has the current title `Copilot`. The first image in that entry's stored body is a Gyazo URL. The Gyazo index can choose one still-image extension for that image id. `png`, `jpg`, `jpeg`, `gif`, and `webp` are still images. An `mp4` row is not that choice.
- When: An unauthenticated client requests that entry's HTML.
- Then: The HTML shows an image whose source is `https://weblog.yamanoku.net/gyazo/{imageId}.{extension}` and whose alt text is `Copilot`. The image is inside a link to that entry's view path when it has one, and otherwise to `/e/{id}`. The stored body still contains `[Copilot.icon]`. The host does not add an edge. The host does not read a draft body.

Scenario: The named public entry's first image is a displayable image file that is not a Gyazo URL

- Given: The public body contains `[Photo.icon]` outside inline code and fenced code. Exactly one public entry has the current title `Photo`. The first image in that entry's stored body is a Markdown image, a bracket that is only one `http` or `https` URL, or a bare `http` or `https` URL. That URL is not a Gyazo URL. It is an `http` or `https` URL, or a path that starts with `/` and does not start with `//`. Its path ends with `png`, `jpg`, `jpeg`, `gif`, `webp`, or `svg`, or its path is `/note-images/` plus one id. An `mp4` is not that file.
- When: An unauthenticated client requests that entry's HTML.
- Then: The HTML shows an image whose source is that URL and whose alt text is `Photo`. The image is inside a link to that entry's view path when it has one, and otherwise to `/e/{id}`. The stored body still contains `[Photo.icon]`. The host does not add an edge. The host does not read a draft body. The host does not read the Gyazo index for this icon. The host does not copy the file.

Scenario: No public entry has the title, and the shipped icon list names one archived still image

- Given: The public body contains `[Copilot.icon]` outside inline code and fenced code. No public entry has the current title `Copilot`. The icon list shipped with the Worker names that title, a Gyazo image id, one still-image extension, and the object key in `gyazo-archives`.
- When: An unauthenticated client requests that entry's HTML.
- Then: The HTML shows an image whose source is `https://weblog.yamanoku.net/gyazo/{imageId}.{extension}` and whose alt text is `Copilot`. The image is inside a link to `/` plus the percent-encoded title, with each space written as `_`. The stored body still contains `[Copilot.icon]`. The host does not add an edge. The host does not write D1.

Scenario: The icon cannot be chosen

- Given: The public body contains `[Copilot.icon]`. More than one public entry has that current title, or the one public entry's first image is neither a Gyazo URL nor a displayable image file, or no public entry has that title and the shipped icon list has no entry for it, or the Gyazo index cannot choose one still-image extension.
- When: An unauthenticated client requests that entry's HTML.
- Then: The HTML shows the source text `[Copilot.icon]`. It shows no image for that bracket. The stored body stays the bracket.

Scenario: The bracket is inside code, or the entry is a note

- Given: `[Copilot.icon]` is inside inline code or fenced code, or the public entry is a note.
- When: An unauthenticated client requests that entry's HTML.
- Then: The HTML shows that bracket as source text. A note keeps the stored lines.

## KPIs

### No numeric target

The parent product sets no percentage target for availability or delivery success. This feature is accepted or rejected by the acceptance criteria above.

- **Current value:** None, because the feature is new
- **Target value:** None
- **Measurement method:** None
- **Measurement period:** None

## Functional requirements

### Show a public entry

**Overview:** An unauthenticated client reads one public entry as HTML. Login is not required.

**Input:** `GET /{title}` or `GET /e/{id}` without an Activity Streams Accept type.

**Output:** HTML for a public entry, an empty page, a redirect, 404, or 410.

#### Applicable conditions

##### Which entry is public

A public entry has visibility public. Draft bodies stay out of unauthenticated responses, the home calendar, the feeds, and view paths. The owner's GET `/e/{id}` includes that draft body and says the entry is a draft. A draft is indistinguishable from a missing entry for an unauthenticated client. Reading does not create an entry.

The kinds are article, diary, note, bookmark, and page. A public page and a public diary are readable at their URLs. Deliverable entries, feeds, and `publishedAt` are defined by [Owner writing](../owner-writing/requirements.md). This feature does not send activities.

The canonical URL is `https://weblog.yamanoku.net/e/{id}`. A title change does not change it. Activity Streams for a live entry belong to the ActivityPub feature. This feature returns HTML when the request does not ask for Activity Streams.

A deleted id follows owner writing. A delivered deleted id is 410 and the HTML includes no deleted body. An undelivered deleted id is 404. Neither response includes the deleted body.

##### View path and redirects

The view path is `/{title}` after the title rules in owner writing. Spaces become `_` before percent-encoding. An empty-title note has no view path and is public only at its canonical URL. It is not a title-resolution target.

Titles that share a path after spaces become `_` get no view path. Both stay public only at their canonical URLs. A title whose comparison key is `gyazo` or `files` gets no view path.

An old path of a public entry redirects with 301 to the current view path. When the entry has no view path, the redirect target is the canonical URL. An unauthenticated client is not redirected to a draft. That request is handled as a missing title.

##### HTML of the body

The stored body stays plain text. Public HTML does not replace that string.

Public HTML for an article, a bookmark, or a page renders the stored body as Markdown. It turns paragraphs separated by blank lines, headings of one to six `#` followed by a space, unordered lists that start with `-` or `*`, ordered lists that start with one to nine digits, a period, and a space, and two leading spaces per nested list level, lines that start with `>`, a list item whose text starts with `>` (consecutive items of that form at the same level are one quotation), `*` and `**` emphasis, `***` for bold and italic, `~~` strikethrough, inline code in backticks, fenced code, `[label](URL)` links, and `![text](URL)` images into HTML. A line of three or more `-` characters, ignoring spaces and tabs at either end, becomes an `hr` outside any `p` for an article, a diary, a bookmark, and a page. A blank line around it is not required. A pipe-table separator, fenced code, inline code, and a note line keep the written characters. A pipe table becomes a table with a header and a body. A `Table: name` line immediately before it is that table's caption. A link or image URL is only `http`, `https`, or a path on this host. The image alt is the text between the brackets, and it may be empty. Raw HTML in the body is escaped and is not executed. A bookmark also lists every stored image under the body, in stored order, even when the Markdown already contains it. An article and a page do not add that list. An article or page image appears in the HTML only where the Markdown places it. The image source is `/note-images/{id}` for that image. For a note, that id is the note id. Links in a page are the Markdown links stored in the body. Rendering does not walk Cosense brackets again, except a bracket that is only a Gyazo URL and one other `http` or `https` URL, and a bracket that is `/project` or `/project/page title`. The label of a `[label](URL)` link may contain `[` and `]`. The URL is the one after the `]` that balances the opening `[`. A nested `[text](URL)` inside that label is shown as that text. It is not a second anchor. The page does not show the raw `](URL)`.

An ordered list is a run of lines that each start with one to nine digits, a period, and a space. Two leading spaces are one nested level. The number of leading spaces must be even, as for an unordered list. A tab is not that indent. Consecutive ordered items at the same level, with no blank line between them, are one `ol`. The integer value of the first item's digits is where that list starts. When that value is not 1, the `ol` has a `start` attribute of that value. A value of 1, including `01`, has no `start` attribute. A value of 0 does. Later numbers in the same list are not attributes, and an `li` has no `value` attribute. A nested list uses the kind and starting number of its own first item. A `-` or `*` item at the same level ends the ordered list. An ordered item at the same level ends an unordered list. A blank line ends either list. The next list starts again from its own first item. A line is not an ordered list when the marker is `1)`, when the period is not followed by a space, when the digits are ten or more, or when the leading spaces are an odd count. Those lines stay text. An ordered item follows the same item rules as an unordered item, including a quotation and a code item. A public diary uses this same rendering, so it shows the same `ol`. A note keeps the written lines and does not show an `ol`. The stored body stays unchanged.

A fenced code block that is itself a list item renders as that `li` containing `pre` containing `code`. The info string is not shown. The code characters are escaped, so links and emphasis inside them stay characters. A list item whose whole text is `code:` plus an info string renders the same way when nested list items follow it before the next item at the same level. The info string may contain spaces, as in `code:css`, `code:js`, `code:html`, and `code:template strings.js`. A space immediately after the colon is not that form. Pages imported before an indented `code:` block stayed a list item stored each code line as its own nested list item. Those nested items are the code lines, in order. The leading spaces on a line are that item's list level, minus the `code:` item's list level, minus one.

A YouTube or Spotify link in an article, a bookmark, or a page becomes an embed. The stored characters stay the link. The YouTube forms are a video in `/watch`, `/shorts`, `/live`, `/embed`, or `youtu.be`, and a playlist. The frame origin is `https://www.youtube-nocookie.com`. A `t` or `start` time is kept. The Spotify forms are a track, album, playlist, episode, show, or artist, including an `intl-` prefix. The frame origin is `https://open.spotify.com`. Share parameters are not copied into the frame. The iframe title is the link text when that text is not itself a URL, and otherwise `YouTube` or `Spotify`. A URL inside inline code or fenced code stays text. Any other link stays an anchor. A note does not embed.

A Speaker Deck link in an article, a bookmark, or a page becomes an embed when Speaker Deck names a player. The public form is `https://speakerdeck.com/{user}/{slug}`. The frame origin is `https://speakerdeck.com`. The src is `https://speakerdeck.com/player/` plus the player id. A `slide` query that is a positive integer of at most four digits is kept. Other query parameters are not copied. A URL that is already that player address is the same embed. A profile URL, one path segment, stays an anchor. When Speaker Deck does not name a player, the URL stays an anchor and the page stays 200. The iframe title is the link text when that text is not itself a URL, and otherwise `Speaker Deck`. A URL inside inline code or fenced code stays text. A note does not embed. The stored characters stay the link. At most 20 distinct decks on one page are asked. Any further deck URL stays an anchor.

A bare `http` or `https` URL of an X or Twitter post in an article, a diary, a bookmark, or a page becomes an embed when the Tokyo calendar date of that entry's `created_at` is `2026-11-27` or later, or when the entry title is a calendar date written `YYYY-MM-DD` on or after `2026-12-01`. The stored characters stay the link. A later edit does not move `created_at`. An entry created before that Tokyo date still embeds when its title is such a date. Any other entry created earlier stays as it was. The post forms are `/{user}/status/{id}`, `/{user}/statuses/{id}`, and `/i/web/status/{id}` on `x.com` or `twitter.com`, including a `www` or `mobile` host. `{id}` is a decimal string of at most 20 digits. The page shows the post in an `iframe` of class `twitter-embed`. Its `src` is X's embed page, `https://platform.twitter.com/embed/Tweet.html?id={id}&dnt=true&lang=ja&theme=light`. The frame has no `srcdoc` and no `sandbox`. The page does not load `https://platform.x.com/widgets.js`, so no script from X runs in the page's own document. X's page in the frame shows the post and reports its height, and the parent sets that height. An in-app navigation inserts a new frame, which loads X's page again. The written URL, its user name, and its query are not copied into the frame's `src`. A Markdown link to that post stays an anchor and does not become an iframe. The iframe title is `X`. A profile URL, an intent URL, and any other path stay an anchor when written as a Markdown link, and stay text when written as a bare URL. A URL inside inline code or fenced code stays text. A note does not embed. An entry whose `created_at` is missing or earlier than that Tokyo date does not embed the post, unless its title is a calendar date on or after `2026-12-01`. A title that is not a real calendar date, including `2026-12-32`, does not count. On that entry, a Markdown link stays an anchor and a bare URL stays text.

On a public HTML page, an anchor whose href starts with `http://` or `https://` has a dotted underline and a yellow background. The comparison ignores case. An absolute URL on this host is dotted, with a yellow background, when it uses that scheme. An anchor whose href is a path on this host keeps a solid underline and has no yellow background. An anchor whose href is the origin `https://weblog.yamanoku.app`, or that origin followed by `/`, `?`, or `#`, also keeps a solid underline and has no yellow background from this mark, including while focused or pressed. The comparison ignores case. A host that only begins with `weblog.yamanoku.app` still has the dotted underline and the yellow background. An `http://` URL on that name still has them. The text color stays unchanged. The page does not open a new browsing context. The href and the visible text stay unchanged. When the anchor contains an image, a video, or an audio element, it has no underline, its background is yellow, and a dotted line surrounds that image, video, or audio element. The feed HTML fragment gains no class for this mark. The stored body stays unchanged.

Public HTML for a note keeps the stored lines.

A public bookmark's view path and canonical URL include `meta name="robots"` with content `noindex, follow` in the document head. Other entry kinds do not get this directive. This prevents bookmark pages, whose content is primarily quoted material, from being indexed without preventing crawlers from following their links.

On a bookmark's view path and canonical page, an external URL that is not a media embed is shown beside the title. An `http` or `https` value that is a YouTube or Spotify media URL from the rule above, or a Speaker Deck URL whose player is known, or an X post URL from the rule above when the bookmark's Tokyo creation date is `2026-11-27` or later, or when the bookmark title is a calendar date on or after `2026-12-01`, is that embed, not an anchor. The article contains that embed after the heading, and the heading does not contain the iframe. Any other `http` or `https` value is an external link whose text is the URL, beside the title. Any other non-empty value is text, and it is not a link. The host does not insert that URL into the stored body.

The view path and the canonical page of a public article, a public diary, a public bookmark, or a public page include, inside the heading beside the title, a link whose visible text is `edit` and whose target is `https://weblog.yamanoku.app/edit/{id}`. The public host does not omit that link based on a session, and it does not read the admin session. A public note omits it. The stored body does not change. [Write host](../write-host/requirements.md) places that screen. Owner writing defines the edit screen that link opens.

##### Share tags on an article

A public article's view path and canonical URL, and the owner's canonical URL of a draft article, include share tags in the document head. A diary, a note, a bookmark, a page, a feed, and a title with no entry do not include them. An unverified response for a draft does not include them.

The first of those tags is `meta name="twitter:card"`. When the article has a share image, its content is `summary_large_image`. When it does not, the content is `summary`.

The other tags use the same values in both cases, except the image URL. `meta property="og:title"` and `meta name="twitter:title"` use the document title. `meta property="og:type"` is `article`. `meta property="og:url"` is `https://weblog.yamanoku.net/e/{id}`. `meta property="og:image"` and `meta name="twitter:image"` use one absolute image URL. `meta property="og:description"` is the visible text of the stored body. That text is what article HTML would show: Markdown is rendered, tags are removed, an image contributes its alt text, and whitespace collapses to a single space. The content is at most 200 Unicode scalar values. A shorter text is used whole. The description does not add an ellipsis. `twitter:description` uses that same content. An empty result omits both description tags.

When a share image is stored, that URL is `https://weblog.yamanoku.net/note-images/{id}` for that image. Otherwise it is `https://weblog.yamanoku.net/default-og-image.png`, the PNG shipped as `public/default-og-image.png`. A draft image stays off the public image URL.

##### Share tags on the home page

A successful HTML response for `GET /` includes share tags in the document head. That includes a valid `month` query and an ignored `page` query. A 400 `invalid_month` response does not include them.

The first tag is `meta name="twitter:card"` with content `summary_large_image`. `meta property="og:title"` and `meta name="twitter:title"` use the document title. `meta property="og:type"` is `website`. `meta property="og:url"` is `https://weblog.yamanoku.net/` when the shown month is the current month in `Asia/Tokyo`. For another month it is `https://weblog.yamanoku.net/?month=YYYY-MM`. `meta property="og:image"` and `meta name="twitter:image"` are `https://weblog.yamanoku.net/og-image-weblog.png`, the PNG shipped as `public/og-image-weblog.png`. The head omits `og:description` and `twitter:description`.

A stored bracket `[/project]` or `[/project/page title]` is a link to `https://scrapbox.io/project` or `https://scrapbox.io/project/` plus the percent-encoded page title. The link text is the page title, or the project name when the bracket has no page. The project name is the first path segment. This link is not an edge on this host. A bracket `[Title.icon]` outside inline code and fenced code is that page's icon, as the page-icon story says. Formulas and lines that start with `$` or `%` that remain in the body stay source text. The order of HTML for those is decided when that rendering's requirements are written.

A `i.gyazo.com` or `gyazo.com` URL uses the image rule below. A bracket that holds only that URL and one other `http` or `https` URL shows the image or video inside a link to the other URL. When the Gyazo URL does not identify one image or video, that bracket shows both URLs as links and shows no image. A `scrapbox.io/files` URL uses that same image rule when the scrapbox file index can select one extension. An image extension or `mp4` is an image or video on this host. An audio extension is an `audio` element on this host, with browser controls, and it does not play by itself. The audio extensions are `aac`, `aif`, `aiff`, `flac`, `m4a`, `mp3`, `oga`, `ogg`, `opus`, `wav`, and `wave`. Any other selected extension is a link to this host. When the index cannot select one extension, the HTML keeps the original URL string and does not turn it into a link. `[[URL]]` that contains only that file URL is the same rule. This feature does not copy the file. Copying a held file is [Scrapbox files](../scrapbox-files/requirements.md).

##### Note thread

The canonical page of a public note lists every public note in its thread. The order is created time ascending, then the immutable id ascending. The first note shows no reply target. A later note shows the note it replies to when that note is still in the thread. When the target is absent, the later note stays in the thread and shows no reply target. Opening any remaining note in the thread returns that same list. A deleted id follows owner writing and does not return the deleted body. An article, a bookmark, and a page stay one entry. Their pages do not list a note thread. An unverified request does not include a reply field. Owner writing defines that field.

##### Empty pages

When no public entry has the requested title, the response is 200 regardless of whether a public inbound edge points to it. The page shows the title and, when public inbound edges exist, the current titles of those public sources. Each source links to its view path, or to its canonical URL when it has no view path. With no public sources, the page has no source list. The page does not include a draft body and does not say that a draft exists.

The public host omits the `作成` link from the first HTML of a missing title. It does not read the admin session, and it stores no entry. The page script shows that link only after the write host says the browser is the owner. [Write host](../write-host/requirements.md) states that check. The local dev server still includes that link for the owner in the first HTML. Owner writing defines the create form.

##### Related pages

The view path and the canonical URL of a public entry list the other public entries joined to it by one page link. The owner's canonical URL of a draft lists the same public entries and does not list a draft. The heading is `関連ページ`. It follows the body, and on a dated diary it follows the same-day links. When no entry qualifies, the heading is absent. The home page and the feeds do not include it. When the count is 10 or fewer, every link is visible and there is no button to reveal more. When the count is 11 or more, the first HTML includes only the first 10 links, in the existing order, as elements. Links from the 11th onward are not elements until the reader activates the reveal button once. The button text is `残りN件を表示`, where N is the number of links that are not yet elements. After that activation, every link is an element and is visible, and the same button does not remove them. The button remains. Find-in-page does not reveal a link that is not an element. When the page script does not run, links from the 11th onward stay absent and the button remains.

A page link is a `[label](/path)` in the stored body. The path starts with `/` and does not start with `//`. The title is the label, normalized the same way as an entry title. A `#` and a 24-hex line id at the end of the label are not part of the title. An `http` or `https` link is not a page link. A link inside a fenced code block, inside inline code, or inside a pipe table is not a page link. A title with no public entry is omitted. The entry itself is omitted. When two public entries have that current title, there is no single target. When no public entry has that current title, the public past title with the latest `recorded_at` is the target. A tie has no target. A path that is `/e/` plus one UUID names that public entry. The label is not a title for that path. A draft id, a missing id, and any other `/e/` path are omitted. The id match ignores case and uses the stored lowercase id.

The link text is the other entry's current title. The href is that entry's view path, or its canonical URL when it has no view path. It is not a bookmark's external URL. Outgoing links stay in the order of their first appearance in the body. Inbound entries that are not already listed follow, ordered by `updated_at` descending and then by id descending. One entry appears once. The stored body stays unchanged. This read does not create an entry or an edge.

### Show the month calendar

**Overview:** The home page shows the dates of one month. A date is a link only when a public diary is titled with that `YYYY-MM-DD` and has a view path. The link target is that view path.

**Input:** `GET /`. Another month is `GET /?month=YYYY-MM`.

**Output:** HTML for that month. When `month` is not a calendar month, the response is 400 `invalid_month`.

#### Applicable conditions

`GET /` is HTML. When the `month` query is absent or empty, the month is the month that contains today's date in `Asia/Tokyo`. `month` is a four-digit year, a hyphen, and a two-digit month. The month is 01 through 12. The leading zero is required. Any other `month` is 400 `invalid_month`. The body is `text/plain; charset=utf-8`, and the response is not a calendar. A `page` query is ignored. When both `month` and `page` are present, the response shows the `month`. When `month` is not a calendar month, the response is 400 even if `page` is also present.

The response lists every date from the first through the last day of that month. The year and the month are identifiable. The month label is centered between the previous-month and next-month links. When today falls in that month, the page marks that date as today. Dates outside the month are not links.

A date is a link when a public diary meets all of the following. Its visibility is public. Its kind is diary. Its title equals that date written as `YYYY-MM-DD`. It has a view path. The link target is that view path. A draft, an article, a note, a bookmark, a page, a diary whose title is not a date, and a diary with no view path are not links. The home page does not show their bodies or titles. It is not a card grid.

The page links to the previous month and the next month. The texts are `前の月` and `次の月`. When the target month is the current month in Tokyo, the href is `/`. Otherwise the href is `/?month=` plus `YYYY-MM`. A month with no diary is still 200, and its dates are not links. Below the calendar, the page links to `/feed` with the text `フィードに切り替える`.

An anniversary is an item in a list the owner keeps in the source. Each item has a month, a day, a name, and an emoji. A year is optional. A start year is also optional. An item with neither a year nor a start year matches that month and day in every year where the date exists. An item with a start year matches that month and day in that year and later, where the date exists. It does not match an earlier year. An item with a year matches only the cell for that year, month, and day. The same month and day in another year do not match it. An item with both a year and a start year does not match. February 29 matches only in a year that has that day. An item whose name is only whitespace does not match. An item whose emoji is only whitespace does not match. The deployed birthday is October 30, and its start year is 1989. It does not match October 30 in 1988 or earlier. It matches October 30 in 1989 and later. When one day has several items, the cell shows all of them in list order. A matching cell shows the emoji under the day number. It does not show the name text, the year, or a count of years. Several emoji are placed in order with no character between them. A day with no emoji shows no emoji. The accessible name continues after the date with an ideographic comma and the names. Several names are joined with an ideographic comma. Whether a diary exists still decides whether the day is a link. Feeds and diary pages do not show the emoji.

Stored rows are unchanged. No new column is required.

### Add the same day's entries under a dated diary

**Overview:** The HTML for a diary whose title is `YYYY-MM-DD` lists, after the body, the public articles and bookmarks created on that Tokyo date.

**Input:** That diary's view path, or its canonical URL.

**Output:** The diary HTML. When same-day entries exist, the heading is `当日書いたコンテンツ` and the links follow it. When none exist, that heading is absent.

#### Applicable conditions

The subject is a diary whose whole title is a real calendar date written `YYYY-MM-DD`. For a public diary, both the view path and the canonical URL include this list. For a draft diary, only the owner's canonical URL includes this list. An unverified request treats that draft as a missing entry. A diary whose title is not this shape omits the list.

The list includes an article or a bookmark whose visibility is public. The Tokyo date of `created_at` equals the date in the diary title. The entry does not store a Cosense page ID. A note, a draft, a reply, another diary, a page, and an entry that stores a Cosense page ID are excluded. The diary itself is excluded.

Order is `created_at` ascending. An equal time is ordered by the immutable id ascending. The link target is the view path when one exists, and otherwise the canonical URL. It is not a bookmark's external URL. The link text is the non-empty title. When the title is empty, the link text is the canonical URL. The list does not include the body. When no entry qualifies, the heading `当日書いたコンテンツ` is absent. Owner writing stores this diary when a public article or bookmark is saved and no diary has that date as its title. The body of that diary is these links. A note does not create that diary and is not one of the links. This feature renders the list and does not create the diary.

This list is not in the feeds. It is not on the home calendar.

### List feeds

**Overview:** Human-readable feeds list deliverable entries. A feed page contains ten items.

**Input:** One of the following paths. A later page uses the next-page URL from the previous response.

- `GET /feed` (HTML)
- `GET /feed.xml`
- `GET /feed.json`
- `GET /feed/articles.xml`
- `GET /feed/notes.xml`
- `GET /feed/bookmarks.xml`

**Output:** A feed page of ten items, with fewer on the last page. The response includes the next page's URL when more items exist.

#### Applicable conditions

##### Feeds

`GET /feed.xml` is Atom. `GET /feed.json` is JSON Feed. The two feeds list the same deliverable entries. Atom is required. JSON Feed is an additional representation of the same items. A public diary is already deliverable.

`GET /feed/articles.xml`, `GET /feed/notes.xml`, and `GET /feed/bookmarks.xml` are Atom feeds for that kind only. There is no per-kind JSON Feed.

A feed includes only deliverable entries, ordered by `updatedAt` descending. When `updatedAt` is equal, the immutable id descending breaks the tie. A public diary is included in the feeds. A page that is still kind page is excluded from Atom, JSON Feed, and the HTML feed. A note that replies to another note is not deliverable, so it is absent from these feeds. Each item includes the body and uses the canonical URL as its item id. For a bookmark whose external URL starts with `http://` or `https://`, the link to the entry is that URL. For every other entry, the link is the view path when one exists, and otherwise the canonical URL.

The owner's API list of 50 entries is a different list. It does not share this page size.

##### Pages of ten

A feed response returns ten items. The last page may be shorter. When no item exists, the response is 200 and the list is empty. When more items exist, the response includes the URL of the next page. The last page omits that URL. The pages partition the ordered list. They do not repeat an item or skip an item.

The HTML feed places pagination links `前へ` and `次へ` below the entries, followed by a link to `/` with the text `カレンダービューに切り替える`. This link is present even when there are no entries. A feed's next-page URL is the shape Design records for that feed.

##### HTML kind selection

`GET /feed` accepts one `kind` query. The allowed values are `diary`, `article`, `bookmark`, and `note`. When `kind` is absent, the list is the unfiltered HTML feed. When `kind` is one allowed value, the list contains only public deliverable entries of that kind. A reply and a draft are absent. A page is absent.

Order, page size, and card contents match the unfiltered HTML feed. A pagination link keeps the selected `kind`. The first page of a kind has no previous-page link. A control that selects a kind, or `すべて`, opens the first page of that list and does not keep a cursor from another list.

The page shows these controls, in this order: `すべて`, `日報`, `記事`, `ブックマーク`, `ノート`. `すべて` opens `/feed` with no `kind` query. Each other control opens `/feed?kind=` with `diary`, `article`, `bookmark`, or `note`. The control that matches the current list is current. The others are not. The controls are present when the list is empty. They are absent when the response is 400 `invalid_cursor`. There is no control for page.

When `kind` is present and is not exactly one of those four values, the response is 200 HTML with no cards and no previous- or next-page link. It shows `公開エントリはありません。` The controls remain, and none of them is current. The response is not 400. `page`, an empty value, a different spelling, and more than one `kind` value are this case.

An invalid cursor is still 400 `invalid_cursor` and does not display an HTML list, whether or not `kind` is present.

`GET /feed.xml`, `GET /feed.json`, and the kind Atom paths do not apply this selection. A `kind` query on those paths does not change their items. They do not show these controls.

### Return a Gyazo image

**Overview:** Public HTML refers to this host for a Gyazo image whose object can be selected. The bytes come from the existing archive.

**Input:** `GET /gyazo/{imageId}.{extension}` for the bytes. Entry HTML for a body that contains a Gyazo URL.

**Output:** Image bytes, 404, or HTML that either refers to this host or keeps the original URL.

#### Applicable conditions

##### Bytes

The image URL is `https://weblog.yamanoku.net/gyazo/{imageId}.{extension}`. The host reads the object key from the index and returns that object's bytes. The index maps an image id to one or more object keys. A key includes the export directory name. The host does not list the bucket while serving a request. It does not upload Gyazo bytes. The stored body remains the original URL string.

A request for an image id and extension that the index does not have is 404 and includes no bytes. A request that is not this image path does not return archive bytes and does not list the bucket.

Each image response counts as one request toward the Workers free allowance of 100,000 requests a day.

##### Which URL the HTML uses

When the written URL ends with an extension that the index has for that image id, the HTML refers to this host with that extension. When the written URL has no extension and the index has one key, the HTML uses that key's extension. When the written URL has no extension and the index has more than one key, the HTML keeps the original URL and does not choose an object. When the index has no key, the HTML keeps the original URL.

The URLs that this rule rewrites are `i.gyazo.com` and `gyazo.com`.

#### Exceptional behavior

##### The free allowance is exhausted

When a read cannot run inside the free allowance, the response is not 404, 410, or 301. The reader can distinguish it from a missing entry and from a deleted entry. The app does not move onto a paid plan. The response does not ask the reader to buy a plan. Design chooses the status code inside those limits. Work that cannot run waits until 00:00 UTC or fails for that request.

## Data requirements

### Required data

- **Public entry:** Immutable id, kind, current title, body text, visibility, bookmark URL, `publishedAt`, updated time, canonical URL, and view path. Empty titles and entries with no view path stay readable at the canonical URL.
- **Edges:** Source id, the title written in the body, and the target id when a public target exists. Reading uses the edges already stored with the entry. This feature does not create entries or edges.
- **Past titles and redirects:** Enough to send an old public path to the current view path or the canonical URL. A draft is not a redirect target for an unauthenticated client.
- **Deletion record:** Whether a deleted id was delivered, so the HTML can return 404 or 410 without the deleted body. Owner writing defines that record.
- **Gyazo index:** Image id, extension, and object key including the export directory. The index lives in D1, which is the decision already made. Many keys may share one image id.
- **Local expansion on 2026-11-01:** 26.3 GiB. The same image id appeared in only one directory. 243 image ids had more than one extension. 2 metadata files had no file. The billed size of the bucket is not part of this measurement.

### Relationships

A feed item points at one public entry. An empty page points at the public entries whose edges name its title. An image URL points at one object key.

### Personal information

A public body, title, or bookmark URL may name the owner or another person. Those public entries are world-readable. Draft bodies are not in these responses. This feature collects no account data. Image bytes served at the public image URL are world-readable. The owner's visibility choice remains the publication decision. This feature adds no separate consent step.

## External service dependencies

- **Cloudflare Workers Free**
  - **Related user stories:** Read a public entry, read the feeds, walk titles, read a Gyazo image
  - **Reason for dependency:** The public host answers these reads on the Worker. Each Gyazo image response counts as one request.
  - **Contractual and usage decisions:** The free allowance is 100,000 requests a day. Past that allowance, the request fails or waits until 00:00 UTC. The app does not move itself onto a paid plan.

- **Cloudflare R2, bucket `gyazo-archives`**
  - **Related user stories:** Read a Gyazo image
  - **Reason for dependency:** The image bytes already exist in this bucket. This feature reads them and does not upload them again.
  - **Contractual and usage decisions:** Storage beyond 10 GB a month for this existing archive is outside the zero-yen target. This feature does not add a second copy of the bytes. A read is a Class B operation. The free allowance is 1 million Class A operations a month, 10 million Class B operations a month, and 10 GB of storage a month. The source is [R2 pricing](https://developers.cloudflare.com/r2/pricing/), last updated 2026-10-30.

- **Cloudflare D1**
  - **Related user stories:** Read a public entry, read the feeds, walk titles, read a Gyazo image
  - **Reason for dependency:** Public entries are read from the entry store. The Gyazo index is in the same D1 database.
  - **Contractual and usage decisions:** The free allowance is the [D1 allowance in the product](../../product.md). When a read cannot run, it fails until 00:00 UTC. The failure stays distinguishable from a missing entry. The app does not move itself onto a paid plan.

## Security considerations

These routes are available without login. The whole host is not placed behind the owner's browser login. The edit screen stays limited to the owner, as owner writing specifies.

An unauthenticated response does not include a draft body and does not show whether a draft exists. A deleted body is not returned. The stored body is plain text. Public HTML does not execute that text as HTML. The links this feature adds are the links described above.

The image route returns one object's bytes. It does not list the bucket.

## Open questions

None that block Design for this feature.

Article Markdown is rendered as the body HTML section says. A `[Title.icon]` bracket follows the page-icon story. The order for rendering formulas, lines that start with `$` or `%`, and the remaining Cosense decoration is decided by the owner when that rendering's requirements are written. Until then, this feature shows that source text. Changing that order does not change the stored body or the edge rules.

The billed size of bucket `gyazo-archives` is unmeasured. The 26.3 GiB figure above is the local expansion, not a bill. No billed size is written until the owner measures it. This gap does not change the image URL. Storage beyond 10 GB a month stays outside the zero-yen target.
