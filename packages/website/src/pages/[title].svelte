<script lang="ts">
  import { Link } from "@void/svelte";
  import { markdownToHtml } from "../domain/markdown-html.ts";
  import { entryClass } from "../domain/entry-kind-class.ts";
  import { isDatedDiaryTitle } from "../domain/home-calendar.ts";
  import { missingTitleCreateHref, publicArticleHref } from "../domain/public-article.ts";
  import ArticleShare from "../ui/article-share.svelte";
  import Breadcrumb from "../ui/breadcrumb.svelte";
  import EntryHeading from "../ui/entry-heading.svelte";
  import EntryShare from "../ui/entry-share.svelte";
  import RelatedPages from "../ui/related-pages.svelte";
  import SameDay from "../ui/same-day.svelte";

  let {
    entry,
    owner = false,
    hostRole = "local",
    editHref = null,
    headTitle = "weblog.yamanoku.net",
    requestedTitle = "",
    sameDay = [],
    related = [],
    share = null,
    adjacentDiaries = { previous: null, next: null },
  } = $props();
</script>

<svelte:head>
  <title>{headTitle}</title>
  {#if entry?.kind === "bookmark"}
    <meta name="robots" content="noindex, follow" />
  {/if}
</svelte:head>
<ArticleShare {share} />

{#if entry}
  <Breadcrumb
    items={[
      { href: "/", label: "トップ" },
      { href: publicArticleHref(entry), label: entry.title, current: true },
    ]}
  />
  <article class={entryClass("entry-article", entry.kind)}>
    <EntryHeading
      title={entry.title}
      bookmarkUrl={entry.kind === "bookmark" ? entry.bookmarkUrl : null}
      speakerdeck={entry.speakerdeck ?? {}}
      createdAt={entry.createdAt}
      {editHref}
    />
    {#if entry.kind === "note"}
      <p class="entry-body" style="white-space: pre-wrap">{entry.body}</p>
    {:else}
      <div class="entry-body">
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
    {/if}
    <SameDay links={sameDay} />
    <RelatedPages links={related} />
    {#if isDatedDiaryTitle(entry) || adjacentDiaries.previous || adjacentDiaries.next}
      <nav class="entry-share-links" aria-label="日付の移動">
        {#if isDatedDiaryTitle(entry)}
          <a
            class="dads-button"
            data-size="sm"
            data-type="solid-fill"
            href={`/?month=${entry.title.slice(0, 7)}`}
          >
            カレンダーを見る
          </a>
        {/if}
        {#if adjacentDiaries.previous}
          <a class="dads-button" data-size="sm" data-type="outline" href={adjacentDiaries.previous}>
            前日
          </a>
        {/if}
        {#if adjacentDiaries.next}
          <a class="dads-button" data-size="sm" data-type="outline" href={adjacentDiaries.next}>
            翌日
          </a>
        {/if}
      </nav>
    {/if}
    <EntryShare
      title={entry.title || "weblog.yamanoku.net"}
      url={`https://weblog.yamanoku.net/e/${entry.id}`}
    />
  </article>
{:else}
  <Breadcrumb
    items={[
      { href: "/", label: "トップ" },
      { href: `/${encodeURIComponent(requestedTitle)}`, label: requestedTitle, current: true },
    ]}
  />
  <article class="entry-article">
    <div class="entry-heading">
      <div class="dads-heading" data-size="32">
        <h1 class="dads-heading__heading">{requestedTitle}</h1>
      </div>
    </div>
    <RelatedPages links={related} />
    {#if owner && hostRole !== "public"}
      <p><Link class="dads-link" href={missingTitleCreateHref(requestedTitle)}>作成</Link></p>
    {/if}
  </article>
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
