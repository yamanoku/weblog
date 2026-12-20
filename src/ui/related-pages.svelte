<script lang="ts">
  import { onMount } from "svelte";
  import type { RelatedLink } from "../domain/related-pages.ts";

  const visibleLimit = 10;

  let { links = [] }: { links?: RelatedLink[] } = $props();
  let expanded = $state(false);
  let canHide = $state(true);

  const restCount = $derived(Math.max(0, links.length - visibleLimit));
  const hideRest = $derived(canHide && !expanded && restCount > 0);

  function reveal() {
    if (expanded || !canHide) return;
    expanded = true;
  }

  onMount(() => {
    if (!("onbeforematch" in HTMLElement.prototype)) {
      canHide = false;
      expanded = true;
    }
  });
</script>

{#if links.length > 0}
  <section class="related-pages" onbeforematch={reveal}>
    <h2>関連ページ</h2>
    <ul id="related-pages-list" class="dads-list" data-spacing="8">
      {#each links as link, index (link.id)}
        <li hidden={hideRest && index >= visibleLimit ? "until-found" : undefined}>
          <a class="dads-link" href={link.href}>{link.text}</a>
        </li>
      {/each}
    </ul>
    {#if restCount > 0 && canHide}
      <button
        class="dads-button related-pages__more"
        data-size="sm"
        data-type="outline"
        type="button"
        aria-expanded={expanded ? "true" : "false"}
        aria-disabled={expanded ? "true" : undefined}
        aria-controls="related-pages-list"
        onclick={reveal}
      >残り{restCount}件を表示</button>
    {/if}
  </section>
{/if}

<style>
  .related-pages h2 {
    margin-block: 1.5rem 0.5rem;
  }

  .related-pages li {
    overflow-wrap: anywhere;
  }

  .related-pages__more {
    margin-block: 0.75rem 0;
  }
</style>
