# Owner writing

[日本語](requirements.ja.md)

## About this document

The owner creates, updates, publishes, deletes, and reads entries from the browser and the CLI under the same rules. The canonical URL is fixed once at creation and stays when the title changes. The body and the edges made from that body commit in the same update.

The parent product is [weblog.yamanoku.net](../../product.md). Which host serves a path, and where a save redirects, is in [Write host](../write-host/requirements.md).

### Scope

- Owner create, update, publish, return to draft, delete, get-one, and list
- Browser authentication of the owner, and the CLI token
- Immutable IDs, canonical URLs, view paths, and redirects after a rename
- Keeping draft bodies out of unauthenticated responses
- Making edges from the body and committing them with the entry
- The edit screen runs in the browser after the first HTML. Submitting the fields uses the same write rules as the CLI

### Out of scope

- The format, page size, and presentation of human-readable feeds and the HTML of an empty page. The public-reading feature decides those. This feature still forbids putting a draft body on those responses.
- The ActivityPub actor, Follow, signatures, and sending activities. This feature records the state needed to decide delivery. It does not send activities.
- Putting a bookmark's external URL into the body of a delivered Note as a link. This feature stores that URL as a field separate from the body.
- Bulk import from Cosense, retries, and merging a local edit with a newer source page. When import writes an entry, it passes this feature's validation and the same entry-and-edge update boundary. Import has no path that stores an entry directly.
- Public image URLs, rendering of notation other than links, and the ORM. Attaching the one note image is in scope. The public URL and the bytes a reader receives are in [Public reading](../public-reading/requirements.md).
- More than one image on a note, and an image on a reply. An article, a bookmark, and a page may have many images. The CLI does not send those images.
- More than one owner, signup, and merging fields from concurrent edits.

## User stories

### Create an entry

As the owner, I want to create an entry from the browser or the CLI so that articles, short posts, bookmarks, and pages live on one host and the canonical URL is fixed once.

**Acceptance criteria:**

Scenario: When the required fields are present, the host stores the entry and issues a stable canonical URL

- Given: The request is verified as the owner by browser authentication or a valid CLI token. No entry has the new immutable ID.
- When: The owner submits kind, title, body, and visibility. When the kind is bookmark, the owner also submits an external URL.
- Then: One entry exists. The immutable ID is issued once at creation. The canonical URL is `https://weblog.yamanoku.net/e/{id}`. A later title change does not change this URL.

Scenario: When a title-required kind has an empty title, the host stores nothing

- Given: The request is verified as the owner.
- When: The owner submits kind article, bookmark, or page with an empty title. A title of surrounding whitespace only is empty.
- Then: The host creates no entry and no edges. The response lets the owner distinguish that the refusal is the missing title.

Scenario: When a bookmark has no external URL, the host stores nothing

- Given: The request is verified as the owner.
- When: The owner submits kind bookmark, a title, and a body, and does not submit an external URL.
- Then: The host creates no entry and no edges. The response lets the owner distinguish that the refusal is the missing external URL.

Scenario: When a note has no title, the host stores an entry whose only public URL is the canonical URL

- Given: The request is verified as the owner.
- When: The owner submits kind note, an empty title, a body, and a visibility.
- Then: The host stores the entry. The only URL an unauthenticated reader can open is the canonical URL. This note is not the resolution target of a title reference from another body.

### Update an entry

As the owner, I want to update the body, title, kind, and visibility of the same entry so that the canonical URL stays, the content is replaced, and links in the body remain as edges.

**Acceptance criteria:**

Scenario: When a later write commits, its fields replace the entry

- Given: One entry exists. Two owner writes commit to that entry in order.
- When: The later write submits kind, title, body, visibility, and external URL.
- Then: Those five fields become the later write's values. The host does not merge them with the earlier write. The immutable ID and canonical URL stay. This write does not remove a Cosense page ID.

Scenario: When an update fails validation, the previous body and edges remain

- Given: An entry and the edges made from its body are committed.
- When: The owner submits an update that changes the kind to one that requires a title, with an empty title.
- Then: The entry's body, title, kind, visibility, and edges stay as they were before the update.

Scenario: When a public write has an empty body, the host stores nothing

- Given: The request is verified as the owner.
- When: The owner submits visibility public and an empty body for an article, a note, or a page.
- Then: A create does not make an entry. An update leaves the previous body and edges. The response is not an authentication failure. A bookmark is not this refusal.

Scenario: When a draft write has an empty body, the host stores the empty string

- Given: The request is verified as the owner.
- When: The owner submits visibility draft and an empty body.
- Then: The host stores the body as the empty string. A change from public to draft also stores the empty string.

Scenario: When the body contains a page reference, the entry and the edge commit together

- Given: A public entry has the current title `Luma AI`.
- When: The owner saves another entry whose body contains `[Luma AI]` outside a code block.
- Then: The new body and an edge with the source immutable ID, the written title `Luma AI`, and the target immutable ID are readable together. A reader cannot see only the new body, or only the new edge.

Scenario: When brackets are an external URL or decoration, the host stores no edge

- Given: The request is verified as the owner.
- When: The owner saves a body that contains `[https://example.com]`, `[GitHub.icon]`, and `[*強調]`.
- Then: The host stores the entry. It creates no edges from those brackets. The line text remains.

Scenario: When the title changes, the canonical URL stays and the old path redirects

- Given: A public entry has a view path and a canonical URL for its immutable ID.
- When: The owner updates it to a new title that does not collide.
- Then: The canonical URL stays. The old title remains as a past title. The old title's path redirects with 301 to the new view path. Bodies of other entries, and the title strings stored on their edges, stay unchanged.

Scenario: When view paths collide, both entries are public only at their canonical URLs

- Given: A public entry titled `A B` has a view path.
- When: The owner saves a public entry titled `A_B`.
- Then: Neither entry receives a view path. Both are read at their canonical URLs. The path that `A B` had redirects with 301 to that entry's canonical URL.

### Open the saved page

As the owner, I want a successful save from the create screen or the edit screen to open that entry's page, so that I see the page I just wrote.

**Acceptance criteria:**

Scenario: When a public save has a view path, the response opens that path

- Given: The request is verified as the owner. One public article, bookmark, or page has a view path.
- When: The owner saves it from GET `/edit/{id}` and the save succeeds.
- Then: The response redirects with 302 to that view path. The path segment is percent-encoded. The response does not stay on GET `/edit/{id}`.

Scenario: When a public save has no view path, the response opens the canonical URL

- Given: The request is verified as the owner. The saved entry is public and has no view path. A public note is this case.
- When: The owner saves that entry from the note field, from GET `/new`, or from GET `/edit/{id}`.
- Then: The response redirects with 302 to GET `/e/{id}`. A note does not open GET `/?posted={id}`.

Scenario: When a draft save succeeds, the owner opens the canonical URL

- Given: The request is verified as the owner.
- When: The owner saves a new article or bookmark as draft, or saves an existing article or bookmark as draft.
- Then: The response redirects with 302 to GET `/e/{id}`. The owner sees the body there and can tell that the entry is a draft. An unverified request for that URL matches a missing entry. The view path does not return the draft body.

Scenario: When the save is refused, the response does not open the entry page

- Given: The request is verified as the owner.
- When: The owner submits a save that this feature refuses.
- Then: The host does not apply that save. The response does not redirect to the entry page.

### See saved articles on the edit screen

As the owner, I want the logged-in edit screen to list draft articles too, so that I can open an unpublished article and save a new visibility.

**Acceptance criteria:**

Scenario: The edit screen lists draft articles too

- Given: The request is verified as the owner. One article is draft and another is public. One note exists.
- When: The owner opens GET `/edit/entries`.
- Then: Both articles appear, newest `createdAt` first. The same timestamp is broken by descending immutable ID. The rows are a table. The headings are `ページタイトル・内容`, `移動`, `編集`, and `削除`. Each `ページタイトル・内容` cell shows the title and the visibility. `移動` opens that public article's permalink. A draft row does not show `移動`. `編集` opens its existing edit screen. `削除` submits that article row. The note is not in this list. This response does not include the article create form or the bookmark create form. The unauthenticated home page does not include the draft body.

Scenario: A list page shows ten rows

- Given: The request is verified as the owner. Eleven articles have different creation times.
- When: The owner opens GET `/edit/entries`, then opens `?page=2`.
- Then: The first response shows only the ten newest articles in the table. It links to the next page. `?page=2` shows only the remaining article. The previous-page link is GET `/edit/entries` without `page`. The diary, bookmark, and note lists use the same size and `page` query. A missing, empty, or non-positive `page` is the first page. A page past the end shows no rows and links to the first page. Ten rows or fewer show no page links.

Scenario: Open category lists from the edit home

- Given: The request is verified as the owner.
- When: The owner opens GET `/edit`.
- Then: Links to the Diaries, Entries, Bookmarks, and Notes lists are present. List contents are not included in this response. The create link remains available. The CLI token form is not on this page.

### Look at the edit screen on the local dev server

As the owner, I want GET `/edit` on the local dev server to open without Cloudflare Access, so that I can look at the screen. Writes stay refused.

**Acceptance criteria:**

Scenario: The local dev server shows the edit screen and still refuses a write

