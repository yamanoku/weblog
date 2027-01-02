# Title search

[日本語](requirements.ja.md)

## About this document

A reader can look up a public entry by a fragment of its title. The parent product is [weblog.yamanoku.net](../../product.md). Reading the opened entry stays in [Public reading](../public-reading/requirements.md). A title whose comparison key is reserved gets no view path, as [Owner writing](../owner-writing/requirements.md) already requires.

### Scope

- A search form on the public host, and on a local page that is not a write screen. The mark and the login link share one row, with the mark on the left and the login link on the right, and the form is not in that row
- Suggestions that appear after the reader types a title fragment
- A results page for the same match, opened by submitting the form
- Public articles, diaries, and bookmarks

### Out of scope

- Searching the body, a past title, or a bookmark URL
- A full-text index of stored bodies
- Drafts and any other kind
- Listing every public title in the first HTML of a page
- The owner's edit lists, feeds, and ActivityPub
- A search form on HTML from `weblog.yamanoku.app`

## User stories

### Look up a public title from the header

As a reader who is not logged in, I want a search form in the header so that I can find a public entry by its title.

**Acceptance criteria:**

Scenario: When a reader opens an HTML page, the header places the search form outside the mark and login row

- Given: The reader has no owner credential.
- When: The reader opens the public host, or a local page that is not a write screen.
- Then: The header places the mark and the login link in one row. The mark is on the left and the login link is on the right. The search form is not in that row, and it is not between the mark and the login link. The link shows an icon, and its accessible name is ログイン. The form has one text field. The magnifying-glass icon in that field submits the form, and its accessible name is 検索. That first HTML does not list public titles as suggestions.

Scenario: The write host does not show the search form

- Given: The host is `weblog.yamanoku.app`.
- When: The owner opens an HTML page on that host.
- Then: That HTML has no search form.

Scenario: When the reader types a fragment, suggestions show matching public titles

- Given: A public article, a public diary, and a public bookmark each have a title that contains `デザイン`. A public entry of another kind has that fragment only in its title. A draft title contains `デザイン`. A public article body contains `デザイン` and its title does not.
- When: The reader types `デザイン` into the field.
- Then: A suggestion list appears. It includes the public article, diary, and bookmark. It excludes the other kind, the draft, and the body-only article. Each suggestion shows that entry's title. The list is ordered by `updated_at` descending, then by id descending. At most 8 suggestions appear. Further matches stay off this list.

Scenario: When no title contains the typed text, the header shows no suggestion list

- Given: No public article, diary, or bookmark title contains `missing-fragment`.
- When: The reader types `missing-fragment` into the field.
- Then: The header shows no suggestion list and no message that the count is zero.

Scenario: When the reader activates a suggestion, that entry opens on this host

- Given: A suggestion is visible for a public entry.
- When: The reader activates that suggestion.
- Then: The browser opens that entry on this host. The URL is its view path when it has one. Otherwise the URL is `/e/{id}`. A bookmark opens that host entry, not the external bookmark URL.

Scenario: When the reader submits the form, the results page lists the same matches

- Given: The field contains `デザイン`, and at least one suggestion would match.
- When: The reader submits the form.
- Then: The browser opens `GET /search?q=デザイン`. The response is 200 HTML. The header field still contains `デザイン`. The page lists the same matches as the suggestions, up to 50, in the same order. Each item links to that entry on this host. When more than 50 match, the page links to the next 50. A later page links back to the previous 50.

Scenario: When the submitted text matches nothing, the results page says so

- Given: No public article, diary, or bookmark title contains `missing-fragment`.
- When: The reader submits `missing-fragment`.
- Then: `GET /search?q=missing-fragment` is 200 HTML. The page includes the text 一致するタイトルはありません. It includes no result list.

Scenario: When the field is empty, submitting does not open the results page

- Given: The reader is on an HTML page. The field is empty, or it contains only whitespace.
- When: The reader submits the form.
- Then: The browser stays on that page. No suggestion list appears.

