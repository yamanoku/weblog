<script lang="ts">
  import { shareEntry as performShare } from "../domain/entry-share.ts";
  import { useReading } from "./reading.ts";
  let { title, url }: { title: string; url: string } = $props();
  const readingFace = useReading();
  const reading = $derived(readingFace.current);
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
        message =
          typeof navigator.share === "function"
            ? "共有できませんでした"
            : "リンクをコピーできませんでした";
      }
    } finally {
      busy = false;
    }
  }
</script>

<section class="entry-share" aria-labelledby="entry-share-heading">
  <h2 id="entry-share-heading">このページを共有</h2>
  <button
    class={reading ? "text-button" : "dads-button"}
    data-size={reading ? undefined : "md"}
    data-type={reading ? undefined : "outline"}
    type="button" onclick={shareEntry}
  >
    共有
  </button>
  <p role="status" aria-live="polite">{message}</p>
</section>
