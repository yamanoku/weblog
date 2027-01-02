# Write console

[日本語](requirements.ja.md)

## About this document

The owner writes on `weblog.yamanoku.app`. Those screens use a console face: a side navigation that stays visible on a wide viewport, and a work surface, in the visual language of a shadcn-style admin desk, without the Digital Agency component snippets. At a width of 48rem or less, that navigation slides in when the owner activates `操作`. The parent product is [weblog.yamanoku.net](../../product.md). Which host answers a path stays in [Write host](../write-host/requirements.md). Creating, updating, and deleting stay in [Owner writing](../owner-writing/requirements.md).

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
- Then: The first HTML has `class` `console` on the shell, and does not have `class` `reading`. It has no footer. It has a `nav` whose accessible name is `操作`. The same-level links are `マイページ`, `新規作成`, and `編集`. `Diaries`, `Entries`, and `Bookmarks` sit under `編集` and are in the first HTML. There is no second `マイページ` outside that nav. The link for the current screen has `aria-current="page"`. The nav is not inside a closed disclosure. A button named `操作` points at that nav, and the side column has a button named `閉じる`. Below that nav, at the bottom of the side column, a link reads `weblog.yamanoku.net` and points at `https://weblog.yamanoku.net`. It is not at the same level as `マイページ`, `新規作成`, and `編集`. Wider than 48rem, the `操作` button is not shown and the nav is visible without activating it. The breadcrumb starts at `マイページ` and does not include `トップ`. No `class` contains `dads-`. The response does not request a stylesheet from `design.digital.go.jp`. A list's `移動` link shows its text and fill, and has no underline.

Scenario: At 48rem or below, the nav is a drawer

- Given: The viewport width is 48rem or less. The page is interactive.
- When: The owner activates `操作`.
- Then: The same nav slides in from the inline start, over the work surface. While it is open, the work surface cannot be operated. The links stay `マイページ`, `新規作成`, `編集`, and the three lists under `編集`. The same link to `weblog.yamanoku.net` is visible at the bottom of the panel.

Scenario: The drawer closes

- Given: The viewport width is 48rem or less, and the nav drawer is open.
- When: The owner activates the dimmed outside, presses Escape, activates `閉じる`, swipes the panel off screen, or activates a link in the nav.
- Then: The panel slides out. The work surface can be operated again. When the close was not a link, focus returns to the `操作` button.

Scenario: Wider than 48rem, the nav is a side column again

- Given: The nav drawer is open.
- When: The viewport becomes wider than 48rem.
- Then: The nav is a column beside the work surface. It is not a dialog. The `操作` button is not shown.

Scenario: A narrow viewport without script still shows the destinations

- Given: The viewport width is 48rem or less. Script does not run.
- When: The owner opens a write screen.
- Then: The same nav links are visible. Seeing them does not require another control. The page may place them in a row instead of a column.

Scenario: A long title leaves move, edit, and delete visible

- Given: The screen is a write-screen list. A row's `ページタイトル・内容` is longer than the width left beside `移動`, `編集`, and `削除`.
- When: The owner looks at that list.
- Then: The row stays horizontal and is not restacked into a card. The title is one line, and the part that does not fit ends in an ellipsis. `移動`, `編集`, and `削除` are visible in the table region without scrolling that region. The page does not extend sideways because of that table. The cell text is still the list label, not only the painted slice.

Scenario: Action columns wider than the work surface scroll inside the table region

- Given: The screen is a write-screen list. The work surface is narrower than `移動`, `編集`, and `削除` together.
- When: The owner looks at that list.
- Then: Rows are not restacked into cards. Columns stay in a row. The table region scrolls on the inline axis. The page itself does not extend sideways because of that table.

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

**Summary:** A write screen is a side navigation plus a work surface. The navigation is in the first HTML. Wider than 48rem, it is available without an extra open step. At 48rem or below, once the page is interactive, it slides in when the owner activates `操作`.

**Input:** The path of a write screen.

**Output:** The shell, the nav, and the page that path already returns.

#### Conditions

The same level of the nav is `マイページ`, `新規作成` to `/new`, and `編集` to `/edit`. `マイページ` goes to `/mypage` when the browser is the owner, and to `/login` otherwise. `Diaries` goes to `/edit/diaries`, `Entries` to `/edit/entries`, and `Bookmarks` to `/edit/bookmarks`. Those three are in the first HTML under `編集`. Wider than 48rem, they are visible without a click. At 48rem or below, once the page is interactive, they stay off the work surface until the owner activates `操作`. While that drawer is open, the work surface cannot be operated. It closes from the outside, Escape, `閉じる`, a swipe that moves the panel off screen, or a link in the nav. A close that is not a link returns focus to `操作`. If the viewport becomes wider than 48rem, an open drawer returns to the column and is not a dialog. At the bottom of the side column, a link reads `weblog.yamanoku.net` and points at `https://weblog.yamanoku.net`. It sits outside the `操作` nav and is not at the same level. Wider than 48rem, it is visible at that bottom. An open drawer shows it at the bottom of the panel. On a narrow viewport where script does not run, the operation links are visible in a row, with this link below them. A list row is not restacked into a card. Its columns stay horizontal. A `ページタイトル・内容` value longer than the title column is one line and ends in an ellipsis, so `移動`, `編集`, and `削除` stay visible in the table region without scrolling it. The cell text remains the list label. The table region scrolls on the inline axis only when those action columns alone do not fit. The page itself does not extend sideways because of that table. There is no second account link below the nav. `aria-current="page"` is on the link for the current screen. Exact `/edit`, and `/edit/{id}` that is not one of the three lists, mark `編集` current. A list marks only its own child current. The work surface has no fixed maximum inline size. Its padding stays inside the column, and the default page does not extend past the right edge. The console has no footer. The first breadcrumb is `マイページ` to `/mypage`, and `トップ` is absent. The public host's breadcrumb does not change. A skip link to `#content` is present. HTML on the write host does not include the search form. A list's `移動` link stays filled and readable when its target is an external URL, and it has no underline. The `移動`, `編集`, and `削除` columns are only as wide as their buttons. The `ページタイトル・内容` column takes the width that remains. The body of `GET /new` has no button to `編集`. The body of `GET /edit` has no button to `新規`. The side nav is the way between create and edit.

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
