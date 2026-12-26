# Write host

[日本語](requirements.ja.md)

## About this document

The public face stays on `weblog.yamanoku.net`. The owner writes on `weblog.yamanoku.app`. One Worker serves both names. This is not a relocation. The parent product is [weblog.yamanoku.net](../../product.md).

### Scope

- Which host serves a path
- Where a successful save sends the browser
- The edit link and the reply field on a public page
- The clip package and the CLI base URL

### Out of scope

- Changing `acct:yamanoku@weblog.yamanoku.net`, object URLs, or the canonical URL. Those stay on the public host. [Relocation](../relocation/requirements.md) still forbids abandoning that name.
- Browser login after Access is removed. That stays open in [Owner writing](../owner-writing/requirements.md). Version 1 of the browser login stays Access.
- The export file format. That stays open in [Relocation](../relocation/requirements.md).
- A second Worker, a service binding, a paid zone, or the apex `yamanoku.app`.

## User stories

### Keep the public face

As a reader or a remote instance, I want the public host to stay `weblog.yamanoku.net` so that stored `acct:` values and object URLs still name this host.

**Acceptance criteria:**

Scenario: When a reader opens a public page, the public host serves it

- Given: An entry is public.
- When: The reader requests its public HTML, feed, search page, or `GET /note-images/{id}` on `weblog.yamanoku.net`.
- Then: That host returns the public response. The HTML does not include a draft body. The response does not read the admin session.

Scenario: When a remote instance uses the published actor, the write host is not a second actor

- Given: A remote server has stored `acct:yamanoku@weblog.yamanoku.net` or an object URL on the public host.
- When: The owner publishes the write host.
- Then: Those stored values still name the public host. `weblog.yamanoku.app` does not publish an actor document, an inbox, or a webfinger document of its own. A safe request for a public document on the write host redirects to the same path on the public host.

### Write on the app host

As the owner, I want the browser and the CLI to write on `weblog.yamanoku.app` so that a save from that origin is accepted.

**Acceptance criteria:**

Scenario: When the owner opens a write screen on the public host, the browser moves to the write host

- Given: The request host is `weblog.yamanoku.net`.
- When: The method is GET or HEAD and the path is `/login`, `/edit`, `/edit/*`, `/new`, `/new/*`, or `/mypage`.
- Then: The response is 302. The location is the same path and query on `https://weblog.yamanoku.app`. The host stores nothing.

Scenario: When the public host receives a write, it does not accept it

- Given: The request host is `weblog.yamanoku.net`.
- When: The method is not GET or HEAD and the path is one of those write screens, or the path is `/entries`, `/entries/*`, `/tokens`, or `/tokens/*`.
- Then: The response is 404. The host stores nothing. The response is not 401 and not 403.

Scenario: When the owner saves on the write host, a published entry opens on the public host

- Given: The request host is `weblog.yamanoku.app`. The request is verified as the owner. The save is accepted and the stored visibility is public.
- When: The browser or the CLI finishes that save.
- Then: A browser save redirects with 302 to that entry's public path on `https://weblog.yamanoku.net`. A draft save stays on the write host, at `GET /e/{id}`. A refused save does not redirect.

Scenario: When the owner previews a draft, the write host shows it

- Given: The entry is a draft. The request host is `weblog.yamanoku.app`. The request is verified as the owner.
- When: The owner requests `GET /e/{id}`.
- Then: The response is 200 HTML, says the entry is a draft, and includes the draft body. An unverified request for that URL is 404 and does not include the draft body. The public host does not return the draft body.

Scenario: When the owner replies to a note, the form is on the write host

- Given: A public note exists.
- When: The owner opens `GET /e/{id}` on the write host.
- Then: The page shows the thread and a reply field. The field posts to the write host. The public host's note page shows the thread and omits the reply field. The public host does not read the admin session to decide that.

### Find the edit screen from a public page

As the owner, I want to open the write host's edit screen from a public page. The edit link appears only when the browser is verified as the owner.

**Acceptance criteria:**

Scenario: When a public article, diary, bookmark, or page is shown, the edit link appears only after owner verification

- Given: The entry is public and its kind is article, diary, bookmark, or page. A public note also exists.
- When: A reader opens its view path or canonical page on the public host.
- Then: The first HTML does not include an edit link and is the same whether or not an admin cookie is present. The page script requests `https://weblog.yamanoku.app/login/status` with credentials. Only when the response says the browser is the owner does the page show a link whose visible text is `edit` and whose target is `https://weblog.yamanoku.app/edit/{id}`. The link stays absent when the browser is not the owner, the response fails, the script does not run, or the browser cannot send the write-host cookie. A public note omits the link.

Scenario: A missing title on the public host offers create only to the verified owner