- Given: The process is the local dev server. Access is not in front of it. The request has no JWT. One draft article is stored.
- When: The owner opens GET `/edit`.
- Then: The response is the edit screen and includes that draft. GET `/edit/*`, GET `/new`, and GET `/mypage` on that process also open. POST `/edit`, POST `/edit/*`, and POST `/new` return 404 and store nothing. Preview and the deployed Worker return 404 for those requests when Access cannot verify the owner.

### Open the my page after sign-in

As the owner, I want the post-authentication operation screen to be a my page, so that login is only the entry point for authentication and authorization, not a page.

**Acceptance criteria:**

Scenario: Navigating to `/login` asks Access to verify the owner

- Given: The request is not verified as the owner. Access is in front of GET `/login`.
- When: The owner opens GET `/login`.
- Then: Access asks the owner to authenticate. The Worker does not return the edit screen or a draft body.

Scenario: After Access verifies the owner, GET `/login` redirects to the my page

- Given: The request is verified as the owner.
- When: The owner opens GET `/login`.
- Then: The response redirects to GET `/mypage`. No `/login` page content is displayed.

Scenario: The verified my page shows the existing post-login operation screen

- Given: The request is verified as the owner.
- When: The owner opens GET `/mypage`.
- Then: The response shows the operation screen formerly returned by GET `/login`, named “マイページ”. It does not include a draft body. It includes a form that posts to POST `/edit/tokens`. That form does not show a token value.

Scenario: An unverified edit or create request is 404

- Given: The request is not verified as the owner. The process is not the local dev server's GET exception for looking.
- When: The caller requests `/edit`, `/edit/*`, `/new`, or `/new/*`.
- Then: The response is 404. It does not include a draft body. Nothing is stored.

Scenario: The shared header links to login

- Given: The response is an HTML page from this host.
- When: The caller reads the header.
- Then: When unverified, the header links to GET `/login` and shows a login icon with accessible name ログイン. When verified, it links to GET `/mypage` and shows a user icon with accessible name マイページ. If the state cannot be determined, it shows the unverified state. On GET `/mypage`, the link is marked as the current page.

### Post a note from the create screen

As the owner, I want the note create form on GET `/new`, so that a body becomes a public note with no title and I can see its canonical URL. GET `/` does not show that form. The article list and the notes list stay on the edit screen.

**Acceptance criteria:**

Scenario: The home page omits the note field

- Given: One deliverable entry exists.
- When: The caller opens GET `/`, verified as the owner or not.
- Then: The response is 200. The note field is absent. The response does not include a draft body. The calendar is the same either way.

Scenario: When the note create form has a body, the host stores a public note and shows the canonical URL

- Given: The request is verified as the owner. GET `/` does not show the note field. GET `/edit` shows the article list and does not show the article create form or the note field. GET `/new` includes the note create form on the note tab. With no `title` query, the first response shows the diary create form and hides that note form until the owner chooses the tab.
- When: The owner submits a body from the note create form and does not submit a title.
- Then: The stored note has kind note, an empty title, the submitted body, and visibility public. It has no view path. No article is created. When no diary is titled with the Tokyo date of this note's `created_at`, the host also stores the public diary from Ensure a dated diary. The response redirects with 302 to GET `/e/{id}` of that note. The article list does not include this note. The notes list does. An unauthenticated request for the canonical URL returns the body. GET `/` does not show the note field.

Scenario: When the note create form body is empty, the host stores nothing and shows the refusal

- Given: The request is verified as the owner.
- When: The owner submits an empty body from the note create form and does not attach an image.
- Then: The host stores no entry. The response lets the owner distinguish that the refusal is the empty body. This is not an authentication failure. A body of only whitespace is not empty.

Scenario: When the owner uses the article form, the host stores the selected visibility

- Given: The request is verified as the owner. The article create form shows a visibility select. The options are Public and Draft. Public is selected.
- When: The owner submits a title and a non-empty body and leaves visibility public.
- Then: The stored article has kind article and visibility public. The posted date was empty, so `publishedAt` and `created_at` are the commit time. `updated_at` is that same time. The view path follows the same title rule as an article update. No note is created. When no diary is titled with the Tokyo date of this article's `created_at`, the host also stores the public diary from Ensure a dated diary. The response redirects with 302 to that view path when one exists, and otherwise to GET `/e/{id}`. It does not stay on the create form.

Scenario: When the owner selects draft on the article form, the host stores a draft article

- Given: The request is verified as the owner.
- When: The owner selects draft and submits a title and a body from the article create form. The body may be empty.
- Then: One entry is stored with kind article and visibility draft. It has no `publishedAt` and no view path. No note is created. The response redirects with 302 to GET `/e/{id}`.

Scenario: When the article form is public and the body is empty, the host stores nothing

- Given: The request is verified as the owner.
- When: The owner submits visibility public and an empty body from the article create form.
- Then: The host stores no entry. The response lets the owner distinguish that the refusal is the empty body. A body of only whitespace is not empty.

Scenario: When the entry form names a posted day, the host stores that midnight in Tokyo

- Given: The request is verified as the owner. The entry create form shows a date input labeled Posted. It starts empty. It is not required. The hint says that an empty field uses the time of the save.
- When: The owner submits a title, a non-empty body, visibility public, and the date `2026-11-26`.
- Then: The stored article has kind article and visibility public. `created_at` and `publishedAt` are `2026-11-25T15:00:00.000Z`, which is 00:00:00 on that day in `Asia/Tokyo`. `updated_at` is the commit time. The Tokyo date of `created_at` is `2026-11-26`. When no diary is titled `2026-11-26`, the host also stores the public diary from Ensure a dated diary. The response redirects with 302 to the view path when one exists, and otherwise to GET `/e/{id}`.

Scenario: When the entry form names a future day and draft, the host keeps that day and publishes later at the commit time

- Given: The request is verified as the owner.
- When: The owner submits visibility draft, a title, and the date `2099-01-01` from the entry create form. The body may be empty.
- Then: One entry is stored with kind article and visibility draft. `created_at` is `2098-12-31T15:00:00.000Z`. It has no `publishedAt` and no view path. A later save that makes this entry public sets `publishedAt` to that later commit time and leaves `created_at` unchanged. That public save also stores the dated diary when Ensure a dated diary applies.

Scenario: When the entry form names a day that is not on the calendar, the host stores nothing

- Given: The request is verified as the owner.
- When: The owner submits a title, a non-empty body, and the date `2026-02-31` from the entry create form.
- Then: The host stores no entry. The response lets the owner distinguish that the refusal is `invalid_posted_date`. A date of only whitespace is empty, and the host uses the commit time.

### Post a diary

As the owner, I want the new-entry screen to open on a diary whose title is today's date in Tokyo, so that a dated post is a diary and a long article stays an entry.

**Acceptance criteria:**

Scenario: When GET /new has no title query, the diary tab is selected and the title is today's Tokyo date

- Given: The request is verified as the owner. No `title` query is present.
- When: The owner opens GET `/new`.
- Then: The diary tab is selected. The diary Title input is the current date in `Asia/Tokyo`, written `YYYY-MM-DD`. The entry, bookmark, and note tabs are present and hidden until chosen. The host stores no entry.

Scenario: When the owner publishes a diary, the host stores a deliverable diary

- Given: The request is verified as the owner. The diary form shows Public and Draft, with Public selected.
- When: The owner submits the date title and a non-empty body and leaves visibility public.
- Then: One entry is stored with kind diary and visibility public. `publishedAt` is the commit time. The view path follows the same title rule as an article update. The diary list on GET `/edit` includes it. The article list does not. The response redirects with 302 to that view path when one exists, and otherwise to GET `/e/{id}`.

Scenario: When the diary form is public and the body is empty, the host stores nothing

- Given: The request is verified as the owner.
- When: The owner submits visibility public and an empty body from the diary form.
- Then: The host stores no entry. The response lets the owner distinguish that the refusal is the empty body.

Scenario: When a title query is present, the entry tab is selected

- Given: The request is verified as the owner.
- When: The owner opens GET `/new?title=` plus a percent-encoded title.
- Then: The entry tab is selected. Its Title input is that title. The diary Title input remains the Tokyo date. The host stores no entry.

Scenario: Reclassifying a stored page or a date-titled article does not send an activity

- Given: A public page exists with no `publishedAt`. A public article exists whose title is exactly `YYYY-MM-DD`. A public article exists whose title is not that form.
- When: The host reclassifies stored rows.
- Then: The page and the date-titled article have kind diary. The page's `publishedAt` is its created time. The date-titled article keeps its `publishedAt`. The other article stays kind article. No delivery record is added. No activity is sent. A public diary is deliverable on the same rule as a public article.

### Ensure a dated diary

As the owner, I want a public article or bookmark to leave a diary for the Tokyo date of its `created_at` when that date has no diary yet, so that the diary page lists that day's entries and the pages linked from the diary.

**Acceptance criteria:**

Scenario: When a public article is the first entry of that date, the host stores a diary of page links

