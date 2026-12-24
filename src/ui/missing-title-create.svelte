<script lang="ts">
  import { onMount } from "svelte";
  import { Link } from "@void/svelte";
  import { writeOrigin } from "../domain/hosts.ts";
  import { missingTitleCreateHref } from "../domain/public-article.ts";

  let { title }: { title: string } = $props();
  // Absent until the write host says this browser is the owner. The first HTML has no link.
  let href = $state<string | null>(null);

  onMount(() => {
    const controller = new AbortController();
    fetch(`${writeOrigin}/login/status`, {
      credentials: "include",
      headers: { accept: "application/json" },
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((status: { owner?: boolean } | null) => {
        if (status?.owner === true) href = missingTitleCreateHref(title, "public");
      })
      .catch(() => {
        href = null;
      });
    return () => controller.abort();
  });
</script>

{#if href}
  <p><Link class="text-button" {href}>作成</Link></p>
{/if}
