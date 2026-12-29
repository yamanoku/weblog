# Cosense import

[日本語](requirements.ja.md)

## About this document

The owner uses the CLI to move the 7663 pages that were in the project on 2026-12-01 onto this host. A target page that is not stored yet is saved as a public diary when its title is a real calendar date written `YYYY-MM-DD`, and as a public article otherwise. `publishedAt` is the commit time. This run does not send an activity. A later run may replace a target page's body only when the local body still matches the last import and the source updated time is newer. A local edit is reported and left in place. A reconvert run the owner selects replaces a stored page of the selected kind whose title starts with the selected prefix when the local body still matches the last import, whether or not the source updated time is newer, and that replace converts the fetched text with the conversion of that run. When that run also carries an overwrite mark, a local edit inside the selection is replaced by the same rules and its page ID is reported as overwritten. A run without the mark leaves local edits in place. A page created after that set is not stored. A link target that has no page is not stored either. A page titled `nippo-YYYY-MM` is not stored, except `nippo-2021-04` through `nippo-2021-12`, `nippo-2022-01`, and `nippo-2022-02`, which keep writing other than the day list. After the move, the owner does not update the public project. The replace rules remain.

The parent product is [weblog.yamanoku.net](../../product.md). Writes use the validation and the entry-and-edge update boundary in [Owner writing](../owner-writing/requirements.md).

### Scope

- A CLI batch that reads the public project `https://scrapbox.io/yamanoku/`
- Creating a public diary, when the title is a real calendar date written `YYYY-MM-DD`, or a public article otherwise, for a page among the 7663 pages that were in the project list on 2026-12-01, when that page is not stored yet. A title `nippo-YYYY-MM` is not created, except `nippo-2021-04` through `nippo-2021-12`, `nippo-2022-01`, and `nippo-2022-02`
- Continuing an unfinished list walk, and rechecking the list after the walk has finished
- Replacing a matching body, or reporting the Cosense page ID and leaving a local edit
- Replacing, with the conversion of that run, a stored page whose body still matches the last import, when the owner selects its kind and title prefix, whether or not the source updated time is newer
- Replacing, with an explicit overwrite mark on that run, a local edit inside the selection, and reporting that page ID as overwritten
- Waiting and retrying when the source or the free store allowance does not accept the next page
- Leaving Gyazo URLs and `scrapbox.io/files` URLs as text in the body

### Out of scope

- The owner's manual create, update, delete, browser authentication, and CLI token rules. This feature uses a CLI token that owner writing has already issued
- Choosing article, diary, or bookmark for an imported page. The owner changes kind afterwards through owner writing
- Sending activities, and the ActivityPub actor, Follow, and signatures
- Human-readable feeds, empty-page HTML, and the bytes of a Gyazo image. Those belong to [Public reading](../public-reading/requirements.md)
- Copying image or file binaries during import, and uploading into the bucket `gyazo-archives`. A later copy of a held `scrapbox.io/files` object is [Scrapbox files](../scrapbox-files/requirements.md), not this import
- Importing articles from `archives.yamanoku.net`
- Two-way sync back to Cosense
- A Cosense page created after the 2026-12-01 migration set
- A link target that is not in the page list. The link text stays in the body
- Formulas, icons, and lines that start with `$` or `%`. Those stay the fetched strings in the body. Edge extraction is defined by owner writing
- The UI framework and the ORM
- Adopting a newer Cosense body over a local edit in any other run. Only the run the reconvert and overwrite sections define may replace an edit

## User stories

### Import a new page

As the owner, I want a Cosense page in the migration set to become a diary when its title is a real calendar date, and an article otherwise, so that its text and title links live here. A dated diary stays on the home calendar. Any other imported page stays out of that calendar. This run does not send an activity.

**Acceptance criteria:**

Scenario: When the page is not stored yet, the host creates one public page

