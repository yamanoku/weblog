<script lang="ts">
  import type { Snippet } from "svelte";
  import { Link } from "@void/svelte";
  import { loadDefaultJapaneseParser } from "budoux";
  import {
    mediaEmbedHtml,
    xPostsForEntry,
    type SpeakerDeckPlayers,
  } from "../domain/media-embed.ts";
  import { externalBookmarkHref } from "../domain/public-article.ts";
  import OwnerEditLink from "./owner-edit-link.svelte";

  let {
    title,
    bookmarkUrl = null,
    speakerdeck = {},
    createdAt = null,
    editHref = null,
    editOwnerVerified = false,
    children,
  }: {
    title: string;
    bookmarkUrl?: string | null;
    speakerdeck?: SpeakerDeckPlayers;
    createdAt?: string | null;
    editHref?: string | null;
    editOwnerVerified?: boolean;
    children?: Snippet;
  } = $props();
  const parser = loadDefaultJapaneseParser();
  const titleSegments = $derived(parser.parse(title));
  const href = $derived(externalBookmarkHref(bookmarkUrl));
  const xPosts = $derived(xPostsForEntry(createdAt, title));
  const embed = $derived(href ? mediaEmbedHtml(href, null, speakerdeck, "eager", xPosts) : null);
</script>

<div class="entry-heading">
  <div class="entry-title">
    <h1 class="p-name">
      {#each titleSegments as segment, index (index)}
        {segment}{#if index < titleSegments.length - 1}<wbr />{/if}
      {/each}
    </h1>
    {#if editHref}
      {#if editOwnerVerified}
        <p class="entry-heading__edit">
          <Link href={editHref}>edit</Link>
        </p>
      {:else}
        <OwnerEditLink href={editHref} />
      {/if}
    {/if}
  </div>
  {@render children?.()}
  {#if href && !embed}
    <p class="entry-heading__bookmark-url">
      <a class="entry-heading__link" {href} rel="external"
        >{href}</a
      >
    </p>
  {/if}
</div>
{#if embed}
  {@html embed}
{/if}
