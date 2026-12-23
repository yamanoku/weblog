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

<h1>
  <span class="subdomain">weblog.</span><span class="domain">yamanoku.net</span>
</h1>

<nav class="month-nav" aria-label="月">
  <a href={previousHref}>前の月</a>
  <h2 id="month-label">{label}</h2>
  <a href={nextHref}>次の月</a>
</nav>
<div class="month-calendar">
  <table>
    <caption class="visually-hidden">
      {label}
    </caption>
    <thead>
      <tr>
        <th scope="col">日</th>
        <th scope="col">月</th>
        <th scope="col">火</th>
        <th scope="col">水</th>
        <th scope="col">木</th>
        <th scope="col">金</th>
        <th scope="col">土</th>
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
                      class="day-link"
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
<p><Link href="/feed">フィードに切り替える</Link></p>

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
    gap: 2rem;
  }

  .month-nav > :last-child {
    justify-self: end;
  }

  .month-nav h2 {
    margin: 0;
    text-align: center;
    font-size: 1.75rem;
    font-weight: 500;
    letter-spacing: 0;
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
      background: var(--today, #1b4332);
      color: var(--today-ink, #e7efea);
    }

    td.anniversary :is(a, time) {
      display: flex;
      flex-direction: column;
      align-items: center;
      row-gap: 0.125rem;
    }

    td.anniversary .anniversary-name {
      color: var(--persimmon, #7a3418);
      font-size: 0.75rem;
      font-weight: normal;
      line-height: 1.3;
    }

    td:has([aria-current="date"]) .anniversary-name {
      color: var(--today-ink, #e7efea);
    }
  }
</style>
