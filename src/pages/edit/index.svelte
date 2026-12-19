<script lang="ts">
  import { Link } from "@void/svelte";
  import Breadcrumb from "../../ui/breadcrumb.svelte";
  const categories = [
    { href: "/edit/diaries", label: "Diaries" },
    { href: "/edit/entries", label: "Entries" },
    { href: "/edit/bookmarks", label: "Bookmarks" },
    { href: "/edit/notes", label: "Notes" },
  ];
</script>

<svelte:head>
  <title>編集 - weblog.yamanoku.net</title>
</svelte:head>

<Breadcrumb items={[
  { href: "/", label: "トップ" },
  { href: "/edit", label: "編集", current: true },
]} />

<p><Link class="dads-button" data-size="lg" data-type="outline" href="/new">新規</Link></p>

<form method="post" action="/edit/tokens" aria-labelledby="cli-token-heading">
  <h2 id="cli-token-heading">CLI トークン</h2>
  <button class="dads-button" data-size="md" data-type="solid-fill" type="submit">CLI トークンを発行</button>
</form>

<nav aria-label="編集する種類">
  <ul>
    {#each categories as category}
      <li><Link class="dads-link" href={category.href}>{category.label}</Link></li>
    {/each}
  </ul>
</nav>
