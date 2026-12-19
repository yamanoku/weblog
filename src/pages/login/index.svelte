<script lang="ts">
  import { Link } from "@void/svelte";
  import Breadcrumb from "../../ui/breadcrumb.svelte";
</script>

<svelte:head>
  <title>ログイン - weblog.yamanoku.net</title>
</svelte:head>

<Breadcrumb items={[
  { href: "/", label: "トップ" },
  { href: "/login", label: "ログイン", current: true },
]} />

<p><Link class="dads-button" data-size="md" data-type="solid-fill" href="/new">新規</Link></p>
<p><Link class="dads-button" data-size="md" data-type="outline" href="/edit">編集</Link></p>
