<script lang="ts">
  import { Link } from "@void/svelte";
  import { entryClass } from "../../domain/entry-kind-class.ts";
  import { publicOrigin } from "../../domain/hosts.ts";
  import { markdownToHtml } from "../../domain/markdown-html.ts";
  import ArticleShare from "../../ui/article-share.svelte";
  import AuthorCard from "../../ui/author-card.svelte";
  import Breadcrumb from "../../ui/breadcrumb.svelte";
  import EntryHeading from "../../ui/entry-heading.svelte";
  import EntryShare from "../../ui/entry-share.svelte";
  import RelatedPages from "../../ui/related-pages.svelte";
  import SameDay from "../../ui/same-day.svelte";
  import Webmentions from "../../ui/webmentions.svelte";
  import { useReading } from "../../ui/reading.ts";

  let {
    entry = null,
    thread = null,
    threadShare = null,
    owner = false,
    showReply = false,
    editHref = null,
    refused = null,
    draft = false,
    headTitle = "weblog.yamanoku.net",
    sameDay = [],
    related = [],
    share = null,
  } = $props();
  const readingFace = useReading();
  const reading = $derived(readingFace.current);
</script>

<svelte:head>
  <title>{headTitle}</title>
  {#if threadShare}
    <link rel="canonical" href={threadShare.url} />
  {:else if entry && !draft}
    <link rel="canonical" href={`${publicOrigin}/e/${entry.id}`} />
  {/if}
  {#if entry?.kind === "bookmark"}
    <meta name="robots" content="noindex, follow" />
  {/if}
</svelte:head>
<ArticleShare {share} />

{#if thread}
  <Breadcrumb
    items={[
      { href: "/", label: "トップ" },
      {
        href: `/e/${thread[0]?.id ?? ""}`,
        label: `weblog.yamanoku.net/e/${thread[0]?.id ?? ""}`,
        current: true,
      },
    ]}
  />
  {#if owner && refused === "empty_body"}
    <p class="dads-textarea__error-text" role="alert">本文が空です</p>
  {/if}
  {#each thread as note (note.id)}
    <article class="entry-article h-entry" id="note-{note.id}">
      <span class="p-author h-card" hidden><AuthorCard /></span>
      <p class="entry-body p-content" style="white-space: pre-wrap">{note.body}</p>
      {#if note.imageHref}
        <img class="entry-image" src={note.imageHref} alt={note.imageAlt ?? ""} />
      {/if}
      <p>
        <Link class={reading ? "u-url" : "dads-link u-url"} href={`/e/${note.id}`}>permalink</Link>
      </p>
      {#if showReply}
        <details class="dads-disclosure">
          <summary class="dads-disclosure__summary">
            <svg
              class="dads-disclosure__icon"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="11" fill="currentcolor" />
              <circle
                class="dads-disclosure__icon-circle"
                cx="12"
                cy="12"
                r="8"
                fill="currentcolor"
              />
              <path
                class="dads-disclosure__icon-triangle"
                d="M17 10H7L12 15L17 10Z"
                fill="Canvas"
              />
            </svg>
            返信する
          </summary>
          <div class="dads-disclosure__content">
            <form class="form-stack" method="post" action="/edit?reply">
              <input type="hidden" name="replyTo" value={note.id} />
              <div class="dads-form-control-label" data-size="md">
                <label class="dads-form-control-label__label" for="reply-{note.id}">返信</label>
                <div class="dads-form-control-label__field">
                  <span class="dads-textarea">
                    <textarea
                      id="reply-{note.id}"
                      class="dads-textarea__textarea"
                      name="noteBody"
                      rows="4"
                    ></textarea>
                  </span>
                </div>
              </div>
              <button class="dads-button" data-size="md" data-type="solid-fill" type="submit">
                返信
              </button>
            </form>
          </div>
        </details>
      {/if}
    </article>
  {/each}
  <Webmentions target={threadShare?.url ?? null} />
  <RelatedPages links={related} />
  {#if threadShare}
    <EntryShare title={threadShare.title} url={threadShare.url} />
  {/if}
{:else if entry}
  <Breadcrumb
    items={[
      { href: "/", label: "トップ" },
      {
        href: `/e/${entry.id}`,
        label:
          entry.kind === "note" ? `weblog.yamanoku.net/e/${entry.id}` : entry.title || "permalink",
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
    />
    {#if entry.kind === "note"}
      <p class="entry-body p-content" style="white-space: pre-wrap">{entry.body}</p>
    {:else}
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
    {/if}
    <Webmentions target={draft ? null : `${publicOrigin}/e/${entry.id}`} />
    <SameDay links={sameDay} />
    <RelatedPages links={related} />
    <EntryShare
      title={entry.title || "weblog.yamanoku.net"}
      url={`https://weblog.yamanoku.net/e/${entry.id}`}
    />
  </article>
{:else}
  <p>No entry for this URL.</p>
{/if}

<style>
  .entry-image {
    display: block;
  }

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
