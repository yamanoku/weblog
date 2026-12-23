<script lang="ts">
  import type { RelatedLink } from "../domain/related-pages.ts";
  import { useReading } from "./reading.ts";

  const visibleLimit = 10;

  let { links = [] }: { links?: RelatedLink[] } = $props();
  let expanded = $state(false);
  const readingFace = useReading();
  const reading = $derived(readingFace.current);

  const restCount = $derived(Math.max(0, links.length - visibleLimit));
  const shown = $derived(expanded ? links : links.slice(0, visibleLimit));

  function reveal() {
    expanded = true;
  }
</script>

{#if links.length > 0}
  <section class="related-pages">
    <h2>関連ページ</h2>
    <ul
      id="related-pages-list"
      class={reading ? "page-list" : "dads-list"}
      data-spacing={reading ? undefined : "8"}
    >
      {#each shown as link (link.id)}
        <li>
          <a class={reading ? undefined : "dads-link"} href={link.href}>{link.text}</a>
        </li>
      {/each}
    </ul>
    {#if restCount > 0}
      <button
        class={reading ? "text-button related-pages__more" : "dads-button related-pages__more"}
        data-size={reading ? undefined : "sm"}
        data-type={reading ? undefined : "outline"}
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
</style>