- Given: The CLI token is valid. The page is in the migration set. The public project has a page ID, a title, and line text for it. No entry stores that page ID. The fetched body is not empty.
- When: The owner runs the import.
- Then: One entry exists. Its kind is diary when the title is a real calendar date written `YYYY-MM-DD`, and article otherwise. Its visibility is public. The immutable ID is new and is not the Cosense page ID. The canonical URL is `https://weblog.yamanoku.net/e/{id}`. The Cosense page ID is stored on that entry. The body is the fetched line text converted to Markdown by the rules in the later section. A first line that equals the page title, and a first line that is only `YYYY-MM-DD`, are omitted, together with one blank line after that line. Any other first line remains. A later line that equals the title remains. `publishedAt` is the commit time, so the entry is deliverable and the human-readable feeds include it. This run does not send an activity and does not add a delivery record.

Scenario: A real date title is a diary, and any other title is an article

- Given: Three pages are in the migration set and are not stored. Their titles are `2026-11-26`, `Luma`, and `2026-11-31`.
- When: The owner runs the import for each page.
- Then: The `2026-11-26` entry has kind diary. The `Luma` entry and the `2026-11-31` entry have kind article. Each visibility is public. A later import does not change those kinds.

Scenario: A stored import whose title is not a date is an article

- Given: One stored entry has a Cosense page ID and a title that is not a real calendar date written `YYYY-MM-DD`. Another stored entry has a Cosense page ID and the title `2025-01-01`.
- When: The stored kinds are aligned with the create rule.
- Then: The first entry's kind is article. The dated entry's kind is diary. The body, the last imported body, visibility, `publishedAt`, the created time, the updated time, and any delivery record stay as they were. No activity is sent.

Scenario: A monthly nippo index is not stored, except the months that keep other writing

- Given: The CLI token is valid. Four pages are in the migration set and are not stored. Their titles are `nippo-2026-11`, `nippo-2021-04`, `nippo-2021`, and `nippo-2026-03を振り返る`.
- When: The owner runs the import for each page.
- Then: No entry is created for `nippo-2026-11`. The command does not report that page ID as a refusal. Entries are created for `nippo-2021-04`, `nippo-2021`, and `nippo-2026-03を振り返る`.

Scenario: A page created after the migration set is not stored

- Given: The CLI token is valid. The page's `created` value is greater than 1795149524. No entry stores that page ID.
- When: The owner runs the import.
- Then: No entry is created for that page ID. The command does not report that page ID as a refusal. The walk continues. Pages in the migration set are still handled as before.

Scenario: A link target that has no page is not stored

- Given: The body of a migration-set page links to a title that is not in the page list.
- When: The owner runs the import.
- Then: No entry is created for that title. The link text remains in the body. Edges follow the owner-writing rules.

Scenario: When the same page is stored again, the host does not create a second entry

- Given: An entry already stores that Cosense page ID. Its body equals the last imported body. The source updated time is not newer than the time stored for that import.
- When: The owner runs the import.
- Then: The body, title, edges, kind, and visibility stay as they were. The immutable ID stays. No second entry is created. The page ID is not reported as a conflict.

### Continue the list and recheck it

As the owner, I want a long import to continue after a stop so that a rerun does not start from zero. A finished import can later replace a target page when its source is newer.

**Acceptance criteria:**

Scenario: When the list walk has not finished, the next run continues after the last completed page

- Given: The walk recorded a completed Cosense page ID and has not finished the list. Entries for completed page IDs are already stored.
- When: The owner runs the import again.
- Then: The run continues after that recorded page ID. Completed pages of this walk are not fetched again. Stored entries remain. The project is not imported inside one request to this host.

Scenario: When the list walk has finished, the next run checks the list from the start

- Given: The previous walk finished the list. One stored page has a newer source updated time, and its current body still equals the last imported body. The fetched body is not empty.
- When: The owner runs the import again.
- Then: The run reads the list from the start and applies the replace rules. That page's body is replaced. Its immutable ID stays. Pages whose body and source time do not call for a replace are left as they are. A page outside the migration set is not stored.

Scenario: When the source asks the client to wait, the same page is retried

