# Write console design

[日本語](design.ja.md)

## About this document

This design implements [Write console](requirements.md) for [weblog.yamanoku.net](../../product.md). It decides the shell, the tokens, and why the Digital Agency stylesheets leave the write screens. It does not restate the acceptance criteria.

### Audience

A person or agent changing the write-screen face.

### Prior knowledge

[Write console](requirements.md), the host split in [Write host](../write-host/requirements.md), and the header form in [Title search](../search/requirements.md).

### Out of this document

Routes, saves, and the words on `GET /edit` stay in owner writing. The public reading face stays where it is.

## Approach

A write screen wraps the layout in `.console`. A public page, a local page that is not a write screen, and draft preview at `GET /e/{id}` wrap it in `.reading`. `publicReadingChrome` is that decision. On the write host it is true only for the draft preview path. The first paint uses the shared `reading` flag from that function, so the preview does not flash the console before the browser URL is copied.

The layout does not import `src/styles/dads/`. Those files are the Digital Agency snippets and are removed. `src/styles/tokens.css` keeps only the custom properties `site.css` already reads, at the same values, so the public article column does not shift when the snippet files go. `src/styles/console.css` paints `.console`. `src/styles/public.css` still paints `.reading`. The layout still imports the 400 and 700 weights of `gen-interface-jp`. `--font-family-sans` is `"Gen Interface JP", sans-serif`.

The shell is a grid. The side column holds the mark, the `操作` nav, and a link to the public host below that nav. The same level is `マイページ`, `新規作成`, and `編集`. The three lists are a list under `編集`, with no extra open step. The work column holds `main#content`. It does not hold a search form. There is no footer. The work surface has no fixed maximum inline size. The shared column sets `header` and `main` to `content-box`, so the console sets them back to `border-box`. Padding then stays inside the column instead of pushing the right edge past the viewport. At a width of 48rem or less, once the page is interactive, the side column is a drawer that slides over the work surface from the inline start. The first HTML has no `popover` attribute, so the wide column and the no-script narrow row stay in flow. Script adds `popover="manual"` and `role="dialog"` to that same `aside` only while `(max-width: 48rem)` matches, and removes them when the viewport is wider, so it is not exposed as a dialog there. `.console-side` is `display: flex`, which beats the user agent's hidden popover. After the narrow drawer is armed, a side that is not `:popover-open` is `display: none`, so it does not cover the page before it is opened. The open button is named `操作` and has `aria-expanded` and `aria-controls`. The close button is named `閉じる`. The swipe is a horizontal scroller with two snap stops, open and closed. Backdrop opacity follows that scroll position. A browser without `animation-timeline` writes the same ratio on each scroll. A browser without `scroll-initial-target` jumps to the closed stop, then slides open. It closes from an outside tap, Escape, `閉じる`, or a swipe off screen. A link in the nav, and a move that keeps the document (`pushState`, `replaceState`, `popstate`), calls `hidePopover` without waiting for the scroll observer, so the panel does not stay over the next page. A close that is not a link returns focus to `操作`. While open, the work surface, the skip link, and the `操作` button are `inert`. If the viewport becomes wider than 48rem, an open drawer returns to the column immediately. Without script, the narrow screen still places the side column in a row above the work column, and does not show the reveal button.

Surfaces follow a shadcn admin desk: zinc paper, a 1px line, 0.5rem radius on controls, dense stacked fields. The one accent is the identity navy `#36465D`, the same navy the reading face already uses, not Digital Agency blue and not a new brand color. Dark scheme uses `#B5CDF1` for that accent. `color-scheme: light dark` is set on `html:has(.console)`, with a `color-scheme` meta on that face, so scrollbars and native controls follow the system. Colors use `light-dark()` and a `prefers-color-scheme` fallback. There is no hand toggle.

The current nav item uses `aria-current="page"` as the style hook, plus weight and an inline-start bar, not color alone. Focus uses `:focus-visible` with a 2px outline. Forced colors use `Highlight`. Controls keep native `select`, checkbox, and radio behavior. Inputs set `font: inherit` and `font-size: max(1rem, 1em)` so iOS does not zoom. Borders on fields are at least `#71717A` on the light paper, which clears 3:1 for the non-text boundary.

Shared parts no longer branch on a `dads-` class. A breadcrumb, a list, a search form, and a heading use one set of names. `.reading` and `.console` paint those names. Write-screen fields use `field` and `console-button`. `data-variant="primary"` is the filled action. `data-variant="outline"` is the quiet action.

## Architecture and sequence diagrams

No diagram. The decision is which class wraps the layout, and which stylesheet paints it.

## Data model and ER diagrams

None. This design adds no table and no column.

## API and interfaces

The interface is the HTML shell. `publicReadingChrome(role, path)` returns true for every public path, for a local path that is not a write screen, and for a write-host draft preview. It returns false for a write screen. The nav is a `nav` with `aria-label="操作"`. Each destination is an anchor. The `マイページ` target follows the owner flag the layout already fetches from `/login/status` after mount. Its text stays `マイページ`. The first HTML points it at `/login`. A write-screen breadcrumb starts at `マイページ`. The public host's breadcrumb still starts at `トップ`. A list `移動` link keeps the action fill and no underline even when the target is external, because that rule wins over the external-link paint. Action buttons use `max-content`. Their columns shrink to that content with `nowrap`, and the leftover width stays in the title column. The list table stays horizontal. It does not set `container-type`, and it does not restack a row into a card. The table is the width of its region, not the width of the title text. The title cell is one line (`white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis`) with `max-inline-size: 0`, so automatic table layout gives that column only the width left after the action columns and paints an ellipsis instead of widening the table. `table-layout: fixed` is not used, because a fixed percentage on the action columns overlaps the buttons. The region keeps `overflow: auto` for the case where the action columns alone are wider than the region. In the table, `移動` and `編集` do not keep a fixed block size; they size like the delete button.

The write host does not render the search form. The public host's form and hover rules stay unchanged. The public-host link sits just after the `操作` nav, inside the sheet, so an open drawer keeps it. Its text is `weblog.yamanoku.net`. Its target is `publicOrigin`, `https://weblog.yamanoku.net`. It does not open a new tab. `margin-block-start: auto` pins it to the bottom when the column or the sheet is taller than its content.

## External services

None. No request to the design-system site. No new npm package.

## Data handling

Nothing stored.

## Authentication and authorization

None added. The shell does not read the Access assertion. It uses the owner boolean the layout already has.

## Security considerations

The nav labels are fixed strings. They do not include a draft title.

## Deployment

None. Publish stays `void deploy --platform cloudflare`. Removing `src/styles/dads/` does not change that command.

## Alternatives considered

### shadcn-svelte and Tailwind

That library would match the name shadcn and would add Tailwind, a component runtime, and a second styling pipeline beside the Svelte pages this app already has. The owner asked for the look, not the library. The selected design paints the desk in `console.css`.

### Keep the narrow nav as a row

The earlier selection reflowed the same list into a row below 48rem and did not add a reveal button. The owner later chose a drawer that slides in on click at 48rem or below. The selected design uses that drawer only at that width, and keeps the row when script does not run. It does not put a popover in the first HTML, because that would hide the wide sidebar before script runs.

### Keep the Digital Agency class names and restyle them

The class names would still be the snippet contract, and the copied stylesheets would remain the source a later edit reaches for. The selected design deletes those stylesheets and the `dads-` names.

## Open questions

None.
