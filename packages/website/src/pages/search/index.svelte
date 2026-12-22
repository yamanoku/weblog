<script lang="ts">
  import { Link } from "@void/svelte";
  import type { TitleSearchItem } from "../../domain/title-search.ts";
  import Breadcrumb from "../../ui/breadcrumb.svelte";

  let {
    documentTitle = "検索 - weblog.yamanoku.net",
    term = "",
    items = [] as TitleSearchItem[],
    empty = false,
    previousHref = null as string | null,
    nextHref = null as string | null,
    firstHref = null as string | null,
  } = $props();
</script>

<svelte:head>
  <title>{documentTitle}</title>
</svelte:head>

<Breadcrumb
  items={[
    { href: "/", label: "トップ" },
    { href: "/search", label: "検索", current: true },
  ]}
/>

<div class="dads-heading search-heading" data-size="32">
  <h1 class="dads-heading__heading">検索</h1>
  {#if term}
    <p class="query">- {term}</p>
  {/if}
</div>

{#if empty}
  <p>一致するタイトルはありません</p>
{/if}

{#if items.length > 0}
  <ul class="dads-list" data-spacing="8">
    {#each items as item (item.href)}
      <li><Link class="dads-link" href={item.href}>{item.title}</Link></li>
    {/each}
  </ul>
{/if}

{#if firstHref}
  <p><Link class="dads-link" href={firstHref}>最初の結果</Link></p>
{/if}

{#if previousHref || nextHref}
  <nav class="search-pages" aria-label="検索結果">
    {#if previousHref}<Link class="dads-link" href={previousHref}>前の結果</Link>{/if}
    {#if nextHref}<Link class="dads-link" href={nextHref}>次の結果</Link>{/if}
  </nav>
{/if}

<style>
  .search-heading {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .query {
    margin-block: 0;
    color: var(--color-neutral-solid-gray-600, #666666);
    font-weight: 400;
    font-size: 1.25rem;
  }
</style>