- Given: A list request or a page-text request returns HTTP 429 with `Retry-After`, or returns HTTP 429 without that header, or returns a 5xx status.
- When: The owner’s import receives that response.
- Then: The command retries that same request. A 429 with `Retry-After` waits for the delay in that header. A 429 without the header, and a 5xx response, wait 60 seconds. The 60 seconds is not a delay between successful fetches. The page is not skipped. The app does not move onto a paid plan.

Scenario: When the free write allowance cannot take the next page, the run waits until the allowance returns

- Given: The next page's write does not fit in the free daily write allowance, or the write is refused because that allowance is exhausted.
- When: The import is about to store that page, or the store refuses the write.
- Then: The page is not recorded as completed. Stored pages remain. The entry and its edges stay as they were when a write was refused. The run waits until 00:00 UTC and then continues after the recorded page ID. The app does not move onto a paid plan.

### Keep a local edit

As the owner, I want a page I edited locally to stay when Cosense has a newer copy so that this host's body is the canonical text of that edit. A run without the reconvert selection and the overwrite mark does not remove that edit.

**Acceptance criteria:**

Scenario: When the local body differs from the last import, the newer source stays out

- Given: An entry stores the Cosense page ID. Its current body differs from the last imported body. The source has another body, and that source updated time may be newer.
- When: The owner runs the import without a reconvert selection and without an overwrite mark.
- Then: The current body, title, edges, kind, and visibility stay. The newer source body is not stored. The last imported body stays the previous snapshot. The command reports that Cosense page ID as a local edit. It does not create a second entry.

Scenario: When the body still matches and the source is newer, the host replaces the text

- Given: The current body equals the last imported body. The source updated time is newer. The fetched body is not empty. The owner may already have changed the entry's kind or visibility.
- When: The owner runs the import.
- Then: The title and body become the fetched title and the body converted to Markdown by the same rules. Edges are rebuilt from that body in the same update. Kind, visibility, the bookmark URL, the Cosense page ID, and the immutable ID stay as they were. The last imported body becomes the Markdown just stored. The source updated time stored for the comparison becomes the source time just read. The page ID is not reported as a local edit.

Scenario: When a public import has an empty body, that page is refused and the walk continues

- Given: The fetched body is the empty string. The entry that would result is public. This includes a new page and an update that would stay public.
- When: The owner runs the import.
- Then: A create stores no entry. An update leaves the previous body and edges. The refusal is not reported as a local edit, and it is not an authentication failure. The command reports the Cosense page ID as a refused empty body. The walk continues with the next page. A body of only whitespace is not empty.

### Reconvert a stored page with the current conversion

As the owner, I want a stored page of the kind and title range I select to be converted again by the conversion of the run I execute, so that a page imported by an earlier conversion shows the text the current conversion produces. A local edit stays unless the run carries the overwrite mark, which the next section defines.

**Acceptance criteria:**

Scenario: A selected stored page whose body still matches is replaced although the source is not newer

- Given: An entry stores the Cosense page ID, has kind diary, and its title starts with `2025-`. Its current body equals the last imported body. The source updated time is not newer than the time stored for that import. The fetched body is not empty.
- When: The owner runs the import with the selection of kind `diary` and title prefix `2025-`.
- Then: The body and title become the fetched text converted to Markdown by the conversion of that run. The immutable ID, kind, visibility, the bookmark URL, the Cosense page ID, and `publishedAt` stay as they were. Edges are rebuilt from that body in the same update. The last imported body becomes the Markdown just stored. The source updated time becomes the source time just read. No second entry is created, and the page ID is not reported as a local edit.

Scenario: A selected page the owner edited locally stays and is reported

- Given: An entry stores the Cosense page ID, has kind diary, and its title starts with `2025-`. Its current body differs from the last imported body. The source has another body.
- When: The owner runs the import with that selection and without an overwrite mark.
- Then: The current body, title, edges, kind, and visibility stay. The fetched body is not stored. The command reports that Cosense page ID as a local edit. No second entry is created.

