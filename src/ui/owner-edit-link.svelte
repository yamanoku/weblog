<script lang="ts">
  import { onMount } from "svelte";
  import { Link } from "@void/svelte";
  import { writeOrigin } from "../domain/hosts.ts";

  let { href, reading }: { href: string; reading: boolean } = $props();
  // Keep the public first HTML free of owner-only controls. Fail closed.
  let owner = $state(false);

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
        owner = status?.owner === true;
      })
      .catch(() => {
        owner = false;
      });
    return () => controller.abort();
  });
</script>

{#if owner}
  <p class="entry-heading__edit">
    <Link class={reading ? undefined : "dads-link"} {href}>edit</Link>
  </p>
{/if}
