# Write console

[日本語](requirements.ja.md)

## About this document

The owner writes on `weblog.yamanoku.app`. Those screens use a console face: a persistent side navigation and a work surface, in the visual language of a shadcn-style admin desk, without the Digital Agency component snippets. The parent product is [weblog.yamanoku.net](../../product.md). Which host answers a path stays in [Write host](../write-host/requirements.md). Creating, updating, and deleting stay in [Owner writing](../owner-writing/requirements.md).

### Scope

- The visible shell of write screens: `/login`, `/mypage`, `/new`, `/edit`, and their child paths
- The same shell on the local dev server for those paths
- Removing Digital Agency class names and component styles from that shell

### Out of scope

- The public host's reading face, including its colors, mincho type, and calendar
- A new route, a new save, or a change to the words [Owner writing](../owner-writing/requirements.md) already requires on `GET /edit` (`Diaries`, `Entries`, `Bookmarks`)
- Draft preview at `GET /e/{id}`. That page uses the reading face, so the owner sees the public page. It is not the console, and it is not the Digital Agency face
- shadcn-svelte, Tailwind, React, or a font loaded from the network
- A control that switches color scheme by hand

## User stories

### Open a write screen on the console

As the owner, I want a write screen to open as a desk with the destinations always visible, so I can move among create and the three lists without hunting through the page.

**Acceptance criteria:**

Scenario: A write screen shows the console, not the Digital Agency snippets

- Given: The request is for `/login`, `/mypage`, `/new`, `/edit`, or a child of those paths. The host is `weblog.yamanoku.app`, or the local dev server.
- When: The owner opens that screen.
- Then: The first HTML has `class` `console` on the shell, and does not have `class` `reading`. It has no footer. It has a `nav` whose accessible name is `操作`. The same-level links are `マイページ`, `新規作成`, and `編集`. `Diaries`, `Entries`, and `Bookmarks` sit under `編集` and are visible in the first HTML. There is no second `マイページ` outside that nav. The link for the current screen has `aria-current="page"`. The nav is not inside a closed disclosure, and the page has no button whose job is to reveal that nav. The breadcrumb starts at `マイページ` and does not include `トップ`. No `class` contains `dads-`. The response does not request a stylesheet from `design.digital.go.jp`. A list's `移動` link shows its text and fill, and has no underline.

Scenario: A narrow viewport still shows the destinations

- Given: The viewport is narrower than the side column.
- When: The owner opens a write screen.
- Then: The same nav links are in the first HTML. Seeing them does not require another control. The page may place them in a row instead of a column.

### Leave the public face alone

As a reader, I want the public site to stay the reading face, so this change does not restyle the published hypertext.

**Acceptance criteria:**

Scenario: The public host does not wear the console

- Given: The host is `weblog.yamanoku.net`.
- When: A reader opens a public page.
- Then: The shell has `class` `reading` and does not have `class` `console`. The page does not include the `操作` nav.

Scenario: A draft preview uses the reading face

- Given: The entry is a draft. The host is `weblog.yamanoku.app`. The request is verified as the owner.
- When: The owner opens `GET /e/{id}`.
- Then: The shell has `class` `reading` and does not have `class` `console`. The page shows the draft body. It does not use a `dads-` class.

## KPI

### No numeric target

The parent product sets no rate target. This feature is accepted or rejected by the scenarios above.

- **Current:** None. The console is new
- **Target:** None
- **Measurement:** None
- **Period:** None

## Functional requirements

### Console shell

**Summary:** A write screen is a side navigation plus a work surface. The navigation is in the first HTML and stays available without an extra open step.

**Input:** The path of a write screen.

**Output:** The shell, the nav, and the page that path already returns.

#### Conditions

The same level of the nav is `マイページ`, `新規作成` to `/new`, and `編集` to `/edit`. `マイページ` goes to `/mypage` when the browser is the owner, and to `/login` otherwise. `Diaries` goes to `/edit/diaries`, `Entries` to `/edit/entries`, and `Bookmarks` to `/edit/bookmarks`. Those three stay visible under `編集`. There is no second account link below the nav. `aria-current="page"` is on the link for the current screen. Exact `/edit`, and `/edit/{id}` that is not one of the three lists, mark `編集` current. A list marks only its own child current. The work surface has no fixed maximum inline size. Its padding stays inside the column, and the default page does not extend past the right edge. The console has no footer. The first breadcrumb is `マイページ` to `/mypage`, and `トップ` is absent. The public host's breadcrumb does not change. A skip link to `#content` is present. The search field stays a `GET /search` form with one field named `q`, as [Title search](../search/requirements.md) requires. On a write screen it sits in the console header, not in a Digital Agency search box. A list's `移動` link stays filled and readable when its target is an external URL, and it has no underline. The body of `GET /new` has no button to `編集`. The body of `GET /edit` has no button to `新規`. The side nav is the way between create and edit.

The face follows the system light or dark scheme. There is no separate toggle. Focus is visible on controls. The current nav item is not indicated by color alone. Text uses `Gen Interface JP`, already bundled. If that font does not load, the browser uses `sans-serif`.

#### Exceptions

A public page and a draft preview do not get this shell. A write screen that owner writing already rejects as unverified still does not become a public page; this feature does not change that gate.

## Data requirements

### Required data

- **None.** The shell reads the path and the owner flag the layout already has. It stores nothing.

### Relationships

None.

### Personal information

The shell shows no new personal information. The owner flag is the boolean the login status route already returns.

## External service dependencies

None. The face is CSS in this repository. It does not call the Digital Agency design-system site, and it does not add an npm component library.

## Security considerations

The shell does not decide who may write. An unverified write screen stays rejected as [Owner writing](../owner-writing/requirements.md) and [Write host](../write-host/requirements.md) already state. The nav does not reveal a draft title.

## Open questions

None.
