<script lang="ts">
  import Breadcrumb from "./breadcrumb.svelte";
  import EditJump from "./edit-jump.svelte";

  let { category, items = [] } = $props();
  const settings = {
    diaries: { heading: "Diaries", empty: "No diaries yet.", deleteAction: "?deleteDiary", deleteName: "diaryId" },
    entries: { heading: "Entries", empty: "No entries yet.", deleteAction: "?deleteArticle", deleteName: "articleId" },
    bookmarks: { heading: "Bookmarks", empty: "No bookmarks yet.", deleteAction: "?deleteBookmark", deleteName: "bookmarkId" },
    notes: { heading: "Notes", empty: "No notes yet.", deleteAction: "?deleteNote", deleteName: "noteId" },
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
    if (category === "bookmarks") return `${clip(name)} ${clip(item.bookmarkUrl)} (${item.visibility})`;
    return `${clip(name)} (${item.visibility})`;
  }
</script>

<svelte:head><title>{current.heading} - weblog.yamanoku.net</title></svelte:head>
<Breadcrumb items={[
  { href: "/", label: "トップ" },
  { href: "/edit", label: "編集" },
  { href: `/edit/${category}`, label: current.heading, current: true },
]} />
<EditJump
  id={`edit-${category}`}
  heading={current.heading}
  empty={current.empty}
  items={items.map((item: any) => ({ id: item.id, label: label(item) }))}
  path={(id: string) => category === "notes" ? `/e/${id}` : `/edit/${id}`}
  editPath={(id: string) => category === "notes" ? `/e/${id}` : `/edit/${id}`}
  publicPath={(id: string) => {
    const item = items.find((entry: any) => entry.id === id);
    if (!item || item.visibility !== "public") return null;
    if (category === "notes" || !item.viewPath) return `/e/${id}`;
    return `/${encodeURIComponent(item.viewPath)}`;
  }}
  deleteAction={current.deleteAction}
  deleteName={current.deleteName}
/>
