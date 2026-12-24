# Page map

[日本語](pages.ja.md)

## About this document

This design assigns each HTTP path of [weblog.yamanoku.net](../../products/weblog/product.md) to a Svelte page or to a route that is not a page. The behavior of each path stays in [owner writing](../../products/weblog/features/owner-writing/requirements.md), [public reading](../../products/weblog/features/public-reading/requirements.md), and [ActivityPub](../../products/weblog/features/activitypub/requirements.md). [Cosense import](../../products/weblog/features/cosense-import/requirements.md) adds no path on this host.

### Audience

People and agents implementing or changing these paths.

### Prerequisites

The requirements linked above. One Void application serves this host. The screen library is Svelte. Public HTML and the edit screen run in the browser after the first HTML response.

### Outside this document

- Field validation, feed documents, empty-page HTML, and draft rules. Those stay in the requirements linked above.
- Federation signatures, the queue, and the activity document body. Those stay in the ActivityPub requirements.
- The owner CLI. It calls this host and has no page here.
- Visual design.

## Implementation approach

The deliverable is one map for the paths the requirements already name. [Install](../../products/weblog/features/install/requirements.md) adds the manifest and its icons. [Title search](../../products/weblog/features/search/requirements.md) adds `GET /search` and `GET /search/suggest`.

