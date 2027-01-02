<script lang="ts">
  import { Link } from "@void/svelte";
  import Breadcrumb from "../../ui/breadcrumb.svelte";
  const categories = [
    { href: "/edit/diaries", label: "Diaries" },
    { href: "/edit/entries", label: "Entries" },
    { href: "/edit/bookmarks", label: "Bookmarks" },
  ];
</script>

<svelte:head>
  <title>編集 - weblog.yamanoku.net</title>
</svelte:head>

<Breadcrumb
  items={[
    { href: "/mypage", label: "マイページ" },
    { href: "/edit", label: "編集", current: true },
  ]}
/>

<nav aria-label="編集する種類">
  <ul>
    {#each categories as category}
      <li><Link class="console-link" href={category.href}>{category.label}</Link></li>
    {/each}
  </ul>
</nav>
