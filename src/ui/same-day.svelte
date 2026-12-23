<script lang="ts">
  import type { SameDayLink } from "../domain/same-day.ts";
  import { useReading } from "./reading.ts";

  let { links = [] }: { links?: SameDayLink[] } = $props();
  const readingFace = useReading();
  const reading = $derived(readingFace.current);
</script>

{#if links.length > 0}
  <section class="same-day">
    <h2>この日に生まれたページ</h2>
    <ul class={reading ? "page-list" : "dads-list"} data-spacing={reading ? undefined : "8"}>
      {#each links as link (link.id)}
        <li>
          <a class={reading ? undefined : "dads-link"} href={link.href}>{link.text}</a>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .same-day h2 {
    margin-block: 1.5rem 0.5rem;
  }

  .same-day li {
    overflow-wrap: anywhere;
  }
</style>
