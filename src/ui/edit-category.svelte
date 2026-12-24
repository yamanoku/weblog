<script lang="ts">
  import Breadcrumb from "./breadcrumb.svelte";
  import EditList from "./edit-list.svelte";

  let {
    category,
    items = [],
    page = 1,
    pages = 0,
    previousHref = null,
    nextHref = null,
    firstHref = null,
    publicBase = "",
  } = $props();
  const settings = {
    diaries: {
      heading: "Diaries",
      empty: "No diaries yet.",
      deleteAction: "/edit?deleteDiary",
      deleteName: "diaryId",
    },
    entries: {
      heading: "Entries",
      empty: "No entries yet.",
      deleteAction: "/edit?deleteArticle",
      deleteName: "articleId",
    },
    bookmarks: {
      heading: "Bookmarks",
      empty: "No bookmarks yet.",
      deleteAction: "/edit?deleteBookmark",
      deleteName: "bookmarkId",
    },
    notes: {
      heading: "Notes",
      empty: "No notes yet.",
      deleteAction: "/edit?deleteNote",
      deleteName: "noteId",
    },
  } as const;
  const current = $derived(settings[category as keyof typeof settings]);
  const optionLimit = 80;
  function clip(text: string) {
    const chars = Array.from(text);
    return chars.length <= optionLimit ? text : `${chars.slice(0, optionLimit).join("")}…`;
  }
  function label(item: any) {
    if (category === "notes") {
      const body = item.body.replace(/\s+/g, " ").trim() || (item.imageHref ? "画像" : item.id);
      return `${clip(body)} (${item.visibility})`;
    }
    const name = item.title.trim() || item.id;
    if (category === "bookmarks")
      return `${clip(name)} ${clip(item.bookmarkUrl)} (${item.visibility})`;
    return `${clip(name)} (${item.visibility})`;
  }
  function editHref(item: any) {
    return category === "notes" ? `/e/${item.id}` : `/edit/${item.id}`;
  }
  function publicHref(item: any) {
    if (item.visibility !== "public") return null;
    const path =
      category === "notes" || !item.viewPath
        ? `/e/${item.id}`
        : `/${encodeURIComponent(item.viewPath)}`;
    return `${publicBase}${path}`;
  }
</script>

<svelte:head>
  <title>{current.heading} - weblog.yamanoku.net</title>
</svelte:head>
<Breadcrumb
  items={[
    { href: "/", label: "トップ" },
    { href: "/edit", label: "編集" },
    { href: `/edit/${category}`, label: current.heading, current: true },
  ]}
/>
<EditList
  id={`edit-${category}`}
  heading={current.heading}
  empty={current.empty}
  rows={items.map((item: any) => ({
    id: item.id,
    label: label(item),
    editHref: editHref(item),
    publicHref: publicHref(item),
  }))}
  deleteAction={current.deleteAction}
  deleteName={current.deleteName}
  showEdit={category !== "notes"}
  {page}
  {pages}
  {previousHref}
  {nextHref}
  {firstHref}
/>
