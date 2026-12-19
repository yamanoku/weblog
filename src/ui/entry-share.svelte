<script lang="ts">
  import { shareEntry as performShare } from "../domain/entry-share.ts";
  let { title, url, calendarHref = null }: { title: string; url: string; calendarHref?: string | null } = $props();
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
  {#if calendarHref}
    <a class="dads-link" href={calendarHref}>カレンダーを見る</a>
  {/if}
  <h2 id="entry-share-heading">このページを共有</h2>
  <button class="dads-button" data-size="md" data-type="outline" type="button" onclick={shareEntry}>
    共有
  </button>
  <p role="status" aria-live="polite">{message}</p>
</section>
