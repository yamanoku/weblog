<script lang="ts">
  import { onMount, setContext } from "svelte";
  import { Link, useNavigation, useShared } from "@void/svelte";
  import { publicOrigin, publicReadingChrome, writeOrigin } from "../domain/hosts.ts";
  import { bindConsoleDrawer } from "../ui/console-drawer.ts";
  import { renderXPosts } from "../ui/x-embeds.ts";
  import AuthorCard from "../ui/author-card.svelte";
  import "../styles/tokens.css";
  import "../styles/site.css";
  import "../styles/public.css";
  import "../styles/console.css";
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
    pathname === "" ? shared.reading === true : publicReadingChrome(face, pathname),
  );
  const lists = [
    { href: "/edit/diaries", label: "Diaries" },
    { href: "/edit/entries", label: "Entries" },
    { href: "/edit/bookmarks", label: "Bookmarks" },
  ];
  setContext("weblog-reading", {
    get current() {
      return reading;
    },
  });
  let ownerVerified = $state(false);
  let shell: HTMLElement | null = $state(null);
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
    const notifyNavigate = () => {
      shell?.dispatchEvent(new Event("console-navigate"));
    };
    history.pushState = (data, unused, url) => {
      pushState(data, unused, url);
      sync();
      notifyNavigate();
    };
    history.replaceState = (data, unused, url) => {
      replaceState(data, unused, url);
      sync();
      notifyNavigate();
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
    const onPopstate = () => {
      sync();
      notifyNavigate();
    };
    window.addEventListener("popstate", onPopstate);
    return () => {
      history.pushState = pushState;
      history.replaceState = replaceState;
      window.removeEventListener("popstate", onPopstate);
    };
  });

  // The console branch is absent on the reading face. Bind after that branch is in the document.
  $effect(() => {
    if (reading || !shell) return;
    return bindConsoleDrawer(shell, window);
  });

  function here(href: string): "page" | undefined {
    if (pathname === "") return undefined;
    if (href === "/") return pathname === "/" ? "page" : undefined;
    return pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined;
  }

  function editCurrent(): "page" | undefined {
    if (pathname === "/edit") return "page";
    if (!pathname.startsWith("/edit/")) return undefined;
    if (lists.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))) {
      return undefined;
    }
    return "page";
  }
</script>

<svelte:head>
  <link rel="manifest" href="/manifest.webmanifest" />
  {#if reading}
    <meta name="text-scale" content="scale" />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F2F5FB" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#12171E" />
  {:else}
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="#fafafa" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#09090b" />
  {/if}
</svelte:head>

<!-- The page's h-card: an entry's author falls back to the first card on the page,
     which is how a mention received from here gets a name and an avatar. -->
<div class="h-card" hidden>
  <AuthorCard />
</div>

<div bind:this={shell} class:reading class:console={!reading}>
{#if reading}
  <a class="skip" href="#content">本文へ</a>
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
          class="site-login"
          href={loginHref}
          aria-current={
            face === "public" ? undefined : ownerVerified ? here("/mypage") : here("/login")
          }
        >
          <span>{face !== "public" && ownerVerified ? "マイページ" : "ログイン"}</span>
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
    {#if face !== "write"}
      <div class="site-tools">
        <TitleSearch agentTool={face !== "write"} />
      </div>
    {/if}
  </header>

  <main class="site-main" id="content" tabindex="-1">
    {@render children()}
  </main>

  <footer class="site-footer">
    <p>© Copyright {year}, Okuto Oyama</p>
    <p>
      Source:
      <a href="https://github.com/yamanoku/weblog" target="_blank" rel="noopener noreferrer"
        >yamanoku/weblog</a
      >
    </p>
  </footer>
{:else}
  <a class="skip" href="#content">本文へ</a>
  <div class="console-shell">
    <button
      type="button"
      class="console-menu"
      aria-controls="console-drawer"
      aria-expanded="false"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentcolor" d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" />
      </svg>
      操作
    </button>
    <aside class="console-side" id="console-drawer">
      <div class="console-drawer-scroller">
        <div class="console-drawer-sheet">
          <button type="button" class="console-drawer-close" aria-label="閉じる">
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentcolor"
                d="M18.3 5.71 12 12l6.3 6.29-1.41 1.42L10.59 13.4 4.29 19.71 2.88 18.3 9.17 12 2.88 5.71 4.29 4.29l6.3 6.3 6.29-6.3z"
              />
            </svg>
          </button>
          <p class="console-brand">
        <svg width="28" height="28" viewBox="0 0 246 242" role="img" aria-label="yamanoku">
          <path
            fill-rule="evenodd"
            transform="translate(-64 -67)"
            d="M64,67v54l82,82-46,46v60h56L310,155V96H230l-21,20L160,67H64ZM176,203l-45,46h25L293,113H230l-39,39-31-31H94Z"
          ></path>
        </svg>
        <span>ウェブログ</span>
      </p>
      <nav class="console-nav" aria-label="操作">
        <Link href={loginHref} aria-current={ownerVerified ? here("/mypage") : here("/login")}>
          マイページ
        </Link>
        <Link href="/new" aria-current={here("/new")}>新規作成</Link>
        <div class="console-group">
          <Link id="console-edit" href="/edit" aria-current={editCurrent()}>編集</Link>
          <ul class="console-subnav" aria-labelledby="console-edit">
            {#each lists as item (item.href)}
              <li><Link href={item.href} aria-current={here(item.href)}>{item.label}</Link></li>
            {/each}
          </ul>
        </div>
      </nav>
      <a class="console-public" href={publicOrigin}>weblog.yamanoku.net</a>
        </div>
      </div>
    </aside>
    <div class="console-work">
      <main class="console-main" id="content">
        {@render children()}
      </main>
    </div>
  </div>
{/if}
</div>
