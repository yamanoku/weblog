# Frontend packages

[日本語](frontend.ja.md)

## About this document

This design records the screen packages for [weblog.yamanoku.net](../../products/weblog/product.md). The product already chooses Svelte. Public HTML and the edit screen stay in [owner writing](../../products/weblog/features/owner-writing/requirements.md) and [public reading](../../products/weblog/features/public-reading/requirements.md).

### Audience

People and agents adding the screen packages.

### Prerequisites

The product principle that the UI framework is Svelte. One Worker serves this host. SvelteKit does not own that Worker.

### Outside this document

- Path assignment, feed documents, and the edit form fields. Those stay in the requirements linked above.
- The ORM, the store, and federation signing.
- Wording, fields, and path behavior. Those stay in the requirements linked above.

## Implementation approach

The screen is Svelte. Page files import Svelte through `@void/svelte`. The Vite plugin is `voidSvelte()` from `@void/svelte/plugin`. That path is an export of the `@void/svelte` package. It is not a second package name. The Worker application package is `void`. The app does not export `ssr = false`. [Pages Routing](https://void.cloud/guide/pages-routing/overview) says that export returns a client-mounted shell instead of server-rendered component HTML.

Versions are unpinned. The objects below omit version fields.

This app's packages are:

```json
{
  "dependencies": {
    "svelte": null,
    "@void/svelte": null,
    "void": null,
    "@microsoft/focusgroup-polyfill": null
  }
}
```

The edit screen imports `@microsoft/focusgroup-polyfill` in the browser only when `focusgroup` is missing. That polyfill is the keyboard behavior for the article and bookmark create tabs. The domain does not import it.

The domain does not import `void`, Svelte, or `@void/svelte`. Page files do not import `void/db`. The write host's visible controls follow the Digital Agency Design System HTML snippets (MIT, [design-system-example-components-html](https://github.com/digital-go-jp/design-system-example-components-html)). The layout imports those stylesheets from `src/styles/dads/`, then `src/styles/site.css` for the page column, then `src/styles/public.css` for the public reading face. The layout imports the 400 and 700 weight CSS from the `gen-interface-jp` npm package; Vite bundles its relative WOFF2 subsets with the application. On the write host, the sans-serif font variable uses `Gen Interface JP`, so that host's page content and controls inherit it. Monospace text remains on the existing monospace stack. If the bundled font cannot load, the browser uses `sans-serif`. The snippets are not an npm dependency.

The public host, and a local page that is not a write screen, wraps the layout in `.reading`. `publicReadingChrome` in `src/domain/hosts.ts` is that decision. The write host, including draft preview at `GET /e/{id}`, does not get the class, so its used values stay the Digital Agency rules. Public HTML does not use `dads-` class names. Shared parts keep those names only when the write host renders them. `public.css` paints the reading-face names. The reading face is a navy index, keyed to the identity color `#36465D`. Paper is `#F2F5FB`, ink `#1E252F`, navy `#36465D`, quiet `#434E5D`, and persimmon `#7A3418` only for an anniversary name. Dark scheme uses the same roles with `light-dark()`: paper `#12171E`, ink `#E8EDF4`, navy `#B5CDF1`, quiet `#C8D0DD`. The mark uses that navy. The wordmark stays ink. The type is one mincho stack (`Yu Mincho`, then Hiragino Mincho, Noto Serif CJK JP, Source Han Serif JP, `serif`). It is not loaded from a network. The month calendar is the memorable element: days with pages are tinted stones, the current day is a solid navy square, and empty days are quiet numerals. There is no card kit and no yellow external-link wash. The navy is this site's identity color, not the Digital Agency blue. A skip link goes to `#content`. `color-scheme` is `light dark` only on that face. Focus uses a 3px `outline`, with `Highlight` in forced colors.

## Architecture and sequence diagrams

No diagram. The decision is the package list and the source of the visible styles. A picture would restate those names.

## Data model and ER diagrams

None. This design adds no table and no column.

## APIs and interfaces

The screen interface is the Svelte page. Its first response is HTML. Later navigation on this host runs in the browser. `ssr = false` stays unset.

## External service integration

None. These packages do not add a paid runtime.

## Data handling

None. Page files do not read D1.

## Authentication and authorization notes

None. Login stays with owner writing.

## Security considerations

Page files may import `@void/svelte`. The domain stays free of that import.

## Deployment notes

None. Publishing stays `void deploy --platform cloudflare` for the `void` package. The public hostname stays `weblog.yamanoku.net`. The write face is the package `@weblog/app`, and the public face is `@weblog/website`. Both are served by the one Worker.

## Alternatives considered

These packages were considered. They are not dependencies of this app. Versions are unpinned. The object omits version fields.

```json
{
  "considered": {
    "@void/react": null,
    "@void/vue": null,
    "@void/solid": null,
    "@sveltejs/adapter-cloudflare": null
  }
}
```

### React, Vue, or Solid

[Pages Routing](https://void.cloud/guide/pages-routing/overview) shows `@void/react`, `@void/vue`, and `@void/solid`. The owner chose Svelte. This app does not install those three packages. React, Vue, and Solid are not the screen.

### SvelteKit as the Worker

[adapter-cloudflare](https://svelte.dev/docs/kit/adapter-cloudflare) builds a Worker whose `main` is `.svelte-kit/cloudflare/_worker.js`. That package would make SvelteKit the Worker entry. The entry stays the `void` package. SvelteKit is not the screen. This app does not install `@sveltejs/adapter-cloudflare`.

## Open questions

None that block these packages.