- Given: The request is verified as the owner. No diary is titled `2026-11-26`. No public article or bookmark has `created_at` on that Tokyo date.
- When: The owner saves a public article whose `created_at` is `2026-11-25T15:00:00.000Z`. The title is `Alpha`. The view path is `Alpha`.
- Then: The article is stored. A second entry is stored with kind diary, visibility public, and title `2026-11-26`. It stores no Cosense page ID. `publishedAt` and `created_at` are the commit time. The view path is `2026-11-26`. The body is `[Alpha](/Alpha)`. An unauthenticated GET `/2026-11-26` is 200. After the body, the heading is `当日書いたコンテンツ` and the link is Alpha. After that list, the heading is `関連ページ` and the link is Alpha. The home calendar for that month links that date to `/2026-11-26`. Alpha's public page lists this diary under `関連ページ`.

Scenario: When a public bookmark is saved on a date with no diary, the host stores the same kind of diary

- Given: No diary is titled with the Tokyo date of the new entry's `created_at`.
- When: The owner saves a public bookmark.
- Then: That bookmark is stored. A public diary titled with that Tokyo date is stored. Its body is one Markdown link for each entry the same-day list includes, oldest `created_at` first, then ascending id. The link text and the path are that same-day link's text and target. A `]` or a line break in the text is stored as a space. The diary's view path follows the article title rule.

Scenario: When a public note is saved, the host does not add it to the dated diary

- Given: No diary is titled with the Tokyo date of the note's `created_at`. A second date already has a public diary whose body equals the generated link list.
- When: The owner saves a public note that is not a reply, once on the date with no diary and once on the date that already has one.
- Then: Each note is stored. The date that had no diary still has none. The existing diary keeps its body, title, visibility, `publishedAt`, `created_at`, and `updated_at`. Neither note is in that diary's same-day list.

Scenario: When a later public entry is saved and the diary body is still the generated list, the host replaces the list

- Given: The public diary titled with that date has a body equal to the generated link list. One public article is already in the list.
- When: The owner saves another public article or bookmark whose `created_at` falls on that Tokyo date.
- Then: The diary title, visibility, `publishedAt`, and `created_at` stay. The body becomes the new generated list. `updated_at` is this commit time. The new entry is stored.

Scenario: When the owner has changed the diary body, a later save does not replace it

- Given: A public diary is titled with that date. Its body is not the generated link list.
- When: The owner saves a public article whose `created_at` falls on that Tokyo date.
- Then: The article is stored. The diary body stays the text the owner left. No second diary with that title is stored.

Scenario: When a draft diary has that title, the host does not add another diary

- Given: A draft diary is titled `2026-11-26`.
- When: The owner saves a public article whose `created_at` falls on that Tokyo date.
- Then: The article is stored. The draft diary stays a draft, and its body stays. No second diary titled `2026-11-26` is stored.

Scenario: When more than one diary has that title, the host does not add or change one

- Given: Two diaries are titled `2026-11-26`.
- When: The owner saves a public bookmark whose `created_at` falls on that Tokyo date.
- Then: The bookmark is stored. Both diaries stay as they were.

Scenario: A draft, a reply, a diary save, a note, and a Cosense row do not ensure a diary

- Given: No diary is titled with the Tokyo date of `created_at`.
- When: The owner saves a draft article, a reply, a diary, or a note, or saves an entry that stores a Cosense page ID.
- Then: No diary titled with that date is created by this save.

Scenario: When the save is refused, no diary is created

- Given: No diary is titled with the Tokyo date the article would have used.
- When: The owner submits a public article with an empty body.
- Then: The host stores no entry.

Scenario: When other entries remain, removing one refreshes the list

- Given: The public diary body equals the generated list for two public articles on that date.
- When: The owner deletes one of those articles, or saves it as a draft.
- Then: The diary stays public. Its body becomes the generated list for the remaining entries. `publishedAt` stays.

Scenario: When the generated list would become empty, the host does not clear the diary

- Given: A public diary's body equals the generated list for the one public article on that date.
- When: The owner deletes that article, or saves it as a draft.
- Then: The diary remains public. Its body stays that link list.

### Attach one image to a note

As the owner, I want to attach one image from the note create form, with a control or by pasting, and to write alternative text for it, so that the public note shows that image with the text I typed. A second acceptable image replaces the first before I submit and keeps the alternative text already typed. An image without alternative text is not stored. The reply field does not attach an image.

**Acceptance criteria:**

Scenario: When the owner chooses or pastes an image, the field shows it before submit

- Given: The request is verified as the owner. GET `/new` shows the note create form.
- When: The owner chooses one JPEG, PNG, GIF, or WebP file from the attach control, or pastes one image into the field.
- Then: The field shows that image. The body text is unchanged. The host has not stored a note yet.

Scenario: When another acceptable image is chosen or pasted, it replaces the first

- Given: The note field already shows one image. The owner has not submitted.
- When: The owner chooses or pastes another acceptable image.
- Then: The field shows only the new image. Alternative text already typed stays in the field.

Scenario: When the owner removes the image, the submit includes no image

- Given: The note field shows one image and a body.
- When: The owner removes the image and submits.
- Then: The stored note has that body and no image.

Scenario: When the owner submits a body and one image, the public note shows both

- Given: The request is verified as the owner.
- When: The owner submits a body, one acceptable image, and alternative text from the note field.
- Then: One public note is stored. The body is the submitted text and does not gain an image URL or the alternative text. The title is empty. The canonical page shows that body and one image under it. GET `/` does not show the note. The image alt is that text. No article is created. [Public reading](../public-reading/requirements.md) returns the image bytes.

Scenario: When the owner submits only an image, the host stores a public note

- Given: The request is verified as the owner.
- When: The owner submits an empty body, one acceptable image, and alternative text.
- Then: One public note is stored with an empty body and that image. The canonical page shows the image with that text as its alt. GET `/` does not show the note. This is not the empty-body refusal.

Scenario: When an image has no alternative text, the host stores nothing

- Given: The request is verified as the owner. The note field shows one acceptable image.
- When: The owner submits that image with no alternative text, or with only whitespace.
- Then: The host stores no entry and does not keep the image bytes. The owner can tell this refusal from the empty-body refusal.

Scenario: When the alternative text is longer than 1500 Unicode scalar values, the host stores nothing

- Given: The request is verified as the owner. The note field shows one acceptable image.
- When: The owner submits alternative text longer than 1500 Unicode scalar values.
- Then: The host stores no entry. Surrounding whitespace is not part of that count. The owner can tell this refusal from a missing alternative text.

Scenario: When the file is not an accepted image or is larger than 8 MiB, the host stores nothing

- Given: The request is verified as the owner. The field may already show an acceptable image.
- When: The owner submits a file that is not JPEG, PNG, GIF, or WebP, or a file larger than 8 MiB.
- Then: The host stores no entry. The owner can tell this refusal from the empty-body refusal. The file does not replace an image the field already shows.

Scenario: When the request carries more than one image, the host stores nothing

- Given: The request is verified as the owner.
- When: The note field submits more than one image.
- Then: The host stores no entry. The owner can tell that only one image is allowed.

Scenario: When the image bytes cannot be stored, the host stores no note

- Given: The owner submits one acceptable image.
- When: The byte store refuses the write.
- Then: The host stores no entry. The response is not a successful save and is not the empty-body refusal.

Scenario: When a note with an image is deleted, the image is no longer public

- Given: A public note has one image.
- When: The owner deletes that note.
- Then: A reader cannot retrieve those image bytes. The canonical URL follows the delete rules for a note.

Scenario: The reply field does not attach an image

- Given: The request is verified as the owner. A public note is open.
- When: The owner reads the reply field and submits a reply body.
- Then: The reply field has no image control. The stored reply has no image.

Scenario: The edit screen opens a note image from the list

- Given: The request is verified as the owner. One note has an image and another does not.
- When: The owner opens GET `/edit/notes` and uses `移動` on the note that has an image.
- Then: The note list is a table and does not render either image. `移動` opens that note at GET `/e/{id}`, and that page shows the image and its alternative text. Neither note opens the article edit screen.

### Attach images to an article or a bookmark

As the owner, I want to attach many images to an article or a bookmark, and to place any of them in the Markdown body. A public article shows an image only where that Markdown places it. A public bookmark shows the images under the body and also where I placed them. Alternative text may be left empty. A note stays one image, and that text stays required.

**Acceptance criteria:**

Scenario: When the owner chooses or pastes images, the form shows them before submit

- Given: The request is verified as the owner. The article or bookmark form is open.
- When: The owner chooses more than one JPEG, PNG, GIF, or WebP file, or pastes image files into the form.
- Then: The form shows those images in that order. The body text is unchanged. The host has not stored the entry yet. A paste that contains an image does not insert the clipboard text.

Scenario: When alternative text is empty, the host stores the image

- Given: The request is verified as the owner. The form shows an acceptable image.
- When: The owner submits that image with no alternative text, or with only whitespace.
- Then: The image is stored. The stored text is empty. The public image alt is empty. This is not the note rule that refuses a missing alternative text.

Scenario: When alternative text is longer than 1500 scalar values, the host stores no change

- Given: The request is verified as the owner. The form shows an acceptable image.
- When: The owner submits alternative text longer than 1500 Unicode scalar values.
- Then: The host does not store that submit. An existing entry is left as it was. The owner can tell this refusal from an empty body.

Scenario: When the file is not an accepted image or is larger than 8 MiB, it is not added

