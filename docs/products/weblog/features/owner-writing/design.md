# Owner writing design

[日本語](design.ja.md)

## About this document

This design decides how to implement [owner writing](requirements.md) in one Worker. The parent product is [weblog.yamanoku.net](../../product.md).

The browser edit screen and the CLI call the same write operation. Only the credential check differs at the entrance. The entry and its edges commit in one D1 `batch()`.

### Audience

People and agents implementing or changing this feature.

### Prerequisites

The acceptance criteria in [owner writing](requirements.md). [D1 Database](https://developers.cloudflare.com/d1/worker-api/d1-database/) says that if a statement in a `batch()` fails, the sequence is aborted or rolled back. The same page also says the statements run sequentially. This design treats a failed batch as leaving none of that batch's changes.

On the Free plan, D1 allows 50 queries per Worker invocation. The source is [Limits](https://developers.cloudflare.com/d1/platform/limits/). One statement accepts at most 100 bound parameters. A SQL statement is at most 100 KB. A row is at most 2 MB.

Access adds `Cf-Access-Jwt-Assertion` on requests to a protected path. Verification follows [Validate JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/). That document says the `CF_Authorization` cookie is not guaranteed to be passed.

### Outside this document

- Human-readable feeds and empty-page HTML. This feature returns 404 for an unknown title path. The public-reading feature may later turn that into an empty page.
- Sending and signing ActivityPub activities. Inserting rows into `delivery_records` belongs to that feature.
- Inserting a bookmark URL into a delivered body.
- Cosense listing, retries, and merging a local edit with a newer source.
- An ORM.

## Implementation approach

The deliverables are one Worker and a CLI that calls it. The edit screen is a Svelte page. The first response is HTML. After that, the browser runs Svelte. Submitting the fields still calls the same write operation. The domain does not import Svelte.

The domain and the adapters are separate. The domain validates fields, normalizes titles, extracts edges, updates publishedAt, and chooses 404 or 410 on delete. The domain does not import D1 types, Access JWTs, the Cloudflare SDK, Fedify types, or an ORM. Adapters handle D1, Access, and the token hash. Replacing the runtime replaces the adapters. The ports this feature separates are the entry store, the link store, browser authentication, CLI authentication, and link extraction. The entry store commits the entry. The link store replaces that entry's edges in the same commit. The first adapter for both stores is D1. Browser authentication is the Access adapter. CLI authentication checks the token hash. Link extraction applies the rules in the requirements.

A write runs in this order.

1. The entrance verifies the owner. A browser request under `/edit` or `/new` that fails this check returns 404 and stores nothing. Any other request that fails it returns 401 and stores nothing.
2. It validates kind, title, body, visibility, and the external URL. A refusal returns 422 and stores nothing.
3. It normalizes the title and extracts edges. On create, it issues the immutable ID inside the Worker.
4. It puts the entry, edges, past titles, view path, and redirects into one `batch()`.
5. On success it returns the committed entry. On failure it returns 503, and that batch's changes do not remain.

A D1 refusal because the free allowance is exceeded is also 503. The app does not move onto a paid plan. Since 2026-09-01, queries fail when the Free daily row allowance is exceeded. The source is the [D1 changelog](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/). Stored rows are not deleted by that failure.

Each D1 database is single-threaded and runs one query at a time. The source is [Limits](https://developers.cloudflare.com/d1/platform/limits/). The fields of the batch that finishes later remain. Fields are not merged. Collision checks run in SQL inside the batch. They do not rely only on a read made before the batch.

## Architecture and sequence diagrams

There are two entrances. The edit screen is behind Access. The CLI's `/entries` route is outside Access. Both call the same domain operation.

```mermaid
sequenceDiagram
  participant Browser as Browser
  participant Access as Access
  participant Worker as Worker
  participant D1 as D1
  Browser->>Access: POST /edit
  Access->>Worker: Adds Cf-Access-Jwt-Assertion
  Worker->>Worker: Verifies the JWT and the owner
  Worker->>D1: One batch commits the entry and edges
  D1-->>Worker: Success or failure of the whole sequence
  Worker-->>Browser: Entry, 422, or 503
```

```mermaid
sequenceDiagram
  participant CLI as CLI
  participant Worker as Worker
  participant D1 as D1
  CLI->>Worker: PUT /entries/{id} with Authorization Bearer
  Worker->>Worker: Compares the token hash
  Worker->>D1: The same batch as the edit screen
  D1-->>Worker: Success or failure of the whole sequence
  Worker-->>CLI: Entry, 401, 422, or 503
```

Delete reads the delivered record inside the same batch. Only when that row exists does it keep a tombstone and remove the body rows. It does not remove the delivered record.

```mermaid
sequenceDiagram
  participant Owner as Owner
  participant Worker as Worker
  participant D1 as D1
  Owner->>Worker: DELETE
  Worker->>D1: The batch reads delivery_records
  alt A delivered row exists
    Worker->>D1: Insert a tombstone and delete the body rows
    Worker-->>Owner: The public canonical URL is 410
  else No delivered row
    Worker->>D1: Delete only the body rows
    Worker-->>Owner: The public canonical URL is 404
  end
```

## Data model and ER diagrams

The `{id}` in the canonical URL is a lowercase UUID from `crypto.randomUUID()` at create time. The ID is chosen in the Worker first, because a later statement in a batch cannot bind a value returned by an earlier statement. Title changes do not update the ID. The ID is not reused for another entry.

Timestamps are UTC ISO 8601 strings. `publishedAt` is set to the commit time only when the entry becomes deliverable. It stays when the entry is already deliverable. It becomes NULL when the entry stops being deliverable. It is set again when the entry becomes deliverable once more. An article or bookmark create may name a calendar day. The host stores 00:00:00 in Asia/Tokyo on that day as `created_at`. A public create also stores that instant as `publishedAt`. `updated_at` stays the commit time. An empty day leaves `created_at`, and `publishedAt` when public, at the commit time. A day that is not on the calendar returns 422 `invalid_posted_date` and stores nothing. A diary create, a note create, and an update do not read the day.

The view-path comparison key is the normalized title with each space replaced by `_`. Percent-encoding is applied only when emitting a URL. Titles whose keys match before encoding collide. A colliding entry's `view_path` is NULL, and its public URL is only the canonical URL.

These comparison keys are used by the API, the edit screen, Gyazo images, copied Scrapbox files, the human-readable feeds, the install manifest, the default article share image, the home share image, and title search. A title whose comparison key matches one of them gets no view path. `manifest.webmanifest` is the document [Install](../install/requirements.md) serves at that path. `default-og-image.png` is the article PNG [Public reading](../public-reading/requirements.md) serves at that path. `og-image-weblog.png` is the home PNG that feature serves at that path. `search` is the results page [Title search](../search/requirements.md) serves at that path.

- `e`
- `edit`
- `entries`
- `tokens`
- `feed`
- `feed.xml`
- `feed.json`
- `users`
- `gyazo`
- `files`
- `note-images`
- `new`
- `login`
- `search`
- `.well-known`
- `manifest.webmanifest`
- `default-og-image.png`
- `og-image-weblog.png`

An old key dropped because of a collision or a reserved name redirects with 301 to that entry's canonical URL. If the destination entry is public and still has a view path, the redirect target is that view path.

```mermaid
erDiagram
  entries ||--o{ edges : "source_id"
  entries ||--o{ past_titles : "entry_id"
  entries ||--o{ path_redirects : "entry_id"
  entries ||--o| delivery_records : "entry_id"
  entries ||--o| tombstones : "entry_id"
  entries ||--o{ note_images : "entry_id"
```

`delivery_records` and `tombstones` remain after the entry row is gone. Foreign-key delete cascades do not remove them. Edges, past titles, path redirects, and `note_images` rows are deleted by explicit statements in the delete batch. Each object at `notes/{id}` is deleted after that batch.

The tables are as follows.

- `entries` holds id, kind, title, body, visibility, bookmark_url, published_at, cosense_page_id, created_at, updated_at, and view_path. kind is one of the five kinds. visibility is only draft or public. view_path is unique, and many rows may have NULL. cosense_page_id is unique and may be NULL. The owner's HTTP API does not accept cosense_page_id. Update SQL does not write that column.
- `last_imported_body` and `source_updated_at` are columns of `entries`. NULL is allowed. This feature's SQL does not write them. Only an import commit writes them.
- `edges` holds source_id, written_title, and target_id. target_id may be NULL. Indexes are on source_id and written_title.
- `past_titles` holds entry_id, title, and recorded_at. The primary key is entry_id plus title. title is indexed.
- `path_redirects` has path_key as its primary key and holds entry_id.
- `owner_token` is always one row. It holds only hash and issued_at.
- `delivery_records` has entry_id as its primary key. This feature does not insert rows.
- `tombstones` holds entry_id and deleted_at. It has no body.
- `note_images` holds id, entry_id, position, media_type, byte_length, and alt_text. id is the primary key. entry_id is not unique. position is the order on that entry. There is no foreign key. The index `note_images_entry` is entry_id then position. alt_text is the alternative text, with surrounding whitespace removed, and it may be empty for an article or a bookmark. A note image still requires that text. The bytes are not in this row. The object key is `notes/{id}` in the R2 binding `STORAGE`. For a note, id is the entry id, so an existing object stays at `notes/{entryId}`. That binding is not the bucket `gyazo-archives`.

When more than one target matches, target_id is NULL. That happens when two or more public entries share the current title, or when only past titles match and more than one share the same recorded time. When past titles pick out one entry, the one with the latest recorded_at is chosen. The target_id stored for the owner is the result of resolution that includes drafts. An unauthenticated response resolves again using only public entries. A target_id that points at a draft is not shown in an unauthenticated response.

One write batch does the following, in order.

1. If this entry's old view_path is changing and is not empty, insert a redirect from that key to this entry_id.
2. If another row already has the same comparison key, insert a redirect from that key to the entry that holds it now.
3. Update this entry's fields and its new view_path. A note with an empty title, and a reserved path, set view_path to NULL.
4. Delete edges for this source_id.
5. Insert the extracted edges with one INSERT that uses `json_each`. The Worker binds a JSON array. `json_each` is documented in [Query JSON](https://developers.cloudflare.com/d1/sql-api/query-json/).
6. When the title changed, insert one past-title row.
7. If the same view_path now appears on more than one row, set all of those view_path values to NULL.

If the edge JSON does not fit in a 100 KB SQL statement, the Worker does not send the batch. It returns 422 `edges_too_large` and leaves existing rows unchanged. The write is not split across batches. A failed second batch would separate the body from the edges.

An ordinary write finishes in those few statements. Edges are not inserted one row at a time, so the write stays within the Free plan's 50 queries.

An owner save or delete may append activity, delivery-job, and delivered-record statements to this same batch. [ActivityPub](../activitypub/requirements.md) decides those statements. This feature does not. An import change list does not include them. A failed batch leaves both the entry change and those statements uncommitted.

## APIs and interfaces

The external write API is `/entries`. The CLI calls it. The edit screen posts to `/edit`. The Worker accepts that post when the session from `/login` verifies the owner, then calls the same domain operation. `/entries` is not behind Access, because the CLI would then hit a login screen. The design also does not depend on a cookie being delivered to `/entries`.

The shared operations are createEntry, updateEntry, deleteEntry, getEntryForOwner, listEntriesForOwner, and issueToken.

### Edit screen

GET `/edit` does not fetch list data and returns links to the Diaries, Entries, Bookmarks, and Notes child pages. Each child page fetches only its corresponding list from the store and shows that list as a table. Diary, article, and bookmark headings are `ページタイトル・内容`, `移動`, `編集`, and `削除`. Note headings are `ページタイトル・内容`, `移動`, and `削除` because notes have no edit operation. A page shows 10 rows. The `page` query follows the list rules in the requirements. Only a public row shows `移動`. Child-page list loading uses the same owner-authenticated GET `/edit/*` boundary. It does not return the article create form, the bookmark create form, or the note field. GET `/new` returns the article create form, the bookmark create form, and the note create form. On the local dev server, where Access is not in front of the process, GET `/edit`, GET `/edit/*`, GET `/new`, and GET `/mypage` return those screens without a JWT. A POST on that server without a verified owner returns 404 and stores nothing. The diary, article, bookmark, and note create forms are tabs in one list on GET `/new`. With no `title` query, the first HTML selects the diary tab and hides the other panels. A `title` query selects the article tab. Selecting a tab shows that form and hides the others. The URL stays `/new`. The host stores nothing. Text typed in a hidden form stays. GET `/new` does not return the three lists. A `title` query sets the article form's Title input to that decoded value and leaves the bookmark Title input empty. The diary Title input is the current date in Asia/Tokyo, written YYYY-MM-DD. The diary form posts title, body, and visibility to POST `/edit?diary`. Without the query, the article Title input is empty. Reading the query stores nothing. The article form and the bookmark form each show a visibility select labeled Visibility. The options are Public and Draft. Public is selected when the form first appears. The owner can choose Draft before the first save. The article form posts `title`, `body`, `visibility`, and `posted` to POST `/edit`. The bookmark form posts `title`, `bookmarkUrl`, `body`, `visibility`, and `posted` to POST `/edit?bookmark`. `posted` is a date input labeled Posted. It starts empty and is not required. The hint says that an empty field uses the time of the save. The diary form and the note form do not post `posted`. The note form posts `noteBody` and at most one image to POST `/edit?note`, with the acceptance rules for a note. A successful note save redirects with 302 to GET `/e/{id}`. A successful save of an article, bookmark, or page redirects with 302 to the view path when the saved entry is public and its view path is not empty. The path segment is percent-encoded. Every other successful save, including a draft and a public entry with no view path, redirects with 302 to GET `/e/{id}`. A refused save does not redirect. GET `/e/{id}` returns that draft body only when the request is verified as the owner, and the HTML says the entry is a draft. That response uses `Cache-Control: private, no-store` and `Vary: Cookie`. An unverified request matches a missing entry. A view path does not return a draft. A public image URL stays 404 for a draft. The article list includes draft and public, and omits notes, bookmarks, and pages. Each of the four lists is a table when it has a row. The order is newest `createdAt` first, then descending id. A page shows 10 rows. `移動` opens a public entry's view path, percent-encoded as one path segment; when there is no view path it opens `/e/{id}`. For notes, `/e/{id}` is their canonical public URL. A draft row does not show `移動`. `編集` preserves the previous navigation destinations: diaries, articles, and bookmarks open GET `/edit/{id}`, while notes open GET `/e/{id}`. `削除` preserves the existing category-specific POST deletion and submits that row's id. An empty list shows no table and no `移動`, `編集`, or `削除`. A diary or article `ページタイトル・内容` cell shows the title, or the id when the title is empty, and the visibility. A title longer than 80 Unicode scalar values keeps the first 80 and `…`. GET `/edit/{id}` returns that article's form, that bookmark's form, or that page's form, for the owner. A note ID is 404. POST `/edit` creates an article at the submitted visibility. Public is the value when the owner leaves the select as it first appears. Public sets `publishedAt` to the Tokyo midnight of `posted` when that day is present, and otherwise to the commit time, and sets the view path by the same title rule as an update. `created_at` is that same instant. Draft sets no `publishedAt` and no view path, and still stores a named day as `created_at`. An empty `posted` uses the commit time for `created_at`. `updated_at` is the commit time either way. A day that is not on the calendar stores nothing and returns 422 `invalid_posted_date`. A public create with an empty body does not store and returns 422 `empty_body`. A visibility other than draft or public does not store and returns 422 `invalid_visibility`. POST `/edit/{id}` updates that article's title, body, and visibility when the stored kind is article. Visibility is draft or public. A public save with an empty body does not store and returns 422 `empty_body`. The kind stays article. A bookmark ID follows the bookmark update below. A page ID replaces the title and the body and keeps kind page. The form has no visibility control. A submitted visibility value does not change the stored visibility. `publishedAt` stays as stored. The save does not write the Cosense page ID, the last imported body, or the source updated time. An empty body does not store and returns 422 `empty_body`. A whitespace-only body is stored. An empty title returns 422 `missing_title`. The view path follows the article update rule. Images follow the article image rule. Public HTML for the page does not list those images under the body. GET `/edit` does not list pages. POST `/edit/tokens` issues a token, or reissues one.

GET `/` does not include the note field. It does not read `Cf-Access-Jwt-Assertion` or the `CF_Authorization` cookie to choose that field. The calendar is the same for every caller. The response does not include a draft body and does not use `Cache-Control: private, no-store` or `Vary: Cookie` for a note field. On the local dev server the field is also absent.

The note create form on GET `/new` submits the body, as `noteBody`, and at most one image to POST `/edit?note`. The owner chooses the image with a file control labeled `画像を添付`, or pastes an image into the field. Text pasted without an image stays in the body. A second acceptable image replaces the first before submit and keeps the alternative text already typed. When an image is shown, the field asks for that text with a control labeled `代替テキスト`. The text is required. Surrounding whitespace is removed. A value of only whitespace is missing. More than 1500 Unicode scalar values is refused as `image_alt_length`. A missing value is 422 `image_alt`. Removing the image submits no image and does not store that text. The host accepts the bytes only when they are JPEG, PNG, GIF, or WebP and at most 8 MiB. An unacceptable file does not replace an image already shown and stores nothing. More than one image in the request stores nothing. The post stores kind note, an empty title, and visibility public. The body stays the submitted text, including the empty string when an image is present. `publishedAt` is the commit time. `view_path` stays NULL. An empty body with no image stores nothing and returns 422 `empty_body`. A body of only whitespace is stored. The image bytes go to the R2 binding `STORAGE` before the entry row is committed. If that write fails, the host stores no entry and returns 503 `store_unavailable`. If the entry-row batch fails, the host deletes the object stored before that batch, including when no image row exists. The public image URL is `GET /note-images/{id}`, defined in [Public reading](../public-reading/requirements.md). Success redirects with 302 to GET `/e/{id}`. GET `/` does not show the note or that canonical URL, including when the query is `posted`. The article list does not include the note. The notes list does. POST `/edit` without `note` still creates an article from title, body, and visibility. It does not read the note confirmation query `?posted=`.

The notes list on GET `/edit` returns draft and public notes, newest `createdAt` first, then descending id. A reply is included. Each `ページタイトル・内容` cell shows the body and the visibility. Line breaks in that body become spaces. More than 80 Unicode scalar values keeps the first 80 and `…`. An empty body with an image shows `画像` and the visibility. The list does not render the image. `移動` on a public row opens GET `/e/{id}`. A draft row does not show `移動`. Notes have no edit operation, so the list omits the `編集` column and does not open GET `/edit/{id}`. Delete submits that row's note as `noteId` using the absolute action `/edit?deleteNote`, so the POST reaches the delete handler mounted on `/edit` from the `/edit/notes` list. Only a stored note is removed, along with that source's edges, past titles, path redirects, the `note_images` row, and the object at `notes/{entryId}`. `delivery_records` stays. When a record exists, the delete inserts that id and `deleted_at` into `tombstones`. When no record exists, it writes no tombstone. The delete does not change `in_reply_to_id` or `thread_root_id` on any other row. Public GET `/e/{id}` is 410 when the row is gone and a tombstone exists, and the response omits the deleted body. An id that is missing or is not a note is 404 and deletes nothing.

Each public note on GET `/e/{id}` includes a reply field when that request is verified as the owner by the same JWT rules as GET `/edit`. Access covers `/login`. A missing or invalid JWT leaves the page at 200 and omits every reply field. The thread of bodies does not change. When a field is included, the response uses `Cache-Control: private, no-store` and `Vary: Cookie`. On the local dev server, where Access is not in front of the process, the field is included.

A verified owner's view path, GET `/{title}`, and canonical page, GET `/e/{id}`, for a public article, bookmark, or page include an edit link inside `.entry-heading`, beside the title. That heading lays the title and the link out in one flex row, and the row wraps when they do not fit. The public host does not use a Digital Agency class on that heading. The visible text is `edit`. The href is `/edit/{id}` for that entry. GET `/{title}` reads `Cf-Access-Jwt-Assertion`, and reads the `CF_Authorization` cookie only when that header is absent, only to include or omit this link. GET `/e/{id}` for an article, a bookmark, or a page reads the same values for the same link. A missing or invalid JWT leaves the page at 200 and omits the link. A note omits the link. The body does not change. When the link is included, the response uses `Cache-Control: private, no-store` and `Vary: Cookie`. On the local dev server, where Access is not in front of the process, the link is included.

When GET `/{title}` finds no public entry, the public host's first HTML omits the `作成` link. That HTML does not vary on the admin cookie. The page script adds a link whose visible text is `作成` only after GET `/login/status` on the write host says the browser is the owner. The href is `https://weblog.yamanoku.app/new?title=` plus the path title percent-encoded. The public loader does not read a JWT for this link. The host stores no entry. On the local dev server the first HTML includes the link. Its href is `/new?title=` on that origin. GET `/new` with that query shows the article create form and sets its Title input to the decoded title. The diary tab is not the selected tab. The diary Title input stays the Tokyo date. The bookmark Title input stays empty.

The reply field submits `noteBody` and `replyTo` to POST `/edit?reply`. `replyTo` is the id of the note the owner chose on that page. The post stores kind note, an empty title, and visibility public. `publishedAt` stays NULL. `view_path` stays NULL. `in_reply_to_id` is the chosen note's id. `thread_root_id` is the chosen note's `thread_root_id` when that column is set, and otherwise the chosen note's id. An empty `noteBody` stores nothing. When the chosen note is a stored public note, the response redirects with 302 to GET `/e/{replyTo}?refused=empty_body`. That page shows the empty-body refusal to the owner. A body of only whitespace is stored. When `replyTo` is missing, is not a note, or is not public, the response is 404 and stores nothing. Success redirects with 302 to GET `/e/{id}` of the new note. POST `/entries` does not set either reply column. A note created there is not a reply.

GET `/edit` also returns the bookmark create form and the bookmark list described above. The bookmark list includes draft and public, and omits articles, notes, and pages. Each `ページタイトル・内容` cell shows the title, the external URL, and the visibility. A title or URL longer than 80 Unicode scalar values keeps the first 80 and `…`. `移動` opens that public bookmark's permalink and is absent on a draft row. `編集` opens GET `/edit/{id}`. The order is newest `createdAt` first, then descending id. POST `/edit?bookmark` creates a bookmark at the submitted visibility. The form submits `title`, `bookmarkUrl`, `body`, `visibility`, and `posted`. Public is the value when the owner leaves the select as it first appears. The stored body is the submitted text. The host does not insert `bookmarkUrl` into the body. `bookmark_url` is the submitted URL with whitespace removed from both ends. An empty title after removing whitespace from both ends stores nothing and returns 422 `missing_title`. A `bookmarkUrl` that is missing, or empty after that trim, stores nothing and returns 422 `missing_bookmark_url`. A visibility other than draft or public stores nothing and returns 422 `invalid_visibility`. A draft may have an empty body. A public bookmark may have an empty body. A public create sets `publishedAt` and `created_at` to the Tokyo midnight of `posted` when that day is present, and otherwise to the commit time, and sets the view path by the same title rule as an article update. A draft create sets no `publishedAt` and no view path. A named day is still `created_at`. An empty `posted` uses the commit time for `created_at`. `updated_at` is the commit time either way. A day that is not on the calendar stores nothing and returns 422 `invalid_posted_date`. The create does not create an article or a note.

The article form, the bookmark form, and GET `/edit/{id}` send `entryImages` in order. Each item has an id and alt. A new image also has base64 bytes. The id is a lowercase UUID chosen in the browser, so the owner can place `/note-images/{id}` before the response. The bytes are accepted only as JPEG, PNG, GIF, or WebP, at most 8 MiB, sniffed from the bytes. Empty alt is stored as an empty string. More than 1500 Unicode scalar values is 422 `image_alt_length` and leaves the previous entry. A file that fails the byte check is 422 `image_type` or `image_too_large` and is not added to images already shown. The control labeled `本文に入れる` inserts `![alt](/note-images/{id})` at the cursor. `]` and line breaks in that inserted alt become spaces. Removing an image drops it from `entryImages` and does not rewrite the body. The submitted list replaces that entry's images. An id that already belongs to another entry stores nothing. A store failure is 503 `store_unavailable` and does not leave the new entry. When the save includes images, the entry insert or update and the `note_images` changes are one batch. A new id is stored in R2 before that batch, and those objects are deleted when the batch fails. Bytes on an id that entry already owns are 422 `image_type`. The save changes neither the rows nor the objects. An id omitted from the submitted list has its object deleted after the batch. A failed object delete does not fail the save. Those bytes may remain, and they are not returned as a public image because the row is gone. R2 is outside the D1 batch. A note create puts the entry row and its image row in one batch. The day diary is a later write, because it reads the list after the entry change. GET `/edit/images/{id}` returns the bytes to the verified owner, including a draft, with `Cache-Control: private, no-store`. The public URL stays `GET /note-images/{id}` and returns bytes only when the entry is public. The CLI does not send `entryImages`. On an article create form, and on GET `/edit/{id}` when the stored kind is article, each image also has a checkbox labeled `OG画像にする`. Checking one clears the others. That item's `og` is true only for the checked image. A diary, bookmark, page, or note form does not show the checkbox. `entryImages` stores `og_image` 1 on the checked image's `note_images` row and 0 on the other rows of that entry. A diary, bookmark, page, or note save stores 0 even when one item says `og`. More than one `og: true` is 422 `og_image`. A create stores nothing. An update leaves the previous entry. An image left out of the submitted list drops its row and its mark. A save that does not send `entryImages`, including the CLI, leaves the stored mark.

GET `/edit/{id}` for a bookmark submits `title`, `bookmarkUrl`, `body`, and `visibility`. POST `/edit/{id}` replaces those fields and keeps kind bookmark. A public save with an empty body stores the empty string. An empty title returns 422 `missing_title`. A missing external URL returns 422 `missing_bookmark_url`. Invalid visibility returns 422 `invalid_visibility`. `publishedAt` is set when the bookmark becomes public and is kept while it stays public. A draft save clears `publishedAt`. The view path follows the same rule as an article update.

Delete submits the selected bookmark as `bookmarkId` using the absolute action `/edit?deleteBookmark`, so the POST reaches the delete handler mounted on `/edit` from the `/edit/bookmarks` list. Only a stored bookmark is removed, along with that source's edges, past titles, path redirects, the `note_images` rows, and each object at `notes/{id}`. `delivery_records` stays. When a record exists, the delete inserts that id and `deleted_at` into `tombstones`. When no record exists, it writes no tombstone. Public GET `/e/{id}` is 410 when the row is gone and a tombstone exists, and the response omits the deleted body. An id that is missing or is not a bookmark is 404 and deletes nothing.

Delete on the diary list submits the selected diary as `diaryId` using the absolute action `/edit?deleteDiary`, so the POST reaches the delete handler mounted on `/edit` from the `/edit/diaries` list. Delete on the article list submits the selected article as `articleId` using the absolute action `/edit?deleteArticle`, so the POST reaches the delete handler mounted on `/edit` from the `/edit/entries` list. Only a stored entry of that kind is removed, along with that source's edges, past titles, path redirects, the `note_images` rows, and each object at `notes/{id}`. `delivery_records` stays. When a record exists, the delete inserts that id and `deleted_at` into `tombstones`. When no record exists, it writes no tombstone. Public GET `/e/{id}` is 410 when the row is gone and a tombstone exists, and the response omits the deleted body. An id that is missing or is not that kind is 404 and deletes nothing.

The shared write fields are kind, title, body, visibility, and bookmarkUrl. An article create and a bookmark create may also submit `posted`. The article create form submits title, body, visibility, and posted. The article edit form submits title, body, and visibility. The bookmark create form submits title, bookmarkUrl, body, visibility, and posted. The bookmark edit form submits title, bookmarkUrl, body, and visibility. An edit save does not change `created_at`. The HTML response shows the committed canonical URL, or the refusal code. A response that contains a token uses `Cache-Control: no-store`. GET responses do not show the token value.

### Dated diary ensured on a public save

A successful public save of an article or a bookmark calls the same helper after the entry row is committed. The date is the `Asia/Tokyo` calendar date of that entry's `created_at`. A note save, a draft save, a reply, a diary save, a page save, and an entry that stores a Cosense page ID do not create a diary and do not replace one. A refused save does not call the helper.

When no diary has that title, and the saved row is public, the helper stores one public diary. The title is that date. `publishedAt` and `created_at` are the commit time. The view path follows the article title rule. The body is one Markdown link per entry in the same-day list, in that list's order. The label and the path are the same-day link. A `]` or a line break in the label becomes a space. The helper does not send an activity. It does not write edges. Related pages read the body, including a path `/e/{id}`.

When one public diary has that title and its body still equals the link list from before this save, the helper replaces the body with the new list and sets `updated_at` to the commit time. Title, visibility, `publishedAt`, and `created_at` stay. A body that differs is left as written. A draft diary, and more than one diary with that title, are left as stored. The helper does not add another row. When the new list would be empty, the helper does not clear the body. Delete and a save that makes the row a draft use the same replacement rule and do not create a diary.

### CLI and `/entries`

The CLI sends the `WEBLOG_TOKEN` environment variable as a Bearer token. It does not write the token into the repository or a file. The base URL is `WEBLOG_URL`, and the default is `https://weblog.yamanoku.app`. The CLI sends JSON and reads the body from a file for create and update. JSON requires `kind`, `title`, and `visibility`; an omitted `body` is the empty string. A bookmark requires `bookmarkUrl`. An update replaces the complete set of fields rather than applying a partial patch. Kind changes are allowed, keep the same ID and `createdAt`, and apply the destination kind's validation and visibility rules. A note's title is empty, and non-bookmarks store an empty external URL. This API does not set images, Cosense IDs, or reply relations. The CLI API allows draft notes.

- POST `/entries` creates an entry.
- PUT `/entries/{id}` replaces the fields.
- DELETE `/entries/{id}` deletes the entry.
- GET `/entries/{id}` is the owner's get-one.
- GET `/entries` is the owner's list. It accepts optional `kind`, `visibility`, and `cursor` query parameters. `kind` and `visibility` filters combine with AND. A `cursor` is the returned `nextCursor`, which resumes after its updatedAt and id position.
- POST `/tokens` reissues a token when a valid Bearer token is present. A CLI with no token cannot call it. The first issue is only POST `/edit/tokens`. The success body is JSON with one `token` field. A missing or invalid Bearer is 401 JSON with one `error` field, `unauthorized`.

GET `/mypage` includes a form whose accessible name is the heading `CLI トークン` and whose submit button is `CLI トークンを発行`. The form posts to POST `/edit/tokens` and does not show a token value. GET `/edit` does not include that form. POST `/edit/tokens` returns an HTML document that includes the new token once. POST `/tokens` and POST `/edit/tokens` both send `Cache-Control: no-store`. A store failure on either route is 503 `store_unavailable` and does not include a token.

A successful create, update, or get returns JSON with id, canonicalUrl, viewPath, kind, title, body, visibility, bookmarkUrl, publishedAt, createdAt, updatedAt, and edges. Each edge has title and targetId. targetId may be null. cosensePageId may appear in the owner's JSON. It does not appear in public HTML. The list returns the same fields, 50 at a time, ordered by updatedAt descending and then id descending. It includes `nextCursor` only when more rows exist. The cursor is updatedAt and id. This page size is not the human-readable feed page size. DELETE succeeds with 204. A missing ID and a tombstone ID both return the same 404 `not_found`.

Refusal JSON has one `error` field.

- 401 `unauthorized`. The caller is not the owner. The response does not reveal whether a draft exists.
- 422 `missing_title`. A title-required kind has an empty title after normalization.
- 422 `missing_bookmark_url`. A bookmark has no external URL.
- 422 `invalid_kind`. The kind is not one of the five.
- 422 `invalid_visibility`. The visibility is not draft or public.
- 422 `empty_body`. The visibility is public and the body is the empty string. A bookmark is not this refusal.
- 422 `edges_too_large`. The edges do not fit in one SQL statement.
- 503 `store_unavailable`. The batch failed, or D1 refused the query under the free allowance.

A missing body key is treated as the empty string. When the visibility is public and the body is empty, the Worker returns 422 `empty_body` and stores nothing, except a bookmark. A public bookmark stores the empty string. When the visibility is draft and the body is empty, it stores the empty string. A whitespace-only body is not empty. If an article, note, or page omits the external URL, bookmark_url is empty.

### Public URLs

GET `/e/{id}` is the response for the canonical URL, whose host is fixed as `weblog.yamanoku.net`. The request Host header does not change the canonical URL.

- A public entry is 200 HTML. The title and body are escaped text. Anchor tags for links are added by the public-reading feature. When Accept asks only for Activity Streams, this feature does not return that HTML. [Public reading](../public-reading/requirements.md) and [ActivityPub](../activitypub/requirements.md) specify the object.
- A verified owner receives the draft body as 200 HTML on GET `/e/{id}`, and the HTML says the entry is a draft. An unverified request is 404 and does not say that the entry is a draft. The owner can also read the body at GET `/entries/{id}` and GET `/edit/{id}`.
- A tombstone is 410. When Accept contains `application/activity+json` or `application/ld+json`, and it contains neither `text/html` nor `*/*`, the response is an Activity Streams Tombstone. Its id is the canonical URL and its type is Tombstone. The deleted body is absent. Any other Accept is 410 HTML and also omits the deleted body.
- An ID with neither a row nor a tombstone is 404.

GET `/{comparison key}` is decided after the fixed paths.

- If it matches a public view_path, the response is that entry's HTML.
- A draft view_path is not returned on this route. The owner reads a draft at GET `/e/{id}`.
- If the redirect destination is public, the response is 301. The target is the current view path when one exists, and otherwise the canonical URL.
- If the destination is a draft, this route does not redirect and does not read owner credentials. In this feature the response is 404. Public reading handles that path as a missing title.
- If nothing matches, this feature returns 404. That 404 does not include a draft body. An empty page for a title with a public inbound edge is decided by public reading.

## External service integration

Browser verification of the owner uses Cloudflare Access on the Free plan. The contract is in the requirements. This design adds the verification steps.

The Access application path is `/login`. The Worker reads `Cf-Access-Jwt-Assertion` on `/login`, `/edit`, `/edit/*`, `/new`, and `/new/*`, and reads the `CF_Authorization` cookie only when that header is absent. Access adds the header on `/login`. It does not add the header on `/edit` or `/new`. The cookie set at `/login` is sent to those paths because the Access cookie path attribute stays off, so the cookie is scoped to the host. [Cloudflare's authorization cookie](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/) says that attribute, when enabled, limits the cookie to the application path and forces a new login for another path. It verifies the signature with the team certificate whose `kid` equals the `kid` in the JWT header. A missing `kid`, or a `kid` that is not in the certificate set, means the caller is not the owner. The certificate URL is `https://<team-name>.cloudflareaccess.com/cdn-cgi/access/certs`. iss is the team domain. aud is the Access application's AUD. The caller is the owner only when the verified JWT email matches the configured owner email. ASCII case differs are ignored. A missing email, a bad signature, expiry, or a different aud means the caller is not the owner.

Certificate fetch stays in the adapter. The JWT key set is cached in the isolate. The domain does not know this URL. Only the adapter depends on a verification library. Cloudflare's Worker example uses `jose`. This design follows that example and does not import it from the domain.

The settings are `TEAM_DOMAIN`, `POLICY_AUD`, and `OWNER_EMAIL`. They are not stored in the repository. This document does not choose the owner's email address.

D1 is the storage adapter. The binding name is `DB`. The domain does not know `D1Database`. Errors that say the free allowance was exceeded become 503 `store_unavailable`. The response does not tell the owner to move onto a paid plan.

## Data handling

The entry body and title are the plain text the owner submitted. The stored form is not an HTML rendering. The created time is when the create batch commits. The updated time is when a later batch commits.

A past title is added in the batch that changes the normalized title. Past titles are not removed. This feature's update does not change the Cosense page ID. The import feature may set it only by passing an optional argument into the same domain operation. It is not an HTTP field.

A CLI token is 32 random bytes encoded as base64url. Only the SHA-256 hash is stored, as lowercase hex. The issuance response returns the value once and replaces the single `owner_token` row. Reissue updates every stored hash and, when more than one row exists, deletes the extra rows, in one batch. The value is not written to logs or public responses.

The delete batch removes edges, past_titles, path_redirects, and note_images for that entry_id, and the entries row. Object bytes are deleted after that batch. A failed object delete still counts as a successful entry delete, and the day diary is still written. Bytes that remain are not returned as a public image, because the row is gone. It does not remove delivery_records. Only when that row exists does it insert the id and deleted_at into tombstones. It does not copy the body. An undelivered delete creates no tombstone.

The owner's list and get return only rows that remain in entries. A tombstone is not an editable entry.

## Authentication and authorization notes

Every write, delete, token issuance, and owner get or list is verified per request. A screen sitting behind Access is not enough on its own.

On `/edit`, `/new`, and `/mypage`, the JWT must show the owner. When it does not, the protected page response is 404 and nothing is stored. The local dev server is the exception for looking: `vp dev` sets Vite's `import.meta.env.DEV`, and GET `/edit`, GET `/edit/*`, GET `/new`, and GET `/mypage` then return the screens without a JWT, including drafts and GET `/edit/images/{id}`. An unverified GET `/login` that reaches the Worker returns 401; a verified GET `/login` redirects to `/mypage`. POST and every other method on `/edit` and `/new` return 404 and store nothing. `vp preview` and deploy leave `DEV` false, so they keep these checks. On `/entries` and `/tokens`, the Bearer hash must match `owner_token`. When both credentials are present, the request is allowed if at least one shows the owner. If neither verifies, the response is 401. HTTP signature headers are not a credential for this feature.

An invalid Bearer token is 401. A browser request under `/edit` or `/new` that Access cannot verify as the owner is 404. A request for `/login` that reaches the Worker without that verification is 401. Checking an already issued token does not call Access.

Only one token row is valid. After reissue, the previous token receives 401.

## Security considerations

A JWT is not accepted merely because the header is present. The adapter verifies the signature, iss, aud, expiry, and email.

Token hash comparison reads every byte of the two equal-length values. It does not return at the first mismatch.

The public response for a draft is the same 404 as a missing row. The error body does not contain the word draft.

The token value, the JWT, `OWNER_EMAIL`, and the AUD do not appear in logs, the repository, or public HTML.

POST from the edit screen stays behind Access. `/entries` is not authorized by a cookie. A Bearer token is the only credential from outside Access.

A request whose method is not GET, HEAD, or OPTIONS is answered with 403 `cross_site` before the team certificate is fetched, when `Sec-Fetch-Site` is `cross-site` or when `Origin` is present and is not this request's origin. The body is `text/plain; charset=utf-8` and `Cache-Control` is `no-store`. Nothing is stored. A missing `Origin` together with a missing `Sec-Fetch-Site` is not this refusal. The CLI takes that path and still has to present a Bearer token.

A `kid` missing from the cached team certificate causes one refresh on that isolate. Another missing `kid` does not refresh again for 60 seconds. A failed certificate fetch is reused for 60 seconds. Verification still fails when the key does not match.

## Deployment notes

The first deploy creates this document's tables in an empty D1 database. There is no migration from an existing site. A database that already has entries adds nullable `in_reply_to_id` and `thread_root_id`. Existing rows keep NULL in both columns. Those notes stay deliverable.

The shared header on every HTML page requests `/login/status` with same-origin credentials and switches its destination and label from the server's verified-owner result. When unverified, it links to GET `/login`, shows a login icon, and has accessible name ログイン. When verified, it links to GET `/mypage`, shows a user icon, and has accessible name マイページ. If the request is pending or fails, it shows the unverified state. On GET `/mypage`, the link is current. The response from the status route is private and not cached; it reveals only whether the current request is verified, never identity data. Access covers `/login`. A verified GET `/login` redirects to GET `/mypage`; `/mypage` returns the operation screen formerly served at `/login`, with page name マイページ. `/edit` and `/new` stay off the Access application, so an unverified request is 404 from the Worker. Putting the whole host behind Access would place the unauthenticated canonical URL behind a login screen. That placement contradicts this feature's public responses.

The owner issues the first CLI token from a browser session that GET `/login` has verified. The form is on GET `/mypage`. The request is still POST `/edit/tokens`, so issuance stays on the owner gate that already covers `/edit/*`. Until then, the CLI cannot write.

## Alternatives considered

### Create the dated diary when the date page is opened

Opening `GET /YYYY-MM-DD` could insert the diary on that read. The calendar would stay unlinked until someone opened a missing date, and a read would write D1. The save path creates the diary before the next home render.

### Leave the generated body empty

A public diary refuses an empty body. Related pages also need a page link in the body. The generated body is those links.

### Put the image URL into the body

The owner would see a URL they did not type, and an image-only note would need invented text. The body stays the typed text. The image is a separate object.

### Write the bytes into `gyazo-archives`

That bucket is the existing Gyazo archive. A note post does not upload into it. The note image uses the R2 binding `STORAGE`.

### Allow more than one image on a note

The owner limited a note to one image. A second choice replaces the first before submit. A request that carries more than one image stores nothing. An article and a bookmark are not under that limit. Their images stay in `note_images` because the public URL and the object key are already that table. A second table would split one read.

### List each reply on the home page

The owner would see every reply as its own item on GET `/`. The requirements keep a reply on the canonical page of its thread. GET `/` lists notes that are not replies.

### Reply only to the first note

The owner would append every reply to the first note and could not answer a later note. The requirements let the owner reply to any note in the thread and show which note each reply answers.

### Put the write API behind Access as well

The CLI would also pass through a login screen. The requirements say the CLI does not go through the browser login. The selected split is that the Worker checks the Bearer token itself.

### Forward the cookie to unprotected `/entries`

The browser could post the form directly to `/entries`. Cloudflare does not say the cookie is always passed, and it recommends verifying the header. The note create form posts to `/edit`. The Worker verifies the session cookie there, because Access adds the header on `/login` and not on `/edit`. GET `/` does not read the cookie to include a note field.

### INSERT one edge row at a time

The code is simpler. A page with many links would exceed the Free plan's 50 queries per invocation. The selected write is one INSERT that uses `json_each`. A page that exceeds 100 KB is refused with 422 before the batch.

### Put notes in the article list

The owner would see notes in the same list as articles. Article items open an edit screen. Notes would not. The decided screen is a separate notes list. The notes are rows in a separate table. `移動` on a public row opens GET `/e/{id}`. Delete stays on that list. The list does not open the article edit screen.

### Add a kind select to the article form

The owner would pick note on the article form. The decided screen is a separate field. A note post does not submit a title and does not pass through the draft article path.

### Save a bookmark as an immediate public note

The owner would post a URL and a comment once, with delete and no edit screen. The requirements for a bookmark require a title and an external URL, and the owner asked for create, list, update, and delete on the edit screen. The selected screen is a create form on GET `/new`, a separate list on GET `/edit`, GET `/edit/{id}`, and delete of that bookmark only. The create form's visibility select starts on Public.

### Show the new note in the article list

The owner would see the post again on `/edit`. The requirements keep notes out of the article list. The success response on GET `/` carries the canonical URL.

### Import an ORM or D1 types from the domain

Queries would be shorter to write. The product chooses `void/db` for the store adapter. Importing it from the domain would place that library in the domain. The adapter imports `void/db` and runs the batch. The domain passes only the list of changes that the batch must commit.

## Open questions

None that block this design. Revising the extraction rules remains open in the requirements. Extraction stays in one domain function. Changing those rules does not change the tables. The three requirements to write when Access is removed also remain open in the requirements. Version 1 browser authentication stays Access.
