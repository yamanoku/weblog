<script lang="ts">
  import { isDatedDiaryTitle } from "../domain/home-calendar.ts";

  let {
    entry,
    adjacentDiaries,
    ariaLabel,
  }: {
    entry: { kind: string; title: string };
    adjacentDiaries: { previous: string | null; next: string | null };
    ariaLabel: string;
  } = $props();
  const datedDiary = $derived(isDatedDiaryTitle(entry));
</script>

{#if datedDiary}
  <nav class="entry-share-links" aria-label={ariaLabel}>
    <a href={`/?month=${entry.title.slice(0, 7)}`}>カレンダーを見る</a>
    {#if adjacentDiaries.previous}
      <a href={adjacentDiaries.previous}>前日</a>
    {/if}
    {#if adjacentDiaries.next}
      <a href={adjacentDiaries.next}>翌日</a>
    {/if}
  </nav>
{/if}
