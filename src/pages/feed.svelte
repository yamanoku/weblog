<script lang="ts">
  import { Link } from "@void/svelte";
  import Breadcrumb from "../ui/breadcrumb.svelte";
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
  .feed-list { list-style: none; margin: 0; padding: 0; }
  .feed-pagination { display: flex; justify-content: space-between; }
  .feed-card { border: 2px solid var(--color-neutral-solid-gray-200); border-radius: .5rem; margin-block: 1rem; word-break: break-word; }
  .feed-card:has(:global(.feed-card__link:hover)) { border-color: var(--color-key-900); }
  :global(.feed-card__link) { display: block; padding: 1.5rem; border-radius: inherit; color: inherit; text-decoration: none; }
  :global(.feed-card__link:hover *) { text-decoration: underline; }
  :global(.feed-card__link:focus-visible) { outline: .2rem solid var(--color-primitive-blue-600); outline-offset: .2rem; }
  .feed-card h2 { margin-block: .25rem .75rem; font-size: 1.25rem; }
  .feed-card p:last-child { margin-block-end: 0; }
</style>
