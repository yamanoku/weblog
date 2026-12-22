<script lang="ts">
  import { Link } from "@void/svelte";
  import Breadcrumb from "../../ui/breadcrumb.svelte";
</script>

<svelte:head>
  <title>マイページ - weblog.yamanoku.net</title>
</svelte:head>

<Breadcrumb
  items={[
    { href: "/", label: "トップ" },
    { href: "/mypage", label: "マイページ", current: true },
  ]}
/>

<h2 class="dads-heading" data-size="32">ページ作成・編集</h2>

<nav class="login-nav">
  <Link class="dads-button" data-size="lg" data-type="outline" href="/new">新規</Link>
  <Link class="dads-button" data-size="lg" data-type="outline" href="/edit">編集</Link>
</nav>

<form class="cli-token" method="post" action="/edit/tokens" aria-labelledby="cli-token-heading">
  <h2 id="cli-token-heading" class="dads-heading" data-size="32">CLI トークン</h2>
  <button class="dads-button" data-size="md" data-type="solid-fill" type="submit">
    CLI トークンを発行
  </button>
</form>

<style>
  .login-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
  }

  .cli-token {
    margin-top: 2rem;
  }
</style>
