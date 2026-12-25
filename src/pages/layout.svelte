<script lang="ts">
  import { onMount, setContext } from "svelte";
  import { Link, useNavigation, useShared } from "@void/svelte";
  import { publicOrigin, publicReadingChrome, writeOrigin } from "../domain/hosts.ts";
  import { renderXPosts } from "../ui/x-embeds.ts";
  import "../styles/dads/global.css";
  import "../styles/dads/heading.css";
  import "../styles/dads/link.css";
  import "../styles/dads/button.css";
  import "../styles/dads/list.css";
  import "../styles/dads/divider.css";
  import "../styles/dads/horizontal-menu.css";
  import "../styles/dads/input-text.css";
  import "../styles/dads/textarea.css";
  import "../styles/dads/form-control-label.css";
  import "../styles/dads/select.css";
  import "../styles/dads/breadcrumb.css";
  import "../styles/dads/disclosure.css";
  import "../styles/dads/utility-link.css";
  import "../styles/dads/table.css";
  import "../styles/dads/search-box.css";
  import "../styles/site.css";
  import "../styles/public.css";
  import "gen-interface-jp/400.css";
  import "gen-interface-jp/700.css";
  import TitleSearch from "../ui/title-search.svelte";

  let { children } = $props();

  const year = new Date().getFullYear();
  const navigation = useNavigation();
  const shared = useShared();
  const face = $derived(shared.face ?? "local");
  let pathname = $state("");
  // Empty path is the first paint, before the browser URL is copied. Use the host decision.
  const reading = $derived(
    pathname === ""
      ? face === "public" || (face !== "write" && shared.reading === true)
      : publicReadingChrome(face, pathname),
  );
  setContext("weblog-reading", {
    get current() {
      return reading;
    },
  });
  let ownerVerified = $state(false);
  const loginHref = $derived(
    face === "public" ? `${writeOrigin}/login` : ownerVerified ? "/mypage" : "/login",
  );

  // Idle means the new page is already in the document. pushState runs after that paint.
  $effect(() => {
    if (navigation.state !== "idle") return;
    renderXPosts();
  });

  onMount(() => {
    const sync = () => {
      pathname = window.location.pathname;
    };
    // In-app moves call pushState after the click returns. The click itself is too early.
    const pushState = history.pushState.bind(history);
    const replaceState = history.replaceState.bind(history);
    history.pushState = (data, unused, url) => {
      pushState(data, unused, url);
      sync();
    };
    history.replaceState = (data, unused, url) => {
      replaceState(data, unused, url);
      sync();
    };
    sync();
    if (face !== "public") {
      fetch("/login/status", {
        credentials: "same-origin",
        headers: { accept: "application/json" },
      })
        .then((response) => (response.ok ? response.json() : { owner: false }))
        .then((status: { owner?: boolean }) => {
          ownerVerified = status.owner === true;
        })
        .catch(() => {
          ownerVerified = false;
        });
    }
    window.addEventListener("popstate", sync);
    return () => {
      history.pushState = pushState;
      history.replaceState = replaceState;
      window.removeEventListener("popstate", sync);
    };
  });

  function here(href: string): "page" | undefined {
    if (pathname === "") return undefined;
    if (href === "/") return pathname === "/" ? "page" : undefined;
    return pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined;
  }
</script>

<svelte:head>
  <link rel="manifest" href="/manifest.webmanifest" />
  {#if reading}
    <meta name="text-scale" content="scale" />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F2F5FB" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#12171E" />
  {/if}
</svelte:head>

<!-- The page's h-card: an entry's author falls back to the first card on the page,
     which is how a mention received from here gets a name and an avatar. -->
<div class="h-card" hidden>
  <span class="p-name">Okuto Oyama</span>
  <a class="u-url" href={publicOrigin}>yamanoku</a>
  <img
    class="u-photo"
    src={`${publicOrigin}/icons/icon-192.png`}
    alt=""
    width="192"
    height="192"
  />
</div>

<div class:reading>
{#if reading}
  <a class="skip" href="#content">本文へ</a>
{/if}
<header class="site-header">
  <div class="site-bar">
    <p class="site-brand">
      <svg width="48" height="48" viewBox="0 0 246 242" role="img" aria-label="yamanoku">
        <path
          fill-rule="evenodd"
          transform="translate(-64 -67)"
          d="M64,67v54l82,82-46,46v60h56L310,155V96H230l-21,20L160,67H64ZM176,203l-45,46h25L293,113H230l-39,39-31-31H94Z"
        ></path>
      </svg>
      <span>ウェブログ</span>
    </p>
    <nav class="site-nav" aria-label="ヘッダー">
      <Link
        class={reading ? "site-login" : "dads-link site-login"}
        href={loginHref}
        aria-current={
          face === "public" ? undefined : ownerVerified ? here("/mypage") : here("/login")
        }
      >
        {#if reading}
          <span>{face !== "public" && ownerVerified ? "マイページ" : "ログイン"}</span>
        {:else}
          <span class="dads-u-visually-hidden">
            {face !== "public" && ownerVerified ? "マイページ" : "ログイン"}
          </span>
        {/if}
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          {#if face !== "public" && ownerVerified}
            <path
              fill="currentcolor"
              d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"
            />
          {:else}
            <path
              fill="currentcolor"
              d="M11 7 9.6 8.4l2.6 2.6H2v2h10.2l-2.6 2.6L11 17l5-5zm9 12h-8v2h8c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-8v2h8z"
            />
          {/if}
        </svg>
      </Link>
    </nav>
  </div>
  <div class="site-tools">
    <TitleSearch />
  </div>
</header>

<main class="site-main" id="content" tabindex={reading ? -1 : undefined}>
  {@render children()}
</main>

<footer class="site-footer">
  <p>© Copyright {year}, Okuto Oyama</p>
  <p>
    Source:
    {#if reading}
      <a href="https://github.com/yamanoku/weblog" target="_blank" rel="noopener noreferrer"
        >yamanoku/weblog</a
      >
    {:else}
      <a
        class="dads-utility-link"
        href="https://github.com/yamanoku/weblog"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span class="dads-utility-link__label">yamanoku/weblog</span>
      </a>
    {/if}
  </p>
</footer>
</div>
