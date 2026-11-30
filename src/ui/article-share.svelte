<script lang="ts">
  import type { ArticleShare } from "../domain/article-share.ts";

  let { share = null }: { share?: ArticleShare | null } = $props();
</script>

<svelte:head>
  {#if share}
    <meta name="twitter:card" content={share.card} />
    <meta property="og:title" content={share.title} />
    <meta property="og:type" content="article" />
    <meta property="og:url" content={share.url} />
    <meta property="og:image" content={share.image} />
    <meta name="twitter:title" content={share.title} />
    <meta name="twitter:image" content={share.image} />
  {/if}
</svelte:head>
