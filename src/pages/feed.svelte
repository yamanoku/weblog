<script lang="ts">
  import { Link } from "@void/svelte";
  import Breadcrumb from "../ui/breadcrumb.svelte";
  const kindLabels: Record<string, string> = { article: "記事", diary: "日記", note: "ミニブログ", bookmark: "ブックマーク" };

  let {
    documentTitle = "フィード - weblog.yamanoku.net",
    cards = [],
    previousHref = null,
    nextHref = null,
  } = $props();
</script>

<svelte:head><title>{documentTitle}</title></svelte:head>

<Breadcrumb items={[
  { href: "/", label: "トップ" },
  { href: "/feed", label: "フィード", current: true },
]} />

<div class="dads-heading" data-size="32"><h1 class="dads-heading__heading">フィード</h1></div>
{#if cards.length === 0}
  <p>公開エントリはありません。</p>
{:else}
  <ol class="feed-list">
    {#each cards as card (card.id)}
      <li>
        <article class="feed-card">
          <p class="feed-meta"><span>{kindLabels[card.kind] ?? card.kind}</span> · <time datetime={card.updatedAt}>{card.updatedAt}</time></p>
          <h2><Link class="dads-link" href={card.href}>{card.title}</Link></h2>
          {#if card.bookmarkUrl}<p><a class="dads-link" href={card.bookmarkUrl}>{card.bookmarkUrl}</a></p>{/if}
          {#if card.excerpt}<p>{card.excerpt}</p>{/if}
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
  .feed-list { list-style: none; margin: 0; padding: 0; }
  .feed-pagination { display: flex; justify-content: space-between; }
  .feed-card { border: 1px solid var(--color-neutral-solid-gray-200); border-radius: .5rem; padding: 1rem; margin-block: 1rem; word-break: break-word; }
  .feed-card h2 { margin-block: .25rem .75rem; font-size: 1.25rem; }
  .feed-meta { margin: 0; color: var(--color-neutral-solid-gray-600); font-size: .875rem; }
  .feed-card p:last-child { margin-block-end: 0; }
</style>