- Given: The form may already show acceptable images.
- When: The owner chooses or pastes a file that is not JPEG, PNG, GIF, or WebP, or a file larger than 8 MiB.
- Then: That file is not shown. Images already shown stay. The host stores nothing from that file.

Scenario: When the owner submits, a bookmark lists the images under the body and an article does not

- Given: The request is verified as the owner.
- When: The owner submits an article or a bookmark with several acceptable images.
- Then: The entry stores those images in the submitted order. The body is the submitted text. The host does not add an image URL or alternative text unless the owner placed that Markdown. A public bookmark lists every stored image under that body. A public article does not list stored images under the body. A draft image is not returned on the public image URL.

Scenario: When the owner places an image in the body, a bookmark still lists it and an article does not

- Given: The form shows an image.
- When: The owner uses the control labeled `本文に入れる`.
- Then: The body gains a Markdown image at the cursor. The label is the alternative text then in the field, and `]` and line breaks in that copy become spaces. The stored alternative text is unchanged. A public article shows that image only in the body. A public bookmark shows that image in the body and again under the body.

Scenario: When the owner removes an image, the body is not rewritten

- Given: The form shows an image, and the body may already contain its Markdown.
- When: The owner removes the image and submits.
- Then: That image is not stored. The body remains the text the owner left in the field.

Scenario: Deleting a bookmark removes its images

- Given: A bookmark has images.
- When: The owner deletes that bookmark.
- Then: A reader cannot retrieve those image bytes.

Scenario: Deleting a diary or an article removes its images

- Given: A diary has images. An article has images.
- When: The owner deletes that diary, and deletes that article.
- Then: A reader cannot retrieve those image bytes.

### Choose the share image of an article

As the owner, I want to mark one image attached to an article as the image used when that article is shared.

**Acceptance criteria:**

Scenario: When the owner checks one image, the other images are unchecked

- Given: The article create form, or the edit form of a stored article, shows more than one image.
- When: The owner checks the box labeled `OG画像にする` on one image, then checks it on another.
- Then: Only the image checked last stays checked. The host has not stored that change yet.

Scenario: When the owner saves one checked image, that image is the share image

- Given: The request is verified as the owner. The article form shows acceptable images.
- When: The owner checks one image and submits.
- Then: That image is stored as the article's share image. The other images of that article are not the share image. [Public reading](../public-reading/requirements.md) names it on the article HTML.

Scenario: When no image is checked, the article has no share image

- Given: The request is verified as the owner. The article form shows images, and none is checked. The article may already have had a share image.
- When: The owner submits.
- Then: The article has no share image. The images that remain are still stored.

Scenario: When the owner removes the checked image, the article has no share image

- Given: An article's share image is one of the images on the form. The body may already contain its Markdown.
- When: The owner removes that image and submits.
- Then: That image is not stored. The article has no share image. The body remains the text the owner left in the field.

Scenario: When more than one image is marked, the host does not save

- Given: The request is verified as the owner. An article may already be stored.
- When: The submitted image list marks more than one image as the share image.
- Then: A create stores nothing. An update leaves the previous article, including its previous share image. The owner can tell this refusal from an empty body.

Scenario: Diary, bookmark, note, and page forms do not offer the mark

- Given: The owner opens the diary form, the bookmark form, the note form, and a page edit form.
- When: The owner looks at those forms.
- Then: Those forms do not show `OG画像にする`. A diary, a bookmark, a note, and a page do not store a share image. One mark sent with one of those saves is not stored. More than one mark is the same refusal as an article.

### See and delete saved notes on the edit screen

As the owner, I want the edit screen to list saved notes so that I can check the body I posted and delete a note without opening an edit screen.

**Acceptance criteria:**

Scenario: The edit screen lists notes apart from articles

- Given: The request is verified as the owner. One note is draft and another is public. One article exists.
- When: The owner opens GET `/edit/notes`.
- Then: Both notes appear, newest `createdAt` first. The same timestamp is broken by descending immutable ID. The rows are a table. The headings are `ページタイトル・内容`, `移動`, and `削除`. Each `ページタイトル・内容` cell shows the body, shortened when it is long, and the visibility. `移動` opens that public note's canonical URL. A draft row does not show `移動`. Notes have no edit operation, so the list does not show `編集`. `削除` submits that note row. The list does not open the article edit screen. The article list does not include the notes.

Scenario: When the owner deletes an undelivered note from the edit screen, it leaves the list and the canonical URL is 404

- Given: The request is verified as the owner. One note exists and it has no delivered record. One article exists.
- When: The owner submits deletion for that note.
- Then: The note disappears from the edit list. The unauthenticated canonical URL is 404 and does not return the deleted body. The article remains.

Scenario: When the owner deletes a delivered note from the edit screen, the canonical URL is 410

- Given: The request is verified as the owner. One note exists and it has a delivered record.
- When: The owner submits deletion for that note.
- Then: The note disappears from the edit list. The unauthenticated canonical URL is 410 and does not return the deleted body. The delivered record remains.

Scenario: When the note delete is sent an article ID, the article remains

- Given: The request is verified as the owner. One article exists.
- When: The owner submits the note delete with that article's ID.
- Then: The article remains. The response is not a successful note deletion.

### Reply to a note from its canonical page

As the owner, I want a reply field on each note shown at a note's canonical URL on the write host, so that a body becomes a public note linked to the note I chose. The public host omits the field and does not read the admin session. [Write host](../write-host/requirements.md) places the field.

**Acceptance criteria:**

Scenario: An unverified note page omits the reply field

- Given: The request is not verified as the owner. One public note exists.
- When: The caller opens that note's canonical URL.
- Then: The response is 200 and includes the body. The reply field is absent.

Scenario: When the owner replies to a note, the host stores a public note in that thread

- Given: The request is verified as the owner. Public note A does not reply to another note. The canonical page of A shows a reply field on A.
- When: The owner submits a body from that field.
- Then: One entry is stored with kind note, an empty title, the submitted body, and visibility public. It has no view path and no publishedAt. It replies to A and belongs to A's thread. It is not deliverable. No article is created. The response shows the thread, including the new body, in created-time order, and shows that the new note replies to A. The notes list includes it. GET `/` does not. An unauthenticated request for the new note's canonical URL returns the thread.

Scenario: When the owner replies to a reply, the new note stays in the same thread

- Given: The request is verified as the owner. Public note A does not reply to another note. Public note B replies to A.
- When: The owner submits a body from the reply field on B.
- Then: One public note is stored. It replies to B and belongs to A's thread. It is not deliverable. The canonical page of A, of B, and of the new note each shows the three bodies in created-time order. The new note shows that it replies to B.

Scenario: When the reply body is empty, the host stores nothing and shows the refusal

- Given: The request is verified as the owner. Public note A exists.
- When: The owner submits an empty body from the reply field on A.
- Then: The host stores no entry. The response lets the owner distinguish that the refusal is the empty body. This is not an authentication failure. A body of only whitespace is not empty.

Scenario: When the reply target is not a public note, the host stores nothing

- Given: The request is verified as the owner. One public article exists. One draft note exists.
- When: The owner submits a body as a reply to the public article, to the draft note, and to an id that is not stored.
- Then: The host stores no entry. The article and the draft note remain. The response is not an authentication failure.

Scenario: When the owner deletes one note in a thread, the other notes remain

- Given: The request is verified as the owner. Public note A does not reply to another note. Public note B replies to A. Public note C replies to B. None of them has a delivered record.
- When: The owner deletes B.
- Then: B disappears from the notes list. The canonical URL of B is 404 and does not return B's body. A and C remain. The canonical page of C includes the bodies of A and C, does not include B's body, and shows no reply target on C.

### Open the edit screen from a public article, bookmark, or page

As the owner, I want an edit link beside the title, inside the heading of a public article, bookmark, or page, on its view path and on its canonical page, so that I can open that entry's edit screen. The link is absent unless the request is verified as the owner. A note does not show it. GET `/edit` does not list pages.

**Acceptance criteria:**

Scenario: When the browser is not verified as the owner, a public article page omits the edit link

- Given: One public article has a view path. The browser is not verified as the owner.
- When: The caller opens that view path and the canonical URL on the public host.
- Then: Each response is 200 and includes the body. The first HTML does not include an edit link, and the link stays absent after the login-status check. The two responses match. The stored body is unchanged.

Scenario: The owner opens the edit screen from the public page after owner verification

- Given: One public article, one public bookmark, and one public page each have a view path. The write host can verify this browser as the owner.
- When: The owner opens each view path and each canonical URL on the public host, and the page script checks the login status.
- Then: Each response is 200 and includes the body. The first HTML does not include an edit link. After the browser is verified as the owner, a link appears inside the heading beside the title. It reads `edit` and opens `https://weblog.yamanoku.app/edit/{id}` for that entry. The stored body is unchanged.

Scenario: A note omits the edit link

- Given: The request is verified as the owner. One public note exists.
- When: The owner opens the note's canonical URL.
- Then: That response does not include the edit link.

Scenario: The local dev server includes the edit link

- Given: The process is the local dev server. Access is not in front of it. The dev catalog includes a public article and a public page.
- When: The owner opens that article's view path and that page's view path.
- Then: Both responses include the edit link.

