<script lang="ts">
  import { Link } from "@void/svelte";
  import Breadcrumb from "../ui/breadcrumb.svelte";
  let {
    documentTitle = "フィード - weblog.yamanoku.net",
    cards = [],
    previousHref = null,
    nextHref = null,
    selectedKind = null,
    kindRejected = false,
  } = $props();

  const kindControls = [
    { kind: null, label: "すべて", href: "/feed" },
    { kind: "diary", label: "日報", href: "/feed?kind=diary" },
    { kind: "article", label: "記事", href: "/feed?kind=article" },
    { kind: "bookmark", label: "ブックマーク", href: "/feed?kind=bookmark" },
    { kind: "note", label: "ノート", href: "/feed?kind=note" },
  ];
</script>

<svelte:head>
  <title>{documentTitle}</title>
</svelte:head>

<Breadcrumb
  items={[
    { href: "/", label: "トップ" },
    { href: "/feed", label: "フィード", current: true },
  ]}
/>

<div class="dads-heading" data-size="32"><h1 class="dads-heading__heading">フィード</h1></div>
<nav class="feed-kinds" aria-label="種類">
  <ul>
    {#each kindControls as control (control.href)}
      <li>
        <Link
          class="dads-link"
          href={control.href}
          aria-current={!kindRejected && selectedKind === control.kind ? "page" : undefined}
        >
          {control.label}
        </Link>
      </li>
    {/each}
  </ul>
</nav>
{#if cards.length === 0}
  <p>公開エントリはありません。</p>
{:else}
  <ol class="feed-list">
    {#each cards as card (card.id)}
      <li>
        <article class="feed-card">
          <Link class="feed-card__link" href={card.href}>
            <h2>{card.title}</h2>
            {#if card.bookmarkUrl}<p>{card.bookmarkUrl}</p>{/if}
            {#if card.excerpt}<p>{card.excerpt}</p>{/if}
          </Link>
        </article>
      </li>
    {/each}
  </ol>
{/if}
{#if previousHref || nextHref}
  <nav class="feed-pagination" aria-label="フィード">
    {#if previousHref}<Link class="dads-link" href={previousHref}>前へ</Link>{/if}
    {#if nextHref}<Link class="dads-link" href={nextHref}>次へ</Link>{/if}
  </nav>
{/if}
<p><Link class="dads-link" href="/">カレンダービューに切り替える</Link></p>

<style>
  .feed-kinds ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .feed-kinds [aria-current="page"] {
    font-weight: 700;
  }
  .feed-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .feed-pagination {
    display: flex;
    justify-content: space-between;
  }
</style>