### Replace a local edit with the current conversion

As the owner, I want a local edit inside my selection to become the current conversion when I run with an overwrite mark, so that a page left on an earlier conversion after a hand edit can be brought forward again. The overwrite is limited to the selection, and an edit stays on a run without the mark.

**Acceptance criteria:**

Scenario: A selection plus an overwrite mark replaces a local edit and reports it as overwritten

- Given: An entry stores the Cosense page ID, has kind diary, and its title starts with `2025-`. Its current body differs from the last imported body. The source updated time may be older than the stored time. The fetched body is not empty.
- When: The owner runs the import with the selection of kind `diary` and title prefix `2025-` and with an overwrite mark.
- Then: The body and title become the fetched text converted to Markdown by the conversion of that run. The immutable ID, kind, visibility, the bookmark URL, the Cosense page ID, and `publishedAt` stay as they were. Edges are rebuilt from that body in the same update. The last imported body becomes the Markdown just stored. The command reports that Cosense page ID as overwritten. It does not report it as a local edit. No second entry is created.

Scenario: An overwrite mark without a selection sends no request and stops the command

- Given: The CLI token is valid. There is no reconvert selection. Only the overwrite mark is present.
- When: The owner starts that import.
- Then: The command prints one usage line and exits with a code other than 0. It sends no request to this host and none to Cosense. The entry, its edges, and the walk record stay unchanged.

Scenario: An overwrite mark does not reach a local edit outside the selection

- Given: Two entries are stored. One has kind diary and the title `2026-01-09`. The other has kind article and the title `2025-01-09`. Both bodies differ from their last imported bodies. The fetched bodies are not empty.
- When: The owner runs the import with the selection of kind `diary` and title prefix `2025-` and with an overwrite mark.
- Then: Both bodies stay, and the fetched bodies are not stored. The command reports each Cosense page ID as a local edit. It reports neither as overwritten.

Scenario: A selection plus an overwrite mark does not replace an empty fetched body

- Given: The fetched body is the empty string. The entry stores the Cosense page ID, has kind diary, and its title starts with `2025-`. Its current body differs from the last imported body. The resulting visibility is public.
- When: The owner runs the import with that selection and with an overwrite mark.
- Then: The previous body and edges stay. The command reports the Cosense page ID as a refused empty body. It reports it neither as a local edit nor as overwritten. The walk continues with the next page. A body of only whitespace is not empty.

Scenario: A page outside the selection follows the rules that apply without a selection

- Given: Two entries are stored. One has kind diary and the title `2026-01-09`. The other has kind article and the title `2025-01-09`. Both bodies equal their last imported bodies, and neither source updated time is newer.
- When: The owner runs the import with the selection of kind `diary` and title prefix `2025-`.
- Then: Neither body is replaced, and neither page ID is reported as a local edit. The selection changes no other decision of that run: a page that is not stored yet is still created, and a stored page with a newer source time is still replaced.

Scenario: When a selected page has an empty fetched body, that page is refused and the walk continues

- Given: The fetched body is the empty string. The entry stores the Cosense page ID, has kind diary, and its title starts with `2025-`. Its current body equals the last imported body. The resulting visibility is public.
- When: The owner runs the import with that selection.
- Then: The previous body and edges stay. The refusal is not reported as a local edit. The command reports the Cosense page ID as a refused empty body. The walk continues with the next page. A body of only whitespace is not empty.

### Leave file URLs in the body

As the owner, I want Gyazo and Cosense file URLs to remain text so that the import does not make a second copy of those files.

**Acceptance criteria:**

Scenario: When the body contains a Gyazo URL or a scrapbox.io file URL, the URL string remains

- Given: The fetched plain text contains an `i.gyazo.com` URL, a `gyazo.com` URL, or a `scrapbox.io/files` URL.
- When: The owner runs the import and the page is stored.
- Then: The stored body still contains that URL string. The host does not upload bytes into the bucket `gyazo-archives`. The host does not copy the `scrapbox.io/files` object. Brackets around a `scrapbox.io/files` URL stay as fetched. Brackets around a Gyazo URL stay as fetched, except when `[[` and `]]` enclose only that URL. That case is the next scenario.