[Pages Routing](https://void.cloud/guide/pages-routing/overview) starts when a `pages/` directory exists. It can live alongside `routes/`. The first request for a page receives rendered HTML. Later navigation on this host runs the loader and updates the page without reloading the document. Public HTML and the edit screen use that mode. The screen adapter is `@void/svelte`. This app does not export `ssr = false`. Void `sourceDir` is `src`, so those directories are `src/pages/` and `src/routes/`. `npm run dev`, `npm run build`, and deploy run from the repository root. `void.config.ts`, `vite.config.ts`, and `package.json` stay there.

A path whose response is not an HTML page stays under `src/routes/`. Feeds, image bytes, Activity Streams, and the owner JSON API are those paths. A loader calls the domain and returns props. An action calls the same write operation as the CLI. The domain does not import Svelte or `void/db`. Page files do not import `void/db`.

The Worker matches a fixed path before a title path. A title is one path segment. Owner writing reserves these comparison keys, so a title does not take their URL: `e`, `edit`, `entries`, `tokens`, `feed`, `feed.xml`, `feed.json`, `users`, `gyazo`, `files`, `note-images`, `new`, `login`, `search`, `.well-known`, `manifest.webmanifest`, `default-og-image.png`, and `og-image-weblog.png`. `GET /pages` is not a Svelte page. It is the title path for the comparison key `pages`.

## Architecture and sequence diagrams

No diagram. The tables below are the map. A second picture would repeat the same paths.

## Data model and ER diagrams

None. This design adds no table and no column.

## APIs and interfaces

Canonical URLs stay on `https://weblog.yamanoku.net`. The request Host header does not change them. Edit links and write screens use `https://weblog.yamanoku.app`, as [Write host](../../products/weblog/features/write-host/requirements.md) states.

### Svelte pages

These files live under `src/pages/`. The first response is HTML. After that, a move to another page in this table runs in the browser and does not replace the whole document. A direct request still returns the status the linked requirements name.

| Path                        | Role                                                                                                                                                                          |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /`                     | A month calendar. Another month sets `month`. The note field is absent. `page` is ignored.                                                                                    |
| `GET /{title}`              | Public entry HTML, or the empty page when the requirements say so.                                                                                                            |
| `GET /e/{id}`               | HTML for the canonical URL when the request is not the Activity Streams case below. A verified owner also receives a draft here. An unverified draft matches a missing entry. |
| `GET /login`                | The Cloudflare Access login page. A verified response links to `/edit` and `/new` and includes no draft body.                                                                 |
| `GET /search`               | Title search results. `q` is the fragment and `page` is the page. The behavior is [Title search](../../products/weblog/features/search/requirements.md).                      |
| `GET /mypage`               | Owner operation screen named マイページ. A form posts to `POST /edit/tokens` and does not show a token value. No draft body.                                                  |
| `GET /edit`                 | Links to the diary, article, bookmark, and note lists. No list data, no create form, no note field, and no CLI token form.                                                    |
| `GET /new`                  | Article, bookmark, and note create forms, one tab at a time. No lists.                                                                                                        |
| `GET /edit/{id}`            | Edit form for that article, bookmark, or page. A note ID is 404.                                                                                                              |
| `POST /edit`                | Create an article at the submitted visibility. The create form starts on Public and can select Draft. The form may send many images. Success redirects to that entry's page.  |
| `POST /edit?note`           | Create a public note from the note create form on GET `/new`. The form sends the body and at most one image. Success redirects to GET `/e/{id}`.                              |
| `POST /edit?bookmark`       | Create a bookmark at the submitted visibility. The create form starts on Public and can select Draft. The form may send many images. Success redirects to that entry's page.  |
| `POST /edit/{id}`           | Update that article, bookmark, or page, including its images. A page keeps its kind and visibility. Success redirects to that entry's page.                                   |
| `GET /edit/images/{id}`     | Image bytes for the verified owner, including a draft.                                                                                                                        |
| `POST /edit?deleteDiary`    | Delete one diary from the edit screen.                                                                                                                                        |
| `POST /edit?deleteArticle`  | Delete one article from the edit screen.                                                                                                                                      |
| `POST /edit?deleteNote`     | Delete one note from the edit screen.                                                                                                                                         |
| `POST /edit?deleteBookmark` | Delete one bookmark from the edit screen.                                                                                                                                     |
| `POST /edit/tokens`         | Issue or reissue the CLI token from the browser.                                                                                                                              |

An old public title path redirects as owner writing and public reading require. The target is the current view path, or the canonical URL when the entry has no view path. A draft is not that target.

### Routes that are not pages

These handlers live under `routes/`. They are outside the browser move between Svelte pages.

| Path                               | Role                                                                                                                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /search/suggest`              | JSON title suggestions for `q`. An empty `q` returns no items and does not read titles. The behavior is [Title search](../../products/weblog/features/search/requirements.md). |
| `GET /feed.xml`                    | Atom for every deliverable entry.                                                                                                                                              |
| `GET /feed.json`                   | JSON Feed for the same entries.                                                                                                                                                |
| `GET /feed/articles.xml`           | Atom for articles.                                                                                                                                                             |
| `GET /feed/notes.xml`              | Atom for notes.                                                                                                                                                                |
| `GET /feed/bookmarks.xml`          | Atom for bookmarks.                                                                                                                                                            |
| `GET /gyazo/{imageId}.{extension}` | Image bytes. `GET /gyazo` with no image id is not this route.                                                                                                                  |
| `GET /files/{fileId}.{extension}`  | Copied Scrapbox file bytes. `GET /files` with no file id is not this route.                                                                                                    |
| `GET /note-images/{id}`            | One stored image for a public note, article, or bookmark. The id is the image id. For a note, that id is the note id.                                                          |
| `GET /e/{id}`                      | The Activity Streams object when Accept asks for Activity Streams and accepts neither HTML nor `*/*`.                                                                          |
| `GET /.well-known/webfinger`       | Resolve this account.                                                                                                                                                          |
| `GET /users/yamanoku`              | The actor document.                                                                                                                                                            |
| `GET /users/yamanoku/outbox`       | Delivered activities.                                                                                                                                                          |
| `GET /users/yamanoku/followers`    | Current followers.                                                                                                                                                             |
| `GET /users/yamanoku/s/{uuid}`     | One activity document. This path has no HTML page.                                                                                                                             |
| `POST /users/yamanoku/inbox`       | Inbox.                                                                                                                                                                         |
| `POST /inbox`                      | The same inbox. GET on either inbox is 405.                                                                                                                                    |
| `POST /entries`                    | CLI create.                                                                                                                                                                    |
| `PUT /entries/{id}`                | CLI full-field replacement.                                                                                                                                                    |
| `DELETE /entries/{id}`             | CLI delete.                                                                                                                                                                    |
| `GET /entries/import`              | Import walk cursor.                                                                                                                                                            |
| `POST /entries/import/plan`        | Import plan for at most 80 pages.                                                                                                                                              |
| `POST /entries/import/pages`       | Import one page.                                                                                                                                                               |
| `POST /entries/import/finish`      | Mark the import walk finished.                                                                                                                                                 |
| `GET /entries`                     | The owner's list.                                                                                                                                                              |
| `GET /entries/{id}`                | The owner's get-one.                                                                                                                                                           |
| `POST /tokens`                     | Reissue a token with a Bearer token.                                                                                                                                           |

Feed cursors stay on the feed path. There is no per-kind JSON Feed. A public diary is in the feeds. A page entry stays out of the feeds until it is stored as diary.

`GET /e/{id}` is one URL. The Activity Streams Accept check runs before the Svelte page. The HTML page does not render the activity document.

`GET /manifest.webmanifest`, `GET /icons/icon-192.png`, and `GET /icons/icon-512.png` are static files. They are not handlers under `routes/`. An unauthenticated GET returns the install document and the icon bytes. The behavior is [Install](../../products/weblog/features/install/requirements.md). `GET /default-og-image.png` is the static file `public/default-og-image.png`. `GET /og-image-weblog.png` is the static file `public/og-image-weblog.png`. An unauthenticated GET returns the PNG for that path. The behavior is [Public reading](../../products/weblog/features/public-reading/requirements.md).

## External service integration

None added here. Cloudflare Access, D1, and remote inboxes stay with the requirements that already use them.

## Data handling

This design adds no stored record. A page receives props from its loader. It does not read D1.

## Authentication and authorization notes

Access covers `/login`. The Worker returns 404 for an unverified `/edit`, `/edit/*`, `/new`, or `/new/*`. Public HTML, feeds, WebFinger, both inboxes, and `/entries` stay outside that login. The credentials for each path stay in the requirements linked above.

Every HTML page uses the shared header. The header wraps the mark and the link to GET `/login` in one row. The mark is on the left and the link is on the right. The link shows an icon. Its accessible name is ログイン. That row takes the header width (`flex: 1 1 100%`). It may wrap inside itself. The link sits at the end of the row (`margin-inline-start: auto`). The title-search form is the next item, and it is not placed between the mark and the link. The form also takes the header width and fills the next line. On GET `/login` the link is the current page. The form's behavior is [Title search](../../products/weblog/features/search/requirements.md).

## Security considerations

Page files import Svelte through `@void/svelte`. They do not import `void/db`, the Cloudflare SDK, or Fedify. A route handler calls the domain. The domain does not import Svelte.

## Deployment notes

Publishing this app does not change the hostname. GET `/new` is another page on that host.

## Alternatives considered

### Serve feeds from Svelte pages

A feed URL would then be a page in the browser. Public reading requires Atom and JSON Feed documents, and image bytes, on those paths. Those responses stay under `src/routes/`.

### Keep the form and login in one item

The search would sit beside the mark, and login would stay at the far end of that item. The request is to put login in one row with the mark, mark on the left and login on the right. The form stays out of that row.

### Keep the edit screen off `src/pages/`

The edit form would be a route with no browser move. Owner writing requires the edit screen to run in the browser after the first HTML. The form stays under `src/pages/`.

## Open questions

None that block this map.
