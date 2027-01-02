<script lang="ts">
  import { Form, useForm } from "@void/svelte";
  import { entryClass } from "../../domain/entry-kind-class.ts";
  import EntryImages from "../../ui/entry-images-field.svelte";
  import Breadcrumb from "../../ui/breadcrumb.svelte";

  let { entry, images = [] } = $props();
  const editForm = useForm(`/edit/${entry.id}`, {
    title: entry.title,
    body: entry.body,
    visibility: entry.visibility,
    bookmarkUrl: entry.bookmarkUrl ?? "",
  });
  let bodyArea = $state<HTMLTextAreaElement | null>(null);
  let entryImages = {
    payload: () => [],
    refuse: () => false,
    markStored: () => undefined,
    onPaste: (_event: ClipboardEvent) => undefined,
  };

  const postEdit = editForm.post.bind(editForm);
  editForm.post = async (options) => {
    if (entryImages.refuse()) return;
    await postEdit({
      ...options,
      data: {
        title: editForm.data.title,
        body: editForm.data.body,
        visibility: editForm.data.visibility,
        bookmarkUrl: editForm.data.bookmarkUrl,
        entryImages: entryImages.payload(),
      },
    });
    if (editForm.wasSuccessful) entryImages.markStored();
  };
</script>

<svelte:head>
  <title>{entry.title} - weblog.yamanoku.net</title>
</svelte:head>

<Breadcrumb
  items={[
    { href: "/mypage", label: "マイページ" },
    { href: "/edit", label: "編集" },
    { href: `/edit/${entry.id}`, label: entry.title || entry.id, current: true },
  ]}
/>

<div class="console-heading">
  <h1 id="edit-entry" class="console-heading">Edit {entry.title}</h1>
</div>
<Form
  class={entryClass("form-stack", entry.kind)}
  form={editForm}
  aria-labelledby="edit-entry"
  onpaste={(event) => entryImages.onPaste(event)}
>
  {#if entry.kind === "bookmark"}
    <div class="field">
      <label class="field__label" for="edit-title">Title</label>
      <div class="field__control">
        <span class="field__box">
          <input
            id="edit-title"
            class="field__input"
            name="title"
            type="text"
           
            bind:value={editForm.data.title}
          />
        </span>
      </div>
    </div>
    <div class="field">
      <label class="field__label" for="edit-url">URL</label>
      <div class="field__control">
        <span class="field__box">
          <input
            id="edit-url"
            class="field__input"
            name="bookmarkUrl"
            type="url"
           
            inputmode="url"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            bind:value={editForm.data.bookmarkUrl}
          />
        </span>
      </div>
    </div>
    <div class="field">
      <label class="field__label" for="edit-body">Comment</label>
      <div class="field__control">
        <span class="field__box">
          <textarea
            id="edit-body"
            class="field__input"
            name="body"
            rows="8"
            bind:value={editForm.data.body}
            bind:this={bodyArea}
          ></textarea>
        </span>
      </div>
    </div>
  {:else}
    <div class="field">
      <label class="field__label" for="edit-title">Title</label>
      <div class="field__control">
        <span class="field__box">
          <input
            id="edit-title"
            class="field__input"
            name="title"
            type="text"
           
            bind:value={editForm.data.title}
          />
        </span>
      </div>
    </div>
    <div class="field">
      <label class="field__label" for="edit-body">Markdown</label>
      <div class="field__control">
        <span class="field__box">
          <textarea
            id="edit-body"
            class="field__input"
            name="body"
            rows="16"
            bind:value={editForm.data.body}
            bind:this={bodyArea}
          ></textarea>
        </span>
      </div>
    </div>
  {/if}
  <EntryImages
    initial={images}
    inputId="entry-image"
    shareImage={entry.kind === "article"}
    getBody={() => editForm.data.body}
    setBody={(value) => (editForm.data.body = value)}
    getTextarea={() => bodyArea}
    register={(api) => (entryImages = api)}
    serverCode={editForm.errors.entryImages ?? ""}
  />
  {#if entry.kind !== "page"}
    <div class="field">
      <label class="field__label" for="edit-visibility">Visibility</label>
      <div class="field__control">
        <span class="field__box">
          <span class="field__select">
            <select
              id="edit-visibility"
              class="field__input"
              name="visibility"
             
              bind:value={editForm.data.visibility}
            >
              <option value="draft">Draft</option>
              <option value="public">Public</option>
            </select>
            <svg
              class="field__chevron"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12 17L3 8L4 7L12 15L20 7L21 8L12 17Z" fill="currentcolor" />
            </svg>
          </span>
        </span>
      </div>
    </div>
  {/if}
  <button
    class="console-button"
   
    data-variant="primary"
    type="submit"
    disabled={editForm.pending}
  >
    {entry.kind === "bookmark"
      ? "Save bookmark"
      : entry.kind === "page"
        ? "Save page"
        : entry.kind === "diary"
          ? "Save diary"
          : "Save article"}
  </button>
</Form>