Scenario: When double brackets hold only a Gyazo URL, the stored body uses one pair

- Given: The fetched plain text contains `[[https://gyazo.com/c4de38b02edf21030042353143b4f762]]`, or the same shape with one `i.gyazo.com` URL. Those brackets contain no other text.
- When: The owner runs the import and the page is stored.
- Then: The stored body contains that URL inside one pair, `[URL]`. It does not contain `[[` and `]]` around that URL. The host does not upload bytes into the bucket `gyazo-archives`. A later read does not remove brackets. A code block, a table, and a bracket that contains other text stay as fetched. A `scrapbox.io/files` URL inside `[[ ]]` stays as fetched.

Scenario: When a scrapbox.io file URL later stops being public, this feature has no copy

- Given: A stored body contains a `scrapbox.io/files` URL. That URL later becomes private or expires.
- When: A reader opens the entry.
- Then: This feature has no stored file to show for that URL. The entry body still contains the URL string.

## KPIs

### No numeric target

The parent product sets no percentage target for availability or delivery success. This feature is accepted or rejected by the acceptance criteria above.

- **Current value:** None, because the feature is new
- **Target value:** None
- **Measurement method:** None
- **Measurement period:** None

## Functional requirements

### Write an imported page

**Overview:** One Cosense page becomes one entry, through the same validation as an owner write. The import does not store an entry by a path that skips that validation.

**Input:** A valid CLI token, the Cosense page ID, the title, and the fetched line text.

**Output:** The stored entry, or a refusal that leaves the previous entry and edges unchanged.

#### Applicable conditions

##### Which project and which text

The only source is the public project `https://scrapbox.io/yamanoku/`. Whether a page exists, and its `created` time, come from `https://scrapbox.io/api/pages/yamanoku`. Walk order follows `search/titles`, in the later section. Neither list's elements include the body lines. The fetch reads the plain text from `https://scrapbox.io/api/pages/yamanoku/{title}/text`. The stored body is that text converted to Markdown.

