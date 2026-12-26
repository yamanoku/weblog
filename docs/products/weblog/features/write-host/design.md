# Write host design

[日本語](design.ja.md)

## About this document

This design decides how one Worker serves [Write host](requirements.md) for [weblog.yamanoku.net](../../product.md). It does not change the canonical URL or the actor name.

### Audience

People and agents implementing or changing the host split.

### Prerequisites

[Write host](requirements.md). One Void application already serves this product. Vite Plus already runs dev, build, and test from the repository root.

### Outside this document

- Entry validation and the stored fields. Those stay in owner writing.
- Public HTML other than the host, the edit link, and the reply field.
- Browser login after Access is removed.

## Implementation approach

The deliverable is still one Void application and one Cloudflare Worker. A second Worker and a service binding are not added. `void.config.ts` attaches a second custom domain, `weblog.yamanoku.app`, beside `weblog.yamanoku.net`. Both are `custom_domain: true`. The zone stays on the Free plan. The apex `yamanoku.app` is not a route.

The Worker reads the request host from `x-forwarded-host`, then `Host`. `weblog.yamanoku.app` is the write role. `localhost`, `127.0.0.1`, and `::1` are the local role. Every other name, including `weblog.yamanoku.net` and `workers.dev`, is the public role.

A middleware decides before the owner check. On the public role, GET and HEAD of `/login`, `/edit`, `/new`, `/mypage`, and their subpaths redirect with 302 to the same path and query on `https://weblog.yamanoku.app`. Other methods on those paths, and every method of `/entries` and `/tokens`, return 404 and do not call the store. On the write role, those paths continue. GET and HEAD of a public document redirect to `https://weblog.yamanoku.net`, except `GET /e/{id}`, static assets, and `/cdn-cgi/`. `GET /e/{id}` on the write role requires the same owner check as `/edit`. A missing or invalid JWT is 404. A public note stays so the owner can reply. A public article, diary, bookmark, or page redirects to its public absolute URL. A draft is rendered only for that verified owner.

`crossSiteWrite` still compares `Origin` with the request host. A browser POST on the write host is same-origin. A POST on the public host never reaches that check, because the host gate already returned 404.

A successful public save builds the existing relative path, then prefixes `https://weblog.yamanoku.net` when the role is write. A draft save keeps the relative `GET /e/{id}`. The local role keeps the relative path.

Public page loaders do not call the Access verifier, and the first HTML omits both edit and create links. An editable entry page or a missing-title page on the public host, after mount, requests `https://weblog.yamanoku.app/login/status` with `credentials: "include"` and `referrerPolicy: "no-referrer"`. Only when `owner` is true, an entry page adds a link whose visible text is `edit` and whose href is `https://weblog.yamanoku.app/edit/{id}`, while a missing-title page adds `作成` with an href of `https://weblog.yamanoku.app/new?title=` plus the path title percent-encoded. The shared layout, on the public role, links to that login URL and does not fetch `/login/status`. On the write role and the local role, it still fetches that status with same-origin credentials.

The CLI default `WEBLOG_URL` is `https://weblog.yamanoku.app`. The clip package opens `https://weblog.yamanoku.app/new`. Image Markdown stays the relative `/note-images/{id}` path.

Vite Plus workspaces are `packages/*`. `packages/website` holds the public pages and routes. `packages/app` holds the write pages and routes. `packages/clip` is neither. The Void `sourceDir` stays `src`, because Void discovers one tree and a second source directory would be a second app. The face files are symlinked from `src/pages` and `src/routes` into those packages. `resolve.preserveSymlinks` and TypeScript `preserveSymlinks` keep imports relative to `src/`. The canonical page and the layout stay in `src/` because both roles use them. `defaultPackage` is `.` so `vp dev`, `vp build`, and `vp test` at the repository root still run this Worker.

Access is an application on `weblog.yamanoku.app` with path `/login`. The cookie path attribute stays off. This repository does not set a cookie `Domain`. Moving the existing Access application from the public host to the write host is a Cloudflare Access change made with the deploy, not a second Worker.

## Architecture and sequence diagrams

No diagram. One request enters the existing middleware, which either redirects, rejects, or continues into the face that owns the path. A picture would restate that gate.

## Data model and ER diagrams

None. This design adds no table and no column. Canonical URLs stay on the public host.

## APIs and interfaces

The new interface is the host gate in the Worker middleware. It adds no path. Write APIs stay `/entries` and `/tokens`, and they answer only on the write host and on the local dev server. The clip navigation target is `https://weblog.yamanoku.app/new`. GET `/login/status` sets `Access-Control-Allow-Origin` to `https://weblog.yamanoku.net` and `Access-Control-Allow-Credentials` to `true` only when `Origin` is exactly that value. `Vary` is `Cookie, Origin`. Any other `Origin`, including `https://weblog.yamanoku.net.evil.example`, gets neither CORS header. `Cache-Control` stays `private, no-store`.

## External service integration

Cloudflare attaches `weblog.yamanoku.app` as a custom domain of this Worker. Access covers `/login` on that name. No other Cloudflare product is added. The zone is not moved to a paid plan.

## Data handling

This design adds no stored record. The public response does not vary on the admin cookie. Draft HTML on the write host stays `Cache-Control: private, no-store`.

## Authentication and authorization notes

Version 1 browser login stays Access, on the write host only. `/entries` and `/tokens` stay Bearer checks and are not Access paths. The public host does not read the Access JWT. The default SameSite of the write host's `CF_Authorization` cookie is None. The source is [Authorization cookie](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/). When a browser refuses third-party cookies, that cookie is not sent on the status request from a public page. The create and edit links stay absent even for the owner. This design does not send the cookie to the public host.

## Security considerations

The public origin is not a write mouth. The write host does not serve an actor document. A redirect of a public path from the write host points at the one public host. It does not mint a second `acct:`.

## Deployment notes

Publish stays `void deploy --platform cloudflare` from the repository root. The command reads `src/`, including the symlinks. The workflow does not add a second deploy. After the first deploy that attaches `weblog.yamanoku.app`, the Access application hostname must be that name and the path must stay `/login`. Until that Access application is on the write host, browser login on `/login` does not issue a cookie for the write screens.

## Alternatives considered

### A second Worker

A second Worker would isolate the faces. The requirements forbid it, and a service binding would call that second Worker. One script branches on the host instead.

### Two Void apps deployed separately

Void discovers pages from one `sourceDir`. Deploying each package as its own Void app would publish two Workers. The packages own the source, and the one Void app discovers them through symlinks.

### Leaving writes on the public host

Moving only the HTML and posting back to `weblog.yamanoku.net` would make `crossSiteWrite` reject the owner's save. The write APIs move with the screens.

### Sending the admin cookie to the public host

That host could verify the owner on the server, but the admin cookie boundary would widen. Not adopted. The first HTML stays public, and the browser adds the edit link only after the write host confirms the owner through its status endpoint.

## Open questions

None that block this split. Browser login after Access, and the export file format, stay open in the requirements that already own them.
