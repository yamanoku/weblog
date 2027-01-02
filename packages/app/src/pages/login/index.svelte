<script lang="ts">
  import { Link } from "@void/svelte";
  import Breadcrumb from "../../ui/breadcrumb.svelte";
</script>

<svelte:head>
  <title>ログイン - weblog.yamanoku.net</title>
</svelte:head>

<Breadcrumb
  items={[
    { href: "/mypage", label: "マイページ" },
    { href: "/login", label: "ログイン", current: true },
  ]}
/>

<h2 class="console-heading">ページ作成・編集</h2>

<nav class="login-nav">
  <Link class="console-button" data-variant="outline" href="/new">新規</Link>
  <Link class="console-button" data-variant="outline" href="/edit">編集</Link>
</nav>

<style>
  .login-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
  }
</style>
