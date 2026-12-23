<script lang="ts">
  import { homeShare } from "../domain/article-share.ts";
  import { Link } from "@void/svelte";
  import type { CalendarDay } from "../domain/home-calendar.ts";
  import HomeShareTags from "../ui/home-share.svelte";

  let {
    documentTitle = "weblog.yamanoku.net",
    share = homeShare("weblog.yamanoku.net", "/"),
    label = "",
    previousHref = "/",
    nextHref = "/",
    weeks = [] as Array<Array<CalendarDay | null>>,
  } = $props();
</script>

<svelte:head>
  <title>{documentTitle}</title>
</svelte:head>
<HomeShareTags {share} />

<div class="dads-heading" data-size="32">
  <h1 class="dads-heading__heading">
    <span class="subdomain">weblog.</span><span class="domain">yamanoku.net</span>
  </h1>
</div>

<nav class="month-nav" aria-label="月">
  <a class="dads-button" data-size="sm" data-type="outline" href={previousHref}>前の月</a>
  <h2 id="month-label" class="dads-heading__heading" data-size="24">{label}</h2>
  <a class="dads-button" data-size="sm" data-type="outline" href={nextHref}>次の月</a>
</nav>
<div class="month-calendar">
  <div class="dads-table">
    <table class="dads-table__table" data-width="full" data-cell-border>
      <caption class="dads-u-visually-hidden">
        {label}
      </caption>
      <thead>
        <tr>
          <th class="dads-table__col-header" scope="col">日</th>
          <th class="dads-table__col-header" scope="col">月</th>
          <th class="dads-table__col-header" scope="col">火</th>
          <th class="dads-table__col-header" scope="col">水</th>
          <th class="dads-table__col-header" scope="col">木</th>
          <th class="dads-table__col-header" scope="col">金</th>
          <th class="dads-table__col-header" scope="col">土</th>
        </tr>
      </thead>
      <tbody>
        {#each weeks as week, weekIndex (weekIndex)}
          <tr>
            {#each week as cell, dayIndex (`${weekIndex}-${cell?.date ?? dayIndex}`)}
              <td class:anniversary={cell !== null && cell.anniversaries.length > 0}>
                {#if cell}
                  {#if cell.href}
                    <a
                      class="dads-link"
                      href={cell.href}
                      aria-label={cell.accessibleName}
                      aria-current={cell.current ? "date" : undefined}
                    >
                      {cell.day}
                      {#if cell.anniversaries.length > 0}
                        <span class="anniversary-name">{cell.anniversaries.join("、")}</span>
                      {/if}
                    </a>
                  {:else}
                    <time
                      datetime={cell.date}
                      aria-label={cell.anniversaries.length > 0 ? cell.accessibleName : undefined}
                      aria-current={cell.current ? "date" : undefined}
                    >
                      {cell.day}
                      {#if cell.anniversaries.length > 0}
                        <span class="anniversary-name">{cell.anniversaries.join("、")}</span>
                      {/if}
                    </time>
                  {/if}
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>
<p><Link class="dads-link" href="/feed">フィードに切り替える</Link></p>

<style>
  h1 {
    display: inline-flex;
    flex-wrap: wrap;
  }
  h1 span {
    overflow-wrap: anywhere;
  }

  .month-nav {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: 1rem;
  }

  .month-nav > :last-child {
    justify-self: end;
  }

  .month-nav h2 {
    margin: 0;
    text-align: center;
  }

  table {
    a {
      font-weight: bold;
    }

    time {
      font-weight: normal;
      color: var(--color-neutral-solid-gray-600, #666666);
    }

    td:has([aria-current="date"]) {
      border: 4px solid var(--color-neutral-solid-gray-700);
    }

    td.anniversary {
      background-color: var(--color-primitive-red-100);
    }

    td.anniversary :is(a, time) {
      display: flex;
      flex-direction: column;
      align-items: center;
      row-gap: 0.125rem;
    }

    td.anniversary time {
      color: var(--color-neutral-solid-gray-900);
    }

    td.anniversary .anniversary-name {
      font-size: 0.75rem;
      font-weight: normal;
      line-height: 1.3;
    }
  }
</style>
