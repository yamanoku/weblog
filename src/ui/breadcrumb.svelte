<script lang="ts">
  import { Link } from "@void/svelte";
  import { useReading } from "./reading.ts";

  let { items }: { items: { href: string; label: string; current?: boolean }[] } = $props();
  const readingFace = useReading();
  const reading = $derived(readingFace.current);
</script>

<nav class={reading ? "crumb" : "dads-breadcrumb"} aria-label="パンくず">
  <ol class={reading ? "crumb__list" : "dads-breadcrumb__list"}>
    {#each items as item, index (item.href)}
      <li class={reading ? "crumb__item" : "dads-breadcrumb__item"}>
        <Link
          class={reading ? "crumb__link" : "dads-link dads-breadcrumb__link"}
          href={item.href}
          aria-current={item.current ? "page" : undefined}
        >
          {item.label}
        </Link>
        {#if index < items.length - 1}
          <span class={reading ? "crumb__separator" : "dads-breadcrumb__separator"} aria-hidden="true">
            <svg
              class={reading ? "crumb__separator-icon" : "dads-breadcrumb__separator-icon"}
              width="12"
              height="12"
              viewBox="0 0 12 12"
            >
              <path d="M4.5 11L4 10.5L8 6.5L4 2.5L4.5 2L9 6.5L4.5 11Z" fill="currentcolor" />
            </svg>
          </span>
        {/if}
      </li>
    {/each}
  </ol>
</nav>


<style>
.crumb__separator-icon {
  margin-inline-end: 4px;
}
</style>