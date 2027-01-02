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

<h1 class="console-heading">編集</h1>

<nav class="edit-nav" aria-label="編集する種類">
  {#each categories as category}
    <Link class="console-button" data-variant="outline" href={category.href}>{category.label}</Link>
  {/each}
</nav>

<style>
  .edit-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
  }
</style>