### Save a page from its edit screen

As the owner, I want the edit screen opened from a public page to replace that page's title and body, so that a Cosense page can be edited on this host. Kind stays page. Visibility stays as stored. The page does not become deliverable.

**Acceptance criteria:**

Scenario: The owner saves a new title and body

- Given: The request is verified as the owner. One public page has a Cosense page ID, a last imported body, and a source updated time. `publishedAt` is absent.
- When: The owner opens GET `/edit/{id}` and submits a new title and a non-empty body.
- Then: Kind stays page. Visibility stays public. `publishedAt` stays absent. The Cosense page ID, the last imported body, and the source updated time stay. The title and body are the submitted values. The view path follows the same title rule as an article update. The response redirects with 302 to that view path when one exists, and otherwise to GET `/e/{id}`. GET `/edit` still does not list the page. A later import that sees a different body reports that page ID as a local edit and does not replace the body. That report is defined by Cosense import.

Scenario: An empty page body is refused

- Given: The request is verified as the owner. One public page has a body.
- When: The owner submits an empty body from GET `/edit/{id}`.
- Then: The previous title and body remain. The response lets the owner distinguish the empty body. A body of only whitespace is stored.

Scenario: The page form has no visibility control

- Given: The request is verified as the owner. One public page exists.
- When: The owner opens GET `/edit/{id}`.
- Then: The form includes the title, the body, and the same image controls as an article. It does not include a visibility control. A submitted visibility value does not change the stored visibility. Images follow the article image rule. Public HTML for the page does not list those images under the body.

Scenario: A note ID does not open the page form

- Given: The request is verified as the owner. One note exists.
- When: The owner opens GET `/edit/{id}` for that note, and for an id that is not stored.
- Then: Each response is 404. Nothing is stored.

### Save a bookmark on the edit screen

As the owner, I want the edit screen to create, list, update, and delete bookmarks so that an external URL and a comment are stored on this host apart from articles and notes.

**Acceptance criteria:**

Scenario: When the bookmark form has a title and an external URL, the host stores the selected visibility

- Given: The request is verified as the owner. The bookmark create form shows a visibility select. The options are Public and Draft. Public is selected.
- When: The owner submits a title, an external URL, and a body, and leaves visibility public.
- Then: The stored bookmark has kind bookmark, visibility public, the submitted title, the submitted body, and that external URL. The posted date was empty, so `publishedAt` and `created_at` are the commit time. `updated_at` is that same time. The view path follows the same title rule as an article update. The body does not gain the URL. An empty body is stored. No article and no note are created. When no diary is titled with the Tokyo date of this bookmark's `created_at`, the host also stores the public diary from Ensure a dated diary. The bookmark is not in the article list or the notes list. It is in the bookmark list. The response redirects with 302 to that view path when one exists, and otherwise to GET `/e/{id}`.

Scenario: When the owner selects draft on the bookmark form, the host stores a draft bookmark

- Given: The request is verified as the owner.
- When: The owner selects draft and submits a title, an external URL, and a body from the bookmark create form. The body may be empty.
- Then: One entry is stored with kind bookmark and visibility draft. It has no `publishedAt` and no view path. The body does not gain the URL. No article and no note are created. The bookmark list includes it. The response redirects with 302 to GET `/e/{id}`.

Scenario: When the bookmark form has an empty title, the host stores nothing

- Given: The request is verified as the owner.
- When: The owner submits kind bookmark from the bookmark create form with an empty title. A title of surrounding whitespace only is empty.
- Then: The host stores no entry. The response lets the owner distinguish that the refusal is the missing title.

Scenario: When the bookmark form has no external URL, the host stores nothing

- Given: The request is verified as the owner.
- When: The owner submits a title and a body from the bookmark create form and does not submit an external URL. A URL of surrounding whitespace only is missing.
- Then: The host stores no entry. The response lets the owner distinguish that the refusal is the missing external URL.

Scenario: When the bookmark form names a posted day, the host stores that midnight in Tokyo

- Given: The request is verified as the owner. The bookmark create form shows a date input labeled Posted. It starts empty. It is not required.
- When: The owner submits a title, an external URL, visibility public, and the date `2026-11-26`. The body may be empty.
- Then: The stored bookmark has kind bookmark and visibility public. `created_at` and `publishedAt` are `2026-11-25T15:00:00.000Z`. `updated_at` is the commit time. The body does not gain the URL. When no diary is titled `2026-11-26`, the host also stores the public diary from Ensure a dated diary. A draft bookmark with the date `2099-01-01` stores `created_at` as `2098-12-31T15:00:00.000Z` and has no `publishedAt`. The date `2026-02-31` stores nothing, and the refusal is `invalid_posted_date`.

Scenario: The new screen shows one create form at a time

- Given: The request is verified as the owner.
- When: The owner opens GET `/new`.
- Then: The article create form is shown. The bookmark create form and the note create form are in the same response and are not shown. The notes list, the article list, and the bookmark list are not in this response. Choosing the bookmark tab shows the bookmark create form and hides the other two forms. Choosing the note tab shows the note create form and hides the other two. Choosing the article tab shows the article create form and hides the other two. Choosing a tab stores nothing. Text already typed in any form stays. The note create form posts to POST `/edit?note` and uses the body and image rules for a note. The note create form has no visibility select. The article create form and the bookmark create form each show a visibility select. The options are Public and Draft. Public is selected. The article Title input is empty.

Scenario: A missing title opens the new screen with that title filled in

- Given: The request is verified as the owner. No public entry has the title `ぼくのなつやすみ`.
- When: The owner opens that title path, then follows the link whose visible text is `作成`.
- Then: The title path includes that link. On the public host it is absent from the first HTML and appears after GET `/login/status` on the write host says the browser is the owner. Its target is `https://weblog.yamanoku.app/new?title=` plus the title percent-encoded. On the local dev server the first HTML includes it, and its target is GET `/new?title=` on that origin. The article create form is shown. Its Title input contains `ぼくのなつやすみ`. The bookmark Title input is empty. The host stores no entry. An unverified request for the title path omits the link. When the script does not run, the public host omits it.

Scenario: The edit screen lists bookmarks apart from articles and notes

- Given: The request is verified as the owner. One bookmark is draft and another is public. One article and one note exist.
- When: The owner opens GET `/edit/bookmarks`.
- Then: Both bookmarks appear, newest `createdAt` first. The same timestamp is broken by descending immutable ID. The rows are a table. The headings are `ページタイトル・内容`, `移動`, `編集`, and `削除`. Each `ページタイトル・内容` cell shows the title, the external URL, and the visibility. `移動` opens that public bookmark's permalink. A draft row does not show `移動`. `編集` opens its existing edit screen. `削除` submits that bookmark row. The article list and the notes list do not include the bookmarks.

Scenario: When the owner updates a bookmark, the host replaces the title, body, visibility, and external URL

- Given: The request is verified as the owner. One bookmark exists.
- When: The owner opens GET `/edit/{id}` for that bookmark and submits a new title, body, visibility, and external URL.
- Then: Those four fields become the submitted values. The kind stays bookmark. The body does not gain the URL. The immutable ID stays. When the save succeeds, the response redirects with 302 to the view path if the bookmark is public and has one, and otherwise to GET `/e/{id}`.

Scenario: When a public bookmark has an empty comment, the host stores it

- Given: The request is verified as the owner. One bookmark has a title and an external URL.
- When: The owner submits visibility public and an empty body for that bookmark, with the title and the external URL.
- Then: The bookmark is public. The body is the empty string. The external URL stays apart from the body. The response is not a refusal for an empty body.

Scenario: When the owner deletes an undelivered bookmark from the edit screen, the canonical URL is 404

- Given: The request is verified as the owner. One bookmark exists and it has no delivered record. One article and one note exist.
- When: The owner submits deletion for that bookmark.
- Then: The bookmark disappears from the edit list. The unauthenticated canonical URL is 404 and does not return the deleted body. The article and the note remain.

Scenario: When the owner deletes a delivered bookmark from the edit screen, the canonical URL is 410

- Given: The request is verified as the owner. One bookmark exists and it has a delivered record.
- When: The owner submits deletion for that bookmark.
- Then: The bookmark disappears from the edit list. The unauthenticated canonical URL is 410 and does not return the deleted body. The delivered record remains.

Scenario: When the bookmark delete is sent another kind's ID, that entry remains

- Given: The request is verified as the owner. One article and one note exist.
- When: The owner submits the bookmark delete with the article's ID, and again with the note's ID.
- Then: Both entries remain. Neither response is a successful bookmark deletion.

### Delete a diary or an article from the edit screen

As the owner, I want a delete button on the Diaries list and on the Entries list, so that I can remove one saved diary or one saved article without leaving the edit screen.

**Acceptance criteria:**

Scenario: When the owner deletes an undelivered diary from the edit screen, the canonical URL is 404

- Given: The request is verified as the owner. One diary exists and it has no delivered record. One article and one note exist.
- When: The owner submits deletion for that diary.
- Then: The diary disappears from the edit list. The unauthenticated canonical URL is 404 and does not return the deleted body. The article and the note remain.

Scenario: When the owner deletes a delivered diary from the edit screen, the canonical URL is 410

