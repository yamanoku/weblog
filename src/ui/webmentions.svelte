<script lang="ts">
  import { publicHost, publicOrigin } from "../domain/hosts.ts";
  import { useReading } from "./reading.ts";

  // The caller passes a canonical URL, or nothing when this document is out of scope:
  // a draft, an untitled page, the write host, the home page, or a feed.
  let { target = null } = $props();

  const readingFace = useReading();
  const reading = $derived(readingFace.current);
  const endpoint = `https://webmention.io/${publicHost}/webmention`;
  const show = $derived(reading && target !== null);
</script>

<svelte:head>
  {#if show}
    <link rel="webmention" href={endpoint} />
    <link rel="stylesheet" href="https://webmention.io/assets/webmention-render.css" />
    <script src="https://webmention.io/js/webmention-render.js" defer></script>
  {/if}
</svelte:head>

{#if show}
  <div data-webmention-target={target}></div>
{/if}
