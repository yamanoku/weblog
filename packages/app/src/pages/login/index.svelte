<script lang="ts">
  import { Link } from "@void/svelte";
  import Breadcrumb from "../../ui/breadcrumb.svelte";
</script>

<svelte:head>
  <title>ログイン - weblog.yamanoku.net</title>
</svelte:head>

<Breadcrumb
  items={[
    { href: "/", label: "トップ" },
    { href: "/login", label: "ログイン", current: true },
  ]}
/>

<h2 class="dads-heading" data-size="32">ページ作成・編集</h2>

<nav class="login-nav">
  <Link class="dads-button" data-size="lg" data-type="outline" href="/new">新規</Link>
  <Link class="dads-button" data-size="lg" data-type="outline" href="/edit">編集</Link>
</nav>

<style>
  .login-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
  }
</style>