- Given: The request is verified as the owner. One diary exists and it has a delivered record.
- When: The owner submits deletion for that diary.
- Then: The diary disappears from the edit list. The unauthenticated canonical URL is 410 and does not return the deleted body. The delivered record remains.

Scenario: When the owner deletes an undelivered article from the edit screen, the canonical URL is 404

- Given: The request is verified as the owner. One article exists and it has no delivered record. One diary and one note exist.
- When: The owner submits deletion for that article from the Entries list.
- Then: The article disappears from the edit list. The unauthenticated canonical URL is 404 and does not return the deleted body. The diary and the note remain.

Scenario: When the owner deletes a delivered article from the edit screen, the canonical URL is 410

- Given: The request is verified as the owner. One article exists and it has a delivered record.
- When: The owner submits deletion for that article from the Entries list.
- Then: The article disappears from the edit list. The unauthenticated canonical URL is 410 and does not return the deleted body. The delivered record remains.

Scenario: When a diary or article delete is sent another kind's ID, that entry remains

- Given: The request is verified as the owner. One diary, one article, one note, and one bookmark exist.
- When: The owner submits the diary delete with the article's ID, and the article delete with the diary's ID.
- Then: Both entries remain. Neither response is a successful deletion of that kind.

### Change visibility

As the owner, I want to switch between draft and public so that unfinished text leaves the public site and only published articles, diaries, notes, and bookmarks can become deliverable.

**Acceptance criteria:**

Scenario: When the owner sets draft, the body disappears from unauthenticated responses

- Given: An entry exists whose body the owner can read.
- When: The owner saves visibility draft.
- Then: The owner's get returns the body. The unauthenticated canonical URL responds as it would if that entry did not exist. The draft body does not appear in feeds, an empty page, or delivery.

Scenario: When the owner publishes an article, note, or bookmark, the host records when it became deliverable

- Given: The request is verified as the owner. The entry's kind is article, diary, note, or bookmark.
- When: The owner saves visibility public.
- Then: An unauthenticated reader can read the body. publishedAt is the time this save made the entry deliverable. If the entry was already deliverable, publishedAt stays unchanged.

Scenario: When the owner publishes a page, the body is public and the entry is not deliverable

- Given: An entry has kind page.
- When: The owner saves visibility public.
- Then: An unauthenticated reader can read the body. The entry is not deliverable. It has no publishedAt. It is not part of the human-readable feeds.

Scenario: When the entry stops being deliverable, the delivered mark remains

- Given: The entry is deliverable, and the ActivityPub feature has recorded it as delivered.
- When: The owner saves visibility draft, or changes the kind to page.
- Then: The entry is no longer deliverable. The immutable ID, canonical URL, and delivered record remain. This feature does not send a Delete activity.

### Delete an entry

As the owner, I want to delete an entry so that the body leaves the public site and a URL that was once delivered is visibly removed.

**Acceptance criteria:**

Scenario: When the owner deletes an entry that was never delivered, the canonical URL returns 404

- Given: An entry exists and has no delivered record. The request is verified as the owner.
- When: The owner deletes that entry.
- Then: The owner's get and list do not return it as an editable entry. The public response for the canonical URL is 404. The response does not include the deleted body.

Scenario: When the owner deletes an entry that was delivered, the canonical URL returns 410

- Given: The ActivityPub feature has recorded that entry as delivered. The request is verified as the owner.
- When: The owner deletes that entry.
- Then: The public response for the canonical URL is 410. A response that asks for Activity Streams returns a Tombstone. The response does not include the deleted body. The immutable ID is not reused for another entry.

Scenario: When an unverified request deletes an entry, the entry remains

- Given: An entry exists. The request is not verified as the owner.
- When: That request submits a delete.
- Then: A request under `/edit` or `/new` returns 404. A request that is not on those paths returns 401. The entry, its edges, and its visibility stay unchanged.

### Issue a CLI token and write with it

As the owner, I want to write with a CLI token that does not go through the browser login so that a program can create, update, publish, delete, get, and list as the owner.

**Acceptance criteria:**

Scenario: When the owner issues a token from the browser session, the host returns the token once

- Given: A browser request is verified as the owner. No CLI token exists yet.
- When: The owner asks to issue a token.
- Then: That response includes the token once. Later gets and lists do not return the token value. The host stores only a hash.

Scenario: When the owner reissues a token, the previous token stops working

- Given: One valid CLI token exists. A request is verified as the owner.
- When: The owner reissues the token.
- Then: The host returns the new token once. A write that presents the previous token receives 401, and the entry stays unchanged. Only one token is valid.

Scenario: When the CLI creates an entry with a valid token, the result matches the browser

- Given: A valid CLI token exists. The request has not gone through the browser login flow.
- When: The CLI submits a create with that token and the required fields.
- Then: The host creates the same entry it would create if the browser owner session submitted the same fields.

Scenario: When the CLI creates or updates with JSON, the host commits the complete set of fields

- Given: A valid CLI token exists. The request Content-Type is `application/json`.
- When: The CLI sends `kind`, `title`, `visibility`, and optional `body` and `bookmarkUrl` as JSON to POST `/entries` or PUT `/entries/{id}`.
- Then: A create issues a new immutable ID. An update keeps the same ID and `createdAt` and may change to the submitted kind. An update replaces the complete set of fields rather than applying a partial patch. An omitted `body` is the empty string. A bookmark requires `bookmarkUrl`; other kinds store an empty URL. A note has an empty title. Images, Cosense ID, and reply relations that were not submitted are not set. After a kind change, validation and visibility rules of the destination kind apply.

Scenario: When the CLI creates or updates a note as draft, the host stores a draft

- Given: A valid CLI token exists.
- When: The CLI sends JSON with kind note and visibility draft in a create or update.
- Then: The note is a draft in owner-only gets and lists. When it changes to public, an empty body is refused as it is for an article.

Scenario: When the CLI filters the owner list and continues from a cursor, the host returns the next page

- Given: A valid CLI token exists. There are multiple entries and the list exceeds 50 items.
- When: The CLI sends optional `kind`, `visibility`, and `cursor` parameters to GET `/entries`.
- Then: Supplied filters are combined with AND. Results are ordered by newest `updatedAt`, then descending ID, and returned in pages of 50. `nextCursor` appears only when more results exist, and the next request passes its value as `cursor`. All kinds and drafts are available only to the owner with a valid token.

Scenario: When the CLI deletes an entry, the result is unambiguous

- Given: A valid CLI token exists.
- When: The CLI sends DELETE `/entries/{id}`.
- Then: Successful deletion is 204. A missing ID and a tombstone ID both return 404 `{"error":"not_found"}`. A tombstone remains when a delivery record exists.

## KPIs

### No numeric target

The parent product sets no percentage target for availability or delivery success. This feature is accepted or rejected by the acceptance criteria above.

- **Current value:** None, because the feature is new
- **Target value:** None
- **Measurement method:** None
- **Measurement period:** None

## Functional requirements

### Writes

**Overview:** The browser and the CLI use the same write rules. One write submits kind, title, body, and visibility. A bookmark write also submits an external URL. The write that commits later becomes the new state of these fields.

**Input:** A request verified as the owner. The fields are kind, title, body, visibility, and a bookmark's external URL. An article create and a bookmark create may also name a posted date. The CLI accepts the body from a file for create and update. Create, update, publish, delete, get, and list stay available on that same CLI. The fields stay the ones in this section.

**Output:** The committed entry, or the reason for refusal. On refusal, the entry and its edges stay unchanged.

#### Applicable conditions

##### Replacing fields

Create and update submit kind, title, body, and visibility together. A bookmark update also submits the external URL. After normalization, the submitted fields become the entry's current values. A field replacement does not remove the immutable ID, created time, past titles, Cosense page ID, or delivered record. The host adds the old title to the past titles only when the normalized title changes.

The created time is when the create commits, except an article or bookmark create that names a posted date. That value is a calendar day, `YYYY-MM-DD`. The host stores 00:00:00 in `Asia/Tokyo` on that day as `created_at`. A missing value, or a value of only whitespace, leaves `created_at` at the commit time. A value that is not a real calendar day stores nothing. The refusal is `invalid_posted_date`. A future day is stored. A diary create, a note create, and an update do not read this date. An update does not change `created_at`.

The updated time is when a write commits. A posted date does not change it.

##### Kinds

The kinds are article, diary, note, bookmark, and page. A diary follows the article rules for title, body, visibility, view path, and delivery. A page stays out of the feeds until it is reclassified as diary. The host does not classify by body length or by whether the body contains a URL. Any other kind is refused and stored nowhere.

An article is a blog post. A note is a short post. A bookmark is an external URL plus a comment. A page is an imported page or a page used as a link target. The owner can create a page without going through import.

##### Titles

Before comparison, the host removes whitespace at both ends and collapses consecutive whitespace into one space. Comparison is case-sensitive. After normalization, an entry has one current title.

Article, bookmark, and page require a title. A note can be stored with an empty title. A note with an empty title is not the target of title resolution.

##### External URL

A bookmark's external URL is required and is separate from the body. The host stores the body text the owner submitted and does not insert the URL into the body. Article, note, and page do not require an external URL. If a write of those kinds includes no URL, the external URL becomes empty.

