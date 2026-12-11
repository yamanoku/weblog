<script lang="ts">
  import type { HomeShare } from "../domain/article-share.ts";

  let { share }: { share: HomeShare } = $props();
</script>

<svelte:head>
  <meta name="twitter:card" content={share.card} />
  <meta property="og:title" content={share.title} />
  <meta property="og:type" content="website" />
  <meta property="og:url" content={share.url} />
  <meta property="og:image" content={share.image} />
  <meta name="twitter:title" content={share.title} />
  <meta name="twitter:image" content={share.image} />
</svelte:head>
