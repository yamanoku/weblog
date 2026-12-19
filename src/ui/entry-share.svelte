<script lang="ts">
  import { shareEntry as performShare } from "../domain/entry-share.ts";
  let {
    title,
    url,
    calendarHref = null,
    previousHref = null,
    nextHref = null,
  }: { title: string; url: string; calendarHref?: string | null; previousHref?: string | null; nextHref?: string | null } = $props();
  let message = $state("");
  let busy = $state(false);

  async function shareEntry() {
    if (busy) return;
    busy = true;
    message = "";
    try {
      const result = await performShare(navigator, title, url);
      if (result === "copied") message = "リンクをコピーしました";
      if (result === "failed") {
        message = typeof navigator.share === "function" ? "共有できませんでした" : "リンクをコピーできませんでした";
      }
    } finally {
      busy = false;
    }
  }
</script>

<section class="entry-share" aria-labelledby="entry-share-heading">
  {#if calendarHref || previousHref || nextHref}
    <nav class="entry-share-links" aria-label="日付の移動">
      {#if calendarHref}<a class="dads-link" href={calendarHref}>カレンダーを見る</a>{/if}
      {#if previousHref}<a class="dads-link" href={previousHref}>前日</a>{/if}
      {#if nextHref}<a class="dads-link" href={nextHref}>翌日</a>{/if}
    </nav>
  {/if}
  <h2 id="entry-share-heading">このページを共有</h2>
  <button class="dads-button" data-size="md" data-type="outline" type="button" onclick={shareEntry}>
    共有
  </button>
  <p role="status" aria-live="polite">{message}</p>
</section>