##### Visibility

Visibility is draft or public. Any other value is refused and stored nowhere.

A deliverable entry has kind article, note, or bookmark, and visibility public. A note that replies to another note is not deliverable. That note is public at its canonical URL and has no publishedAt. A page is not deliverable even when public. A draft is not deliverable.

publishedAt is the time the entry became deliverable. On a public article or bookmark create that names a posted date, that time is the same Tokyo midnight as `created_at`. Otherwise it is the commit time. An entry that is not deliverable has no publishedAt. A draft article or bookmark create that names a posted date still stores that midnight as `created_at`. An update of an entry that is already deliverable does not change publishedAt or `created_at`. When an entry stops being deliverable and later becomes deliverable again, publishedAt becomes that later commit time.

##### View paths

The canonical URL is `https://weblog.yamanoku.net/e/{id}`. The ActivityPub object ID and the human-readable feed item ID use this URL. Feed contents and sending activities are decided by their own features.

The view path is `/{title}`. Spaces in the title become `_`, and the result is percent-encoded. A note with no title has no view path.

When a title that already contains `_` and a title whose spaces became `_` would share a path, that path is the view path of neither entry. A colliding page is public only at its canonical URL. A previous path dropped because of a collision redirects with 301 to that entry's canonical URL.

After a rename, the old title's path redirects with 301 to the current view path. When there is no current view path, it redirects with 301 to the canonical URL.

##### Body and edges

The entry and the edges made from its body commit in the same update. A reader cannot see only one of them in the new state. When the store cannot commit, both stay as they were.

An empty body is the empty string. A body that contains only whitespace is not empty.

A write with visibility public and an empty body is not stored when the kind is article, note, or page. A create does not make an entry. An update leaves the previous body and edges. A change from draft to public is also not stored when the body is empty. This refusal is separate from an authentication failure. A bookmark may be public with an empty comment. The external URL stays required and stays apart from the body.

A write with visibility draft stores an empty body as the empty string. A change from public to draft also stores the empty string when the body is empty.

An edge has the source immutable ID, the title written in the body, and the target immutable ID. An edge with no target remains. The host does not store the extraction syntax tree. It stores the line text and the edges produced by the following rules.

This write does not change another entry's body, except the generated diary in Ensure a dated diary. That diary's body is replaced only while it still equals the generated link list. The title string stored on an edge changes only when the owner rewrites the body of that edge's source. A rename alone does not change the title strings on other entries' edges.

Link extraction applies these rules to the stored body.

- The inside of a fenced code block is not an edge.
- The inside of a pipe table is not an edge.
- A `[label](URL)` whose URL starts with `http://` or `https://` is not an edge.
- A URL that starts with `/` and does not start with `//` is an edge. The edge title is the label before the parentheses, normalized the same way as a title. When that label ends with `#` and a 24-hex line id, the edge title omits that `#` and the line id. Spaces in the label are not turned back from `_` in the path.
- Any other bracket, `#`, icon, or formula is not an edge.

An unauthenticated resolution target is only a public entry whose current title matches. When no entry uses that string as its current title, and a public entry records it as a past title, the target is that entry. A draft resolves only in the owner's view. An edge with no matching public entry remains. Reading does not create an entry.

##### Get and list

The owner's get-one and list include draft and public entries of all five kinds. An unauthenticated response does not include a draft body. The public-reading feature decides the format of the unauthenticated feeds and empty pages.

GET `/` does not show a note field, whether or not the request is verified as the owner, and does not include a draft body. On the write host, an unverified request for `/edit`, `/edit/*`, `/new`, or `/new/*` returns 404 and does not include a draft body. On the public host, GET and HEAD of those paths redirect to the write host, and other methods are not accepted. [Write host](../write-host/requirements.md) states that gate. GET `/login` is the Cloudflare Access authentication and authorization path. A verified GET `/login` redirects to GET `/mypage`. GET `/mypage` shows the operation screen formerly returned by `/login`, named “マイページ”, and does not include a draft body. GET `/edit`, when the request is verified as the owner, returns links to the diaries, articles, bookmarks, and notes lists without loading list data. The lists are separate at GET `/edit/diaries`, `/edit/entries`, `/edit/bookmarks`, and `/edit/notes`, and each page shows only its corresponding category. Each category page is a table when it has a row. Diary, article, and bookmark headings are `ページタイトル・内容`, `移動`, `編集`, and `削除`. Note headings are `ページタイトル・内容`, `移動`, and `削除` because notes have no edit operation. A page shows 10 rows. A missing, empty, or non-positive `page` is the first page. The first page URL has no `page` query. Later pages use `?page=` and the page number. A page past the end shows no rows and links to the first page. A previous or next page is a link when that page exists. Ten rows or fewer show no page links. `移動` opens the public permalink and is absent on a draft row. `編集` retains the former `移動` destination. `削除` retains the former Delete submission. A cell omits an action the row cannot take. The CLI token operation is on GET `/mypage` and is not on GET `/edit`. GET `/new`, when the request is verified as the owner, returns the article create form, the bookmark create form, and the note create form. The diary, article, bookmark, and note create forms share one tab list. With no title query, the first response shows the diary create form. A title query shows the article create form. The diary Title input is the Tokyo date `YYYY-MM-DD`. The other two stay in the response and are hidden until the owner chooses their tab. Choosing a tab stores nothing and keeps text already typed in any form. GET `/new` does not return those lists. The article form posts to POST `/edit`. The bookmark form posts to POST `/edit?bookmark`. The note form posts to POST `/edit?note` and uses the body and image rules for a note. A successful note save redirects with 302 to GET `/e/{id}`. A successful save of an article, bookmark, or page redirects with 302 to the view path when the saved entry is public and has one, and otherwise to GET `/e/{id}`. A refused save does not redirect. Those lists include draft and public. The article list does not include notes, bookmarks, or pages. Diaries, articles, bookmarks, and notes are each a table when that list has a row. An empty list shows no table and no `移動`, `編集`, or `削除`. `移動` on a row opens that public entry's permalink, or GET `/e/{id}` when it has no view path. A draft row does not show `移動`. `編集` opens a diary, article, or bookmark at GET `/edit/{id}`. Notes have no edit operation, so the list omits that column. `削除` deletes that row. A diary or article `ページタイトル・内容` cell shows the title, or the id when the title is empty, and the visibility. A bookmark cell shows the title, the external URL, and the visibility. A note cell shows the body, shortened when it is long, and the visibility, and does not render the image. An empty note body with an image shows `画像` and the visibility. Delete of the selected diary, article, bookmark, or note stays on this screen. A diary delete posts `diaryId` to POST `/edit?deleteDiary` and removes only that diary. An article delete posts `articleId` to POST `/edit?deleteArticle` and removes only that article. The article form, the bookmark form, and GET `/edit/{id}` accept many images for that entry. Each image is JPEG, PNG, GIF, or WebP and at most 8 MiB. Alternative text is optional, surrounding whitespace is removed, and more than 1500 Unicode scalar values stores no change. Empty text is stored as empty. A public bookmark lists the images under the Markdown body. A public article does not list them there. A control labeled `本文に入れる` copies one image into the body as Markdown. Removing an image does not rewrite the body. A draft image is not on the public image URL. The CLI does not send these images. A reply does not get them. A page gets them on GET `/edit/{id}`, with the same image rules as an article. A public page does not list them under the body. The order is newest `createdAt` first, then descending immutable ID. An unauthenticated response does not return these lists. The local dev server is the exception: its GET `/edit`, GET `/edit/*`, and GET `/new` return the screens, including drafts, so the owner can look. POST from that process stays 401. Preview and the deployed Worker are not this exception. The note create form does not submit a title. When it has a body or one image, the host stores kind note, an empty title, and visibility public. The body stays the submitted text. The response shows that the save succeeded and shows the canonical URL. An empty body with no image stores nothing. One image is at most 8 MiB and is JPEG, PNG, GIF, or WebP. The owner writes alternative text for that image. Without that text, or when the text is only whitespace, the host stores nothing. The stored text is at most 1500 Unicode scalar values, after surrounding whitespace is removed. Public pages use that text as the image alt. Deleting a note removes that note only, and a reader can no longer retrieve its image bytes. An article ID does not delete the article. The article form and the bookmark form each include a visibility select. Public is selected when the form first appears. The owner can select draft before the first save. The host stores that visibility. A value other than draft or public stores nothing. A public article with an empty body stores nothing. A public bookmark may have an empty comment. A draft article or bookmark may have an empty body. A public create sets `publishedAt` to the commit time and sets the view path by the same title rule as an update. A draft create sets neither. The bookmark form stores kind bookmark. The external URL stays apart from the body. An empty title or a missing external URL stores nothing. Deleting a bookmark removes that bookmark only. An article ID or a note ID does not delete that entry. The public host omits the reply field on a note page and does not read the admin session. The write host shows that field to the verified owner. [Write host](../write-host/requirements.md) states where the field is. A reply stores kind note, an empty title, and visibility public. It has no publishedAt and no view path. It records the note it replies to and the note that started the thread. An empty body stores nothing. A target that is not a stored public note stores nothing. The new note appears in the thread and in the notes list. It does not appear on GET `/`. Deleting one note in a thread removes that note only. A public article, bookmark, diary, or page on the public host includes a link whose visible text is `edit` and whose target is `https://weblog.yamanoku.app/edit/{id}`. The public host does not omit that link based on a session. A public note omits it. GET `/edit` does not list pages. The first HTML of a missing title on the public host omits the `作成` link. The page script shows that link only after the write host says the browser is the owner. Its target is `https://weblog.yamanoku.app/new?title=`. The local dev server includes the edit link and the `作成` link for the owner, and those targets stay on that server. [Write host](../write-host/requirements.md) states the hosts. The host stores no entry. That GET `/new` shows the article create form with its Title input set to the decoded title. The bookmark Title input stays empty. GET `/new` without the query leaves the article Title input empty. The local dev server includes the `作成` link.

