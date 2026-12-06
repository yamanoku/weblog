<script lang="ts">
  import { Link } from "@void/svelte";
  import { markdownToHtml } from "../domain/markdown-html.ts";
  import { entryClass } from "../domain/entry-kind-class.ts";
  import { missingTitleCreateHref, publicArticleHref } from "../domain/public-article.ts";
  import ArticleShare from "../ui/article-share.svelte";
  import Breadcrumb from "../ui/breadcrumb.svelte";
  import EntryHeading from "../ui/entry-heading.svelte";
  import RelatedPages from "../ui/related-pages.svelte";
  import SameDay from "../ui/same-day.svelte";

  let { entry, owner = false, headTitle = "weblog.yamanoku.net", requestedTitle = "", sameDay = [], related = [], share = null } = $props();
</script>

<svelte:head>
  <title>{headTitle}</title>
</svelte:head>
<ArticleShare {share} />

{#if entry}
  <Breadcrumb items={[
    { href: "/", label: "トップ" },
    { href: publicArticleHref(entry), label: entry.title, current: true },
  ]} />
  <article class={entryClass("entry-article", entry.kind)}>
    <EntryHeading
      title={entry.title}
      bookmarkUrl={entry.kind === "bookmark" ? entry.bookmarkUrl : null}
      speakerdeck={entry.speakerdeck ?? {}}
      createdAt={entry.createdAt}
    />
    {#if entry.kind === "note"}
      <p class="entry-body" style="white-space: pre-wrap">{entry.body}</p>
    {:else}
      <div class="entry-body">
        {@html markdownToHtml(entry.body, entry.gyazo ?? {}, entry.speakerdeck ?? {}, entry.icons ?? {}, entry.createdAt, entry.title)}
      </div>
      {#if entry.kind === "bookmark"}
        {#each entry.images ?? [] as image (image.href)}
          <img src={image.href} alt={image.alt} />
        {/each}
      {/if}
    {/if}
    <SameDay links={sameDay} />
    <RelatedPages links={related} />
  </article>
  {#if owner && (entry.kind === "article" || entry.kind === "diary" || entry.kind === "bookmark" || entry.kind === "page")}
    <p><Link class="dads-link" href={`/edit/${entry.id}`}>edit</Link></p>
  {/if}
{:else}
  <p>Empty page</p>
  {#if owner}
    <p><Link class="dads-link" href={missingTitleCreateHref(requestedTitle)}>作成</Link></p>
  {/if}
{/if}
