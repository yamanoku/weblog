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
  import { useReading } from "./reading.ts";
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
  const readingFace = useReading();
  const reading = $derived(readingFace.current);
</script>

<div class="entry-heading">
  <div class={reading ? "entry-title" : "dads-heading"} data-size={reading ? undefined : "32"}>
    <h1 class={reading ? "p-name" : "dads-heading__heading p-name"}>
      {#each titleSegments as segment, index (index)}
        {segment}{#if index < titleSegments.length - 1}<wbr />{/if}
      {/each}
    </h1>
    {#if editHref}
      {#if editOwnerVerified}
        <p class="entry-heading__edit">
          <Link class={reading ? undefined : "dads-link"} href={editHref}>edit</Link>
        </p>
      {:else}
        <OwnerEditLink href={editHref} {reading} />
      {/if}
    {/if}
  </div>
  {@render children?.()}
  {#if href && !embed}
    <p class="entry-heading__bookmark-url">
      <a class={reading ? "entry-heading__link" : "dads-link entry-heading__link"} {href} rel="external"
        >{href}</a
      >
    </p>
  {/if}
</div>
{#if embed}
  {@html embed}
{/if}