Scenario: When a direct request has no title fragment, the results page lists nothing

- Given: The reader requests `GET /search`, or `GET /search?q=` with an empty or whitespace value.
- When: The response arrives.
- Then: The response is 200 HTML. It includes no result list and does not include 一致するタイトルはありません.

Scenario: When the typed characters occur in the stored title, the entry is included

- Given: A public article title is `FooBar`.
- When: The reader types `Foo`.
- Then: That article is a match.

Scenario: When the letter case differs from the stored title, the entry is excluded

- Given: A public article title is `FooBar`.
- When: The reader types `foo`.
- Then: That article is not a match.

Scenario: When the typed text includes the stored spaces, the entry is included

- Given: A public article title is `Foo Bar baz`.
- When: The reader types `Foo Bar`.
- Then: That article is a match.

Scenario: When the typed spaces differ from the stored title, the entry is excluded

- Given: A public article title is `Foo Bar baz`.
- When: The reader types `Foo  Bar`.
- Then: That article is not a match.

Scenario: When a title's comparison key is `search`, the entry opens at its canonical URL

- Given: A public entry's comparison key is `search`.
- When: The reader opens that entry from a suggestion or from the results page.
- Then: The URL is `/e/{id}`. `GET /search` remains the results page.

## KPI

### No numeric target

The parent product sets no availability target. This feature is accepted or rejected by the scenarios above.

- **Current value:** None. The feature is new.
- **Target value:** None.
- **Measurement:** None.
- **Period:** None.

## Functional requirements

### Suggest and list public titles

**Overview:** The reader types a fragment. The host returns public titles that contain that fragment. Submitting the form opens a paged list of the same matches.

**Input:** The text in the header field. The results page also accepts `page`.

**Output:** A suggestion list, or a results page. An empty field yields neither.

#### Conditions

The compared text is the field value with surrounding whitespace removed. The comparison uses at most the first 200 Unicode scalar values of that text. The fragment must occur in the stored title. Letter case is the stored case. One search compares the whole fragment, including spaces.

A match is a public article, diary, or bookmark. Drafts and other kinds are not matches. The body is not compared.

Order is `updated_at` descending, then id descending. Suggestions return at most 8 matches. The results page returns at most 50 matches for the requested page. The first page is page 1. A missing or non-numeric `page` is page 1. A page past the last page lists no titles and links to the first page of that fragment.

The first HTML of a page does not include the suggestion list. The host reads titles only after the field has a fragment, or after a results request names one.

`GET /search` is the results page. A title does not take that path.

#### Exceptions

An empty fragment does not read titles. The header shows no suggestion list. A direct results request with an empty fragment lists nothing and does not say that zero titles matched.

A suggestion response with zero matches adds no list and no zero-count message. A submitted fragment with zero matches shows 一致するタイトルはありません and no list.

## Data requirements

### Data the feature needs

- **Public title:** The title, kind, visibility, view path, id, and `updated_at` of a stored entry. The role is to decide a match and to open the entry. The body is not a search input. The feature stores no new record and does not keep the typed fragment.

### Relationships

A suggestion and a result both point at one public entry. The entry's view path is the link when that path exists and is not reserved. Otherwise the link is the canonical URL.

### Personal information

The typed fragment is the reader's request. The host does not store it. A match is a public title. A draft title is not returned, and the response does not say whether a draft exists.

## External service dependencies

None. The match is read from titles this host already stores. On the public host, the reading face paints the fields. The write host does not render the form. Neither face calls a design-system site at runtime.

## Security considerations

The form, the suggestions, and the results page are available without login. They return only public titles of the three kinds, and they do not return a draft. Owner credentials do not change the matches. After 30 title reads in 60 seconds from the same address on one isolate, the next read returns 429 and lists no titles. The header then shows no suggestions. An empty field does not count as a read.

## Open questions

None.