- Given: No public entry has the title `ぼくのなつやすみ`.
- When: A reader opens that title path on the public host.
- Then: The first HTML is the same whether or not an admin cookie is present, and it does not include a `作成` link. The public host does not read the admin session to produce that HTML. It stores no entry. The page script requests `https://weblog.yamanoku.app/login/status` with credentials. That request does not send the title. When the response says the browser is the owner, the page shows a link whose visible text is `作成` and whose target is `https://weblog.yamanoku.app/new?title=` plus the title percent-encoded. When the browser is not the owner, the response fails, or the script does not run, the link stays absent. It also stays absent when the browser does not send the write-host cookie on that request, even if the reader is the owner. The local dev server includes the link in the first HTML. Its target is `/new?title=` on that origin.

Scenario: When the local dev server is the host, both faces stay on that origin

- Given: The process is the local dev server. Its host is `localhost` or `127.0.0.1`.
- When: The owner opens `/edit`, `/new`, or a public page.
- Then: The server does not redirect to the production hosts. Relative save locations stay on that origin. GET `/edit` and GET `/new` still return the screens without Access, and POST without a verified owner still stores nothing, as [Owner writing](../owner-writing/requirements.md) already states.

## KPIs

### No numeric target

The parent product sets no percentage target. This feature is accepted or rejected by the scenarios above.

- **Current value:** None, because the write host is new
- **Target value:** None
- **Measurement method:** None
- **Measurement period:** None

## Functional requirements

### One Worker, two names

**Overview:** The same Worker answers both names. The public package owns the public face. The write package owns the write face. Deploy stays one Worker.

**Input:** The request host, method, and path.

**Output:** The response from the face that owns that path, a 302 to the other face, or 404.

**Processing:**

`weblog.yamanoku.net` keeps public HTML, title URLs, public `GET /e/{id}`, feeds, search, and `GET /note-images/{id}`. ActivityPub, when this Worker serves it, is served on this host only.

`weblog.yamanoku.app` serves `/login`, `/edit`, `/new`, `/mypage`, draft preview, `GET /edit/images/{id}`, browser POST, and the write APIs the CLI and the clip flow use. `/entries` and `/tokens` are not behind Access. Access covers `/login` on this host only. The cookie path attribute stays off, so the session cookie is sent to `/edit` and `/new` on this host and is not sent to the public host.

A successful public save redirects to the public host. A draft stays on the write host. Image Markdown in a body stays a relative `/note-images/{id}` path. The public host that renders the HTML serves that image.

The local dev server is one origin. Production preview URLs and `workers.dev` follow the public-host rule.

**Exceptions:** A write on the public host is 404 and stores nothing. A public document requested on the write host with GET or HEAD redirects to the public host, except draft preview and the note reply page. Other methods on that public document are 404.

### Packages

**Overview:** Public and write code live in one repository as two packages. The extension package is neither face.

**Input:** None. This is the source layout.

**Output:** `packages/website` for `weblog.yamanoku.net` and `packages/app` for `weblog.yamanoku.app`. `packages/clip` only changes its target origin to the write host.

**Processing:** Vite Plus workspaces hold the packages. The Worker still discovers pages and routes from `src/`. Those paths are symlinks into the package that owns the face. The canonical page and the shared layout stay in the Worker because both hosts use them. Deploy does not add a second Worker.

**Exceptions:** None.

## Data requirements

### Required data

- **Public host:** `weblog.yamanoku.net`. Canonical URLs and the actor name use it.
- **Write host:** `weblog.yamanoku.app`. Browser writes and CLI writes use it.
- **Session cookie:** Host-scoped to the write host. The app does not set a `Domain` attribute that would send it to the public host.

### Relationships

One Worker has two custom domains. One entry still has one canonical URL on the public host.

### Personal information

The write host shows draft bodies only to the verified owner. The public host does not. The admin cookie is not sent to the public host, and public HTML does not vary on it.

## External service dependencies

- **Cloudflare custom domain**
  - **Related user stories:** Keep the public face, Write on the app host
  - **Reason for dependency:** Both names must resolve to this Worker.
  - **Contractual and usage decisions:** The zone stays on the Free plan. The apex `yamanoku.app` is not attached. A paid zone is not contracted.
- **Cloudflare Access**
  - **Related user stories:** Write on the app host
  - **Reason for dependency:** Version 1 browser login stays Access.
  - **Contractual and usage decisions:** The application covers `/login` on `weblog.yamanoku.app` only. The cookie path attribute stays off. Paid Access add-ons stay off.

## Security considerations

The public host is not a write mouth. A cross-site POST is still refused when its `Origin` is not the request host, as owner writing already states. The write host does not publish a second actor. Public HTML does not read `Cf-Access-Jwt-Assertion` or `CF_Authorization`. A missing-title page requests GET `/login/status` on the write host from the browser. That response allows a credentialed read from `Origin` `https://weblog.yamanoku.net` only. Any other `Origin` is not allowed. The body is `{ owner: true }` or `{ owner: false }`, and it includes no identity.

## Open questions

Browser login after Access is removed stays open in owner writing. The export file format stays open in relocation. Neither is decided here.