The migration set is the 7663 pages that were in that project list on 2026-12-01. On that day, `https://scrapbox.io/api/pages/yamanoku?limit=1` reported `count` 7663. That `count` excludes pages with no content. The source is [api/pages/:projectname](https://scrapbox.io/scrapboxlab/api%2Fpages%2F:projectname). On that same list, all 7663 pages had a line count and a character count of at least 1. A page's `created` value is Unix seconds. The maximum was 1795149524, which is 2026-11-20T04:38:44Z. A page whose `created` value is later than that integer is not in the migration set. A title that is not in the page list is not in the set either. These 7663 pages are the pages to move. The earlier set was the 7655 pages listed on 2026-11-03, whose maximum `created` was 1793661527. That earlier integer is not the cutoff. The number is not the daily row-write cap. The whole project is not imported inside one request to this host. Each stored page is its own committed write.

##### The public project after the move

After the move, the owner does not update the public project. The replace rules remain. A later run replaces the body when the source updated time is newer and the local body still matches the last import. When the owner selects a reconvert kind and title prefix, a stored page of that kind whose title starts with that prefix is replaced whenever the local body still matches the last import, whether or not the source updated time is newer. A run that also carries the overwrite mark replaces a selected local edit by the same rules.

##### Fields a create sets

A create sets kind to diary when the title is a real calendar date written `YYYY-MM-DD`, and to article otherwise. Visibility is public. An entry already stored from this import follows that same kind: a non-date title is article, and a real date title stays diary. That alignment changes kind only. A later import does not change kind. The immutable ID and the canonical URL follow owner writing. The Cosense page ID is stored and is unique among entries. The body is the fetched lines converted to Markdown. A first line that equals the page title, and a first line that is only `YYYY-MM-DD`, are omitted, together with one blank line after that line. Any other first line remains. A later line that equals the title remains. The bookmark URL is empty. `publishedAt` is the commit time, so the entry is deliverable. The human-readable feeds include it. Public reading decides whether the home calendar links to it. This feature does not send an activity and does not add a delivery record.

The entry's created time is the time the create commits. The entry's updated time is the time a later write commits. Those times are not replaced by the Cosense timestamps. The source updated time is stored beside them and is used only to decide whether a later source copy is newer.

The last imported body is the Markdown of the last write this feature committed for that page. The fetched lines themselves are not stored.

##### The body becomes Markdown

Before the host stores the page, it converts the fetched lines to Markdown. On every line, a fullwidth space in the leading run is a halfwidth space. That run is the halfwidth spaces, tabs, and fullwidth spaces before any other character. A fullwidth space after that run stays as fetched. A blank line separates the surrounding blocks. The conversions below do not run inside a code block or a table.

- A first line that equals the page title is omitted. One blank line immediately after that line is omitted. A later line that equals the title remains.
- A first line that is only `YYYY-MM-DD` is omitted. One blank line immediately after that line is omitted. A date later in the body remains.
- One leading space or tab is one list level. A line with no leading space or tab is not a list item. Consecutive list lines become one list.
- A `>` at the start of the line, after that indent is removed, is a quotation. Consecutive quotation lines become one quotation. An indented quotation stays a list item at that level.
- A span wrapped in `` ` `` stays inline code.
- A line whose text after the leading spaces or tabs is `code:`, and the following lines with a greater indent, until a blank line or a line with the same or a smaller indent, become a fenced code block. The text after `code:` is the fence's info string. That string may contain spaces, as in `code:css`, `code:js`, `code:html`, and `code:template strings.js`. One indent character past the `code:` line is removed from each code line. When the `code:` line is indented, the fence stays a list item at that level.
- A line that starts with `table:` and the following tab-separated lines become a pipe table. The first row is the header. The name after `table:` is that table's caption.
- `[[text]]`, `[* text]`, `[** text]`, `[*** text]`, and `[**** text]` become bold. In Cosense the number of asterisks is the size of the text, and the outline of a page is the indent. Markdown on this host has no text size. `[[URL]]` whose text is only one `gyazo.com` or `i.gyazo.com` URL is not bold. The Gyazo rule below stores `[URL]`.
- `[/ text]` becomes italic. `[/* text]` becomes bold and italic. `[- text]` becomes strikethrough.
- `[page title]` becomes `[page title](/path)`. The path is the view path: spaces in the title become `_`, then the title is percent-encoded. When the title ends with `#` and a 24-hex line id, the path is the title before that `#`, and the `#` plus the line id stay a URL fragment. That `#` is not percent-encoded. The link text stays the bracket text, including the `#` and the line id. A title that starts with `#` and has no line id is percent-encoded with the `#`, as in `[#ほげほげ]`. A `#tag` outside brackets stays the fetched string. `#2016 年にリメイクした` stays that string.
- A bare `http` or `https` URL, `[URL title]`, and `[title URL]` become a Markdown link. An image URL becomes `![](URL)`. When one bracket holds both a link and an image, the image is wrapped in that link.
- A URL on `i.gyazo.com`, `gyazo.com`, or `scrapbox.io/files` stays the fetched bracket or URL string. When `[[` and `]]` enclose only one `gyazo.com` or `i.gyazo.com` URL, import stores `[URL]` once, in this conversion. A code block, a table, a `scrapbox.io/files` URL, and a bracket that contains other text keep the fetched brackets. A later read does not remove brackets.
- `[/project]` becomes `[project](https://scrapbox.io/project)`. `[/project/page title]` becomes a Markdown link whose text is the page title and whose URL is `https://scrapbox.io/project/` plus the percent-encoded page title. When that page title ends with `#` and a 24-hex line id, the `#` and the line id stay a URL fragment and are not percent-encoded. The project name is the first path segment. A space after `/`, as in `[/ text]`, is italic and is not this link. The link is not an edge on this host.
- `[name.icon]`, `[$ formula]`, and a line that starts with `$` or `%` stay the fetched string.

##### Fields a later import keeps

A successful replace writes the fetched title and body and rebuilds the edges in the same update. It leaves kind, visibility, the bookmark URL, the Cosense page ID, and the immutable ID unchanged. A title change follows the rename rules in owner writing. This feature does not clear a delivered record. It does not change another entry's body.

An owner write that is not this import also leaves the Cosense page ID in place, as owner writing requires. This feature does not delete an entry. After the owner deletes the entry, a later import of the same Cosense page ID creates a new entry with a new immutable ID.

#### Exceptional behavior

##### The CLI token does not verify

A run without a valid CLI token stores nothing and does not advance the completed-page record. The refusal matches an unverified owner write.

##### The body is empty

An empty body is the empty string. Whitespace only is not empty. A create that would be public with an empty body stores no entry. An update that would stay public with an empty body leaves the previous body and edges. The page is reported as a refused empty body, not as a local edit. The walk continues at the next page.

##### The store does not commit

When the write does not commit, the entry and its edges stay as they were. The page is not recorded as completed. A refusal because the free allowance is exhausted waits until 00:00 UTC. The response the owner sees is distinguishable from an authentication failure. The app does not move onto a paid plan.

### Walk, retry, and resume

**Overview:** The CLI walks the project list. It stores only pages in the migration set. An unfinished walk continues. A finished walk can be run again from the start.

**Input:** The owner starts the import from the CLI, optionally with a reconvert selection of a kind and a title prefix, and, only with that selection, an overwrite mark.

**Output:** Stored pages, a continued or restarted walk, and the reported page IDs described below.

#### Applicable conditions

##### List order

The walk follows the project list. When one list response does not contain the rest of the list, the next list request continues from that response. The continuation uses the `X-Following-Id` header of the `search/titles` response. Pages are handled in that list order.

A page whose write committed is recorded as completed for the current walk. The record is the Cosense page ID.

##### Unfinished and finished walks

While the walk has not finished, the next run continues after the last completed page ID. It does not fetch those completed pages again.

When the walk has finished, the next run reads the list from the start and applies the replace and report rules. It does not create a second entry for a Cosense page ID that is already stored. A page outside the migration set is not stored and is not reported as a refusal.

#### Exceptional behavior

##### The source asks for a retry

HTTP 429 with `Retry-After` waits for that header, then retries the same list request or the same page text. HTTP 429 without the header, and any 5xx response, wait 60 seconds and retry the same request. The wait is not inserted between successful fetches. The page is not recorded as completed before the retry succeeds. The app does not move onto a paid plan.

##### One page is not available

When one page's text request fails with a status other than 429 or 5xx, the run does not store a new body for it and does not delete an existing entry. The page is not recorded as completed. The command reports the Cosense page ID. The walk continues with the next page. This includes a page the source no longer has.

##### The list itself is refused

When the list request fails with a status other than 429 or 5xx, the run stops. It does not mark new pages as completed. The unfinished cursor stays where it was.

### Report a page that was not written

**Overview:** The owner sees which Cosense page IDs were not written, and why, without receiving the page body in that report.

**Input:** The result of a page the walk did not commit.

**Output:** The Cosense page ID and which of the outcomes below it is.

#### Applicable conditions

##### Local edit

The current body differs from the last imported body. The source body is not written. The report calls the page ID a local edit. While that difference remains, a newer source body does not enter. Kind and visibility stay. A difference in title alone, while the body still equals the last imported body, is not a local edit. The replace rules can still update the title from the source when the source body is newer.

##### Overwritten local edit

The current body differs from the last imported body. The run carries a reconvert selection that this entry matches, and the run carries the overwrite mark. The fetched body is not empty. The report calls the page ID overwritten. This outcome is distinct from a local edit and from a refused empty body. An edit outside the selection, and an edit on a run without the mark, are reported as a local edit instead.

Once a page has moved onto this host, this host's body is canonical after a local edit. A run that carries no reconvert selection and no overwrite mark adopts no newer Cosense body over that edit. Only the run that carries both replaces a selected edit, and it reports that page ID as overwritten. This decision leaves the create, resume, and matching-body replace rules above unchanged.

##### Refused empty body

The fetched body is empty and the resulting visibility is public. The report calls the page ID a refused empty body. This outcome is distinct from a local edit.

##### Page text not available

The page text request failed as described above. The report calls the page ID not available. This outcome is distinct from a local edit and from a refused empty body.

The report does not include the entry body, the last imported body, or the CLI token.

## Data requirements

### Required data

- **Imported entry:** The entry fields owner writing stores, including kind, visibility, title, body, immutable ID, canonical URL, and bookmark URL. A create from this feature is a public diary when the title is a real calendar date written `YYYY-MM-DD`, and a public article otherwise. A later import does not use those fields to change kind, visibility, or the bookmark URL.
- **Cosense page ID:** The external identity of the source page. At most one entry holds a given page ID. The owner’s manual write does not clear it. This feature does not show it as a field the owner types. It remains for as long as that entry exists.
- **Last imported body:** The line text committed by the last successful import of that page. It is kept so a later local edit can be recognized. It is replaced only when a later import commits. It is not a separate public page.
- **Source updated time:** The updated time read from Cosense when the last successful import committed. It is compared as the source time, not as the entry's updated time. It is replaced only when a later import commits.
- **Reconvert selection:** The kind, the title prefix, and the overwrite mark the owner passes to one run. They are stored on no entry and are read for that run only.
- **Walk cursor:** The last Cosense page ID completed in the current unfinished walk, and whether that walk has finished. An unfinished walk uses it to continue. A finished walk starts from the list head on the next run.

### Relationships

One Cosense page ID corresponds to at most one entry. That entry has one last imported body and one source updated time. The walk cursor is the position in the project list, not a field of every entry. Edges belong to the entry and follow owner writing. A public diary and a public article are deliverable entries. This feature does not send an activity when it creates one, or when it changes a stored non-date import from diary to article.

### Personal information

An imported title or body may name the owner or another person. The create stores the page as public, so that text is world-readable. The source project is already public. This feature collects no account data.

The report of page IDs is for the owner running the CLI. It is not a public response. The CLI token value does not appear in the report, in a public response, or in the repository.

## External service dependencies

- **Cosense, public project `https://scrapbox.io/yamanoku/`**
  - **Related user stories:** Import a new page, Continue the list and recheck it, Keep a local edit, Reconvert a stored page with the current conversion, Replace a local edit with the current conversion, Leave file URLs in the body
  - **Reason for dependency:** The pages and the plain-text bodies come from this project. The list does not include the body lines.
  - **Contractual and usage decisions:** The source is this public project only. This feature does not add a paid Cosense plan. HTTP 429 follows `Retry-After` when that header is present. A 429 without the header, and a 5xx response, wait 60 seconds and retry the same request. The app does not move itself onto a paid plan.

- **Cloudflare D1, through the owner write**
  - **Related user stories:** Import a new page, Continue the list and recheck it, Reconvert a stored page with the current conversion, Replace a local edit with the current conversion
  - **Reason for dependency:** Each stored page is a write of an entry and its edges.
  - **Contractual and usage decisions:** When the next page does not fit in the remaining free daily write allowance, or a write is refused because the allowance is exhausted, the page is not completed and the run waits until 00:00 UTC. Stored rows remain. The app does not move itself onto a paid plan.

## Security considerations

The import runs with the owner's CLI token. A run that does not verify the token stores nothing and does not advance the walk. HTTP signatures do not authorize the import. Browser authentication is not the credential for this command.

The report lists Cosense page IDs to the owner and does not include entry bodies or the token value. Pages this feature creates are public. A local edit that stays in place keeps the visibility the owner already set, and an overwrite run changes no visibility either.

## Open questions

Whether the edge rules match the link range on the Cosense screen stays the open question in owner writing. This feature uses those rules and does not change them.
