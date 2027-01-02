<script lang="ts">
  import { Link } from "@void/svelte";

  let { items }: { items: { href: string; label: string; current?: boolean }[] } = $props();
</script>

<nav class="crumb" aria-label="パンくず">
  <ol class="crumb__list">
    {#each items as item, index (item.href)}
      <li class="crumb__item">
        <Link
          class="crumb__link"
          href={item.href}
          aria-current={item.current ? "page" : undefined}
        >
          {item.label}
        </Link>
        {#if index < items.length - 1}
          <span class="crumb__separator" aria-hidden="true">
            <svg
              class="crumb__separator-icon"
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