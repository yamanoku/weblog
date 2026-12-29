<script lang="ts">
  import { entryClass } from "../../domain/entry-kind-class.ts";
  import { publicOrigin } from "../../domain/hosts.ts";
  import { markdownToHtml } from "../../domain/markdown-html.ts";
  import ArticleShare from "../../ui/article-share.svelte";
  import AuthorCard from "../../ui/author-card.svelte";
  import Breadcrumb from "../../ui/breadcrumb.svelte";
  import EntryHeading from "../../ui/entry-heading.svelte";
  import EntryShare from "../../ui/entry-share.svelte";
  import EntryShareLinks from "../../ui/entry-share-links.svelte";
  import RelatedPages from "../../ui/related-pages.svelte";
  import SameDay from "../../ui/same-day.svelte";
  import Webmentions from "../../ui/webmentions.svelte";

  let {
    entry = null,
    owner = false,
    editHref = null,
    draft = false,
    headTitle = "weblog.yamanoku.net",
    sameDay = [],
    related = [],
    share = null,
    adjacentDiaries = { previous: null, next: null },
  } = $props();
</script>

<svelte:head>
  <title>{headTitle}</title>
  {#if entry && !draft}
    <link rel="canonical" href={`${publicOrigin}/e/${entry.id}`} />
  {/if}
  {#if entry?.kind === "bookmark"}
    <meta name="robots" content="noindex, follow" />
  {/if}
</svelte:head>
<ArticleShare {share} />

{#if entry}
  <Breadcrumb
    items={[
      { href: "/", label: "トップ" },
      {
        href: `/e/${entry.id}`,
        label: entry.title || "permalink",
        current: true,
      },
    ]}
  />
  {#if draft}
    <p>下書き</p>
  {/if}
  <article class={`${entryClass("entry-article", entry.kind)} h-entry`}>
    <span class="p-author h-card" hidden><AuthorCard /></span>
    <EntryHeading
      title={entry.title}
      bookmarkUrl={entry.kind === "bookmark" ? entry.bookmarkUrl : null}
      speakerdeck={entry.speakerdeck ?? {}}
      createdAt={entry.createdAt}
      {editHref}
      editOwnerVerified={owner}
    >
      <EntryShareLinks {entry} {adjacentDiaries} ariaLabel="日付の移動（上部）" />
    </EntryHeading>
    <div class="entry-body e-content">
      {@html markdownToHtml(
        entry.body,
        entry.gyazo ?? {},
        entry.speakerdeck ?? {},
        entry.icons ?? {},
        entry.createdAt,
        entry.title,
        entry.scrapbox ?? {},
      )}
    </div>
    {#if entry.kind === "bookmark"}
      <div class="entry-images">
        {#each entry.images ?? [] as image (image.href)}
          <img src={image.href} alt={image.alt} />
        {/each}
      </div>
    {/if}
    <Webmentions target={draft ? null : `${publicOrigin}/e/${entry.id}`} />
    <SameDay links={sameDay} />
    <RelatedPages links={related} />
    <EntryShareLinks {entry} {adjacentDiaries} ariaLabel="日付の移動（下部）" />
    <EntryShare
      title={entry.title || "weblog.yamanoku.net"}
      url={`https://weblog.yamanoku.net/e/${entry.id}`}
    />
  </article>
{:else}
  <p>No entry for this URL.</p>
{/if}

<style>
  .entry-images {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .entry-images img {
    display: block;
  }
</style>
