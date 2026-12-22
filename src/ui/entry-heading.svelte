<script lang="ts">
  import { Link } from "@void/svelte";
  import { loadDefaultJapaneseParser } from "budoux";
  import {
    mediaEmbedHtml,
    xPostsForEntry,
    type SpeakerDeckPlayers,
  } from "../domain/media-embed.ts";
  import { externalBookmarkHref } from "../domain/public-article.ts";

  let {
    title,
    bookmarkUrl = null,
    speakerdeck = {},
    createdAt = null,
    editHref = null,
  }: {
    title: string;
    bookmarkUrl?: string | null;
    speakerdeck?: SpeakerDeckPlayers;
    createdAt?: string | null;
    editHref?: string | null;
  } = $props();
  const parser = loadDefaultJapaneseParser();
  const titleSegments = $derived(parser.parse(title));
  const href = $derived(externalBookmarkHref(bookmarkUrl));
  const xPosts = $derived(xPostsForEntry(createdAt, title));
  const embed = $derived(href ? mediaEmbedHtml(href, null, speakerdeck, "eager", xPosts) : null);
</script>

<div class="entry-heading">
  <div class="dads-heading" data-size="32">
    <h1 class="dads-heading__heading">
      {#each titleSegments as segment, index (index)}
        {segment}{#if index < titleSegments.length - 1}<wbr />{/if}
      {/each}
    </h1>
    {#if editHref}
      <p class="entry-heading__edit"><Link class="dads-link" href={editHref}>edit</Link></p>
    {/if}
  </div>
  {#if href && !embed}
    <p class="entry-heading__bookmark-url">
      <a class="dads-link entry-heading__link" {href} rel="external">{href}</a>
    </p>
  {/if}
</div>
{#if embed}
  {@html embed}
{/if}