##### A store that is past the free allowance

When a store cannot commit because it is past the free allowance, the entry and its edges stay as they were. The app does not move onto a paid plan. The response lets the owner distinguish that the store did not commit. The owner can also distinguish it from an authentication failure.

#### Exceptional behavior

##### An unverified request

A request under `/edit` or `/new` that is not verified as the owner returns 404 and does not change the entry or its edges. A write, delete, or token issuance on another path that is not verified returns 401 and does not change the entry or its edges. A refusal for invalid input is not 401. Design chooses any status code other than 401 for that input refusal, without colliding with 404, 410, or 301. A request whose method is not GET, HEAD, or OPTIONS returns 403 and changes nothing when `Sec-Fetch-Site` is `cross-site`, or when `Origin` is present and is not this request's origin. A request that omits both, including the CLI, is not refused by this check.

##### Canonical URL of a deleted entry

A deleted ID with no delivered record returns 404. A deleted ID with a delivered record returns 410. A 410 response that asks for Activity Streams returns a Tombstone. Neither response includes the deleted body. The title path does not resolve as the current title of a public entry. The deleted body does not appear on an empty page.

### CLI token

**Overview:** The owner issues and reissues a CLI token. The CLI does not go through the browser login flow.

**Input:** An issuance request verified as the owner. For a write, a token that was already issued.

**Output:** The token at issuance. No other response includes the token value.

#### Applicable conditions

##### First issuance and reissue

The first token is issued from the browser owner session, because the CLI has no token before that. Reissue is available from the browser owner session or from a valid CLI token. Reissue invalidates the previous token. Only one token is valid. GET `/mypage` includes a form that posts to POST `/edit/tokens`. That form does not show a token value. GET `/edit` does not include that form.

The host stores only a hash. It returns the token value once, in the issuance response.

#### Exceptional behavior

##### An invalid token

A request that presents an invalid token, or a token invalidated by reissue, returns 401. The entry and its edges stay unchanged.

##### The browser authentication service cannot verify the owner

When the browser authentication service cannot verify the owner, a request under `/edit` or `/new` returns 404 and stores nothing. GET `/login` is the Access login path. A request for `/login` that reaches the Worker without a verified owner returns 401. Verification of an already issued CLI token does not use that service. A missing or invalid CLI token still returns 401.

## Data requirements

### Required data

- **Entry:** Immutable ID, kind, normalized current title, past titles, body line text, visibility, created time, updated time, bookmark external URL, publishedAt, and Cosense page ID. A note that replies to another note also has the id of the note it replies to and the id of the note that started the thread. After deletion, an undelivered entry leaves public get. A delivered deleted ID remains as a 410 without the body.
- **Edge:** Source immutable ID, title written in the body, and target immutable ID. The edges are replaced in the same update that stores the source body. An edge remains when it has no target.
- **CLI token hash:** Used to verify a token the owner issued. The token value is not retained. Reissue invalidates the previous hash.
- **Delivered record:** Shows that the entry was delivered at least once. The ActivityPub feature records it. This feature does not remove that record when visibility or kind changes, or when an undelivered entry is deleted. After deletion of a delivered ID, the record remains so the URL can return 410.
- **Note image:** At most one still image for a note posted from the note create form, plus the alternative text for that image. Neither is part of the body text. A reply does not get one from this field. Deleting the note removes it from public read. An article, a diary, or a bookmark has zero or more images, each with its own id and optional alternative text. Those images are not part of the body unless the owner writes the Markdown. Deleting the diary, the article, or the bookmark removes them from public read. An article may mark at most one of its images as the share image. A diary, a bookmark, a note, and a page do not.

### Relationships

An entry has one immutable ID. It has one current title, except a note with an empty title. A past title is a former current title of that entry. An edge belongs to one source entry and points at zero or one target through the title written in the body. A bookmark's external URL is a field separate from that entry's body. A note that replies to another note stores that note's id and the id of the note that started the thread. A note that is not a reply leaves both empty. A note has zero or one image. When it has an image, it stores the alternative text for that image, and that image's id is the note's id. An article or a bookmark has zero or more images. Each of those images has its own id, a position, and alternative text that may be empty. An article has at most one share image among them. The image belongs to that entry's immutable ID. Deleting one note does not change those two ids on another note. A CLI token hash is the owner's write credential and does not belong to an entry. A delivered record corresponds to one immutable ID.

### Personal information

Browser-authentication identity and the CLI token identify the owner, yamanoku. The purpose is to limit writes to the owner. The identity and the token value do not appear in public responses.

The body, title, bookmark URL, and entry images may name or depict the owner or another person. A public entry, including its images, is readable without authentication. A draft body and a draft image are readable only by the owner. This feature has no procedure for collecting a third party's consent other than the owner's choice of visibility.

The token hash is retained until reissue invalidates it. A deleted ID that was delivered remains, without the body, as a URL remote servers may still hold. There is no retention deadline.

## External service dependencies

- **Cloudflare R2**
  - **Related user stories:** Attach one image to a note, Attach images to an article or a bookmark
  - **Reason for dependency:** The image bytes are not stored in the entry body. [Public reading](../public-reading/requirements.md) returns them.
  - **Contractual and usage decisions:** Use R2 on the same account. This feature does not contract a new paid plan. Storage beyond the free allowance stays outside the zero-yen target, as the parent product states. The note image is not written into the bucket `gyazo-archives`.

- **Cloudflare Access (Zero Trust Free plan)**
  - **Related user stories:** Create an entry, Issue a CLI token and write with it
  - **Reason for dependency:** The browser editing screen verifies the one owner. The product has no signup. The first CLI token is issued from a session that this service has verified.
  - **Contractual and usage decisions:** Use the Free plan. Up to 50 seats have no extra charge, and the only seat used is the owner. Paid add-ons stay off. The app does not move itself onto a paid plan. When this service is removed, the owner decides the three requirements in the open questions below. The CLI token rules stay. Domain registration fees are outside this dependency's cost. A Cloudflare Community explanation dated 2026-10-17 says the Free plan reaches a cap by seat count. Paid add-ons such as Log Explorer are not billed unless the owner explicitly upgrades. A Free organization is not charged when the signup flow asks for payment information. That procedure was updated on 2026-10-12.

## Security considerations

Browser authentication of the owner, the CLI token, and server-to-server HTTP signatures are different credentials. An HTTP signature does not authorize a write. A CLI token does not authorize the sender of an inbox post.

Every write, delete, and token issuance verifies that the request is the owner's. Placing the browser editing screen behind the authentication service is not, by itself, enough to authorize a write.

An unauthenticated response does not return a draft body. An unauthenticated response does not show whether a draft exists. On the write host, an unverified request for `/edit`, `/edit/*`, `/new`, or `/new/*` returns 404. The local dev server's GET `/edit`, GET `/edit/*`, GET `/new`, and GET `/login` are the exception, and only so the owner can look. The public host redirects those GET paths, as [Write host](../write-host/requirements.md) states. A write on that server still returns 404 when Access cannot verify the owner.

The CLI token value and the secrets used to verify browser authentication do not appear in public responses or in the repository. The token hash is the form that may be stored.

A note image is accepted only when its bytes are JPEG, PNG, GIF, or WebP, its size is at most 8 MiB, and it has alternative text of at most 1500 Unicode scalar values. An article or bookmark image uses the same byte rules. Its alternative text may be empty and, when present, is at most 1500 Unicode scalar values. The public image response is not an HTML page. The alternative text is world-readable with that public entry. A draft image is not on that public URL.

## Open questions

Whether these extraction rules match the link range on the Cosense screen is undecided. Until the owner decides, edges are made by the rules above. The owner changes the rules after comparing a fetched body with the screen and judging that they differ. It is not established that they match.

The browser authentication method after Access is removed is undecided. Passkey is only a named candidate and is not adopted. Version 1 keeps Access for the browser. The CLI token rules stay. The owner decides the replacement. Until that decision, the contractual sentence above still stands.

When the owner decides to remove Access, the owner writes these three requirements.

- The first is the means that verifies a browser request is the owner. If passkey is that means, the requirements adopt it at that time.
- The second is how the session that issues the first CLI token is created. Issuing that token from a browser session that has already verified the owner stays required. The new method states how it creates that session.
- The third is whether the login boundary changes. Public reading, the human-readable feeds, and WebFinger stay outside login. The inbox and the CLI path `/entries` stay outside login too. Keeping that boundary is written as unchanged. Changing it names the paths that move.
