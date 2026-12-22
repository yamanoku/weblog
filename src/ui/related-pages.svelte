<script lang="ts">
  import type { RelatedLink } from "../domain/related-pages.ts";

  const visibleLimit = 10;

  let { links = [] }: { links?: RelatedLink[] } = $props();
  let expanded = $state(false);

  const restCount = $derived(Math.max(0, links.length - visibleLimit));
  const shown = $derived(expanded ? links : links.slice(0, visibleLimit));

  function reveal() {
    expanded = true;
  }
</script>

{#if links.length > 0}
  <section class="related-pages">
    <h2>関連ページ</h2>
    <ul id="related-pages-list" class="dads-list" data-spacing="8">
      {#each shown as link (link.id)}
        <li>
          <a class="dads-link" href={link.href}>{link.text}</a>
        </li>
      {/each}
    </ul>
    {#if restCount > 0}
      <button
        class="dads-button related-pages__more"
        data-size="sm"
        data-type="outline"
        type="button"
        aria-expanded={expanded ? "true" : "false"}
        aria-disabled={expanded ? "true" : undefined}
        aria-controls="related-pages-list"
        onclick={reveal}
      >
        残り{restCount}件を表示
      </button>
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
