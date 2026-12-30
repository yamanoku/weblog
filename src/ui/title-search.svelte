<script lang="ts">
  import { Link, useNavigation, usePageQuery } from "@void/svelte";
  import {
    agentSearchEmptyResult,
    agentSearchOpensList,
    agentSearchParamDescription,
    agentSearchToolDescription,
    agentSearchToolName,
  } from "../domain/agent-search.ts";
  import { titleSearchTerm } from "../domain/title-search-term.ts";
  import type { TitleSearchItem } from "../domain/title-search.ts";
  import { useReading } from "./reading.ts";

  let { agentTool = false } = $props();

  const pageQuery = usePageQuery();
  const navigation = useNavigation();
  const readingFace = useReading();
  const reading = $derived(readingFace.current);
  let term = $state<string | null>(null);
  let seenPath = "";
  let items = $state<TitleSearchItem[]>([]);
  let active = $state(-1);
  let suggestTimer: ReturnType<typeof setTimeout> | undefined;
  let suggestRequest: AbortController | undefined;

  const shown = $derived(term ?? queryText(pageQuery.q));

  $effect(() => {
    const path = navigation.location?.pathname ?? "";
    if (path === seenPath) return;
    seenPath = path;
    items = [];
    active = -1;
  });

  function queryText(value: unknown): string {
    if (typeof value === "string") return value;
    if (Array.isArray(value) && typeof value[0] === "string") return value[0];
    return "";
  }

  function clearSuggestions() {
    suggestRequest?.abort();
    items = [];
    active = -1;
  }

  function scheduleSuggest(value: string) {
    if (suggestTimer) clearTimeout(suggestTimer);
    suggestRequest?.abort();
    if (titleSearchTerm(value) == null) {
      clearSuggestions();
      return;
    }
    suggestTimer = setTimeout(() => {
      const request = new AbortController();
      suggestRequest = request;
      void loadSuggestions(value, request);
    }, 300);
  }

  async function loadSuggestions(value: string, request: AbortController) {
    const fragment = titleSearchTerm(value);
    if (fragment == null) {
      clearSuggestions();
      return;
    }
    try {
      const response = await fetch(`/search/suggest?q=${encodeURIComponent(fragment)}`, {
        signal: request.signal,
        headers: { accept: "application/json" },
      });
      if (!response.ok) {
        items = [];
        active = -1;
        return;
      }
      const body = (await response.json()) as { items?: TitleSearchItem[] };
      if (request.signal.aborted) return;
      items = Array.isArray(body.items) ? body.items : [];
      active = -1;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      items = [];
      active = -1;
    }
  }

  function onInput(event: Event) {
    const value = (event.currentTarget as HTMLInputElement).value;
    term = value;
    scheduleSuggest(value);
  }

  function abortSuggestions() {
    if (suggestTimer) clearTimeout(suggestTimer);
    suggestTimer = undefined;
    suggestRequest?.abort();
    suggestRequest = undefined;
  }

  function submittedFragment(event: SubmitEvent): string {
    const form = event.currentTarget;
    if (form instanceof HTMLFormElement) {
      const field = form.elements.namedItem("q");
      if (field instanceof HTMLInputElement) return field.value;
    }
    return shown;
  }

  function onSubmit(event: SubmitEvent) {
    abortSuggestions();
    if (agentSearchOpensList(submittedFragment(event))) return;
    event.preventDefault();
    const agentSubmit = event as SubmitEvent & {
      agentInvoked?: boolean;
      respondWith?: (result: Promise<string>) => void;
    };
    if (agentSubmit.agentInvoked !== true) return;
    agentSubmit.respondWith?.(Promise.resolve(agentSearchEmptyResult));
  }

  function composing(event: KeyboardEvent): boolean {
    return event.isComposing || event.keyCode === 229;
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      if (composing(event)) return;
      const option = document.getElementById(`title-search-option-${active}`);
      if (option instanceof HTMLAnchorElement) option.click();
      return;
    }
    if (composing(event)) return;
    if (event.key === "Escape") {
      clearSuggestions();
      return;
    }
    if (items.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      active = active >= items.length - 1 ? 0 : active + 1;
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      active = active <= 0 ? items.length - 1 : active - 1;
    }
  }
</script>

<search class="site-search">
  <form
    class={reading ? "search-form" : "dads-search-box"}
    data-size={reading ? undefined : "sm"}
    action="/search"
    method="get"
    toolname={agentTool ? agentSearchToolName : undefined}
    tooldescription={agentTool ? agentSearchToolDescription : undefined}
    toolautosubmit={agentTool ? true : undefined}
    onsubmit={onSubmit}
  >
    <div class={reading ? "search-form__fields" : "dads-search-box__fields"}>
      <div class={reading ? "search-form__input" : "dads-search-box__input"}>
        <label class={reading ? "visually-hidden" : "dads-u-visually-hidden"} for="title-search"
          >検索</label
        >
        <button class="site-search-icon" type="submit">
          <span class={reading ? "visually-hidden" : "dads-u-visually-hidden"}>検索</span>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="m21 20.5-6-6a7.4 7.4 0 0 0 1.9-5A7.4 7.4 0 0 0 9.5 2 7.5 7.5 0 1 0 14 15.5l6 6 1-1ZM3.5 9.5a6 6 0 0 1 6-6 6 6 0 0 1 6 6 6 6 0 0 1-6 6 6 6 0 0 1-6-6Z"
              fill="currentcolor"
            />
          </svg>
        </button>
        <input
          id="title-search"
          type="search"
          name="q"
          value={shown}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={items.length > 0}
          aria-controls={items.length > 0 ? "title-search-list" : undefined}
          aria-activedescendant={active >= 0 ? `title-search-option-${active}` : undefined}
          toolparamdescription={agentTool ? agentSearchParamDescription : undefined}
          enterkeyhint="search"
          autocorrect="off"
          autocapitalize="none"
          spellcheck="false"
          autocomplete="off"
          oninput={onInput}
          onkeydown={onKeydown}
        />
      </div>
    </div>
  </form>
  {#if items.length > 0}
    <ul
      id="title-search-list"
      class={reading ? "site-suggest" : "dads-list site-suggest"}
      role="listbox"
      data-spacing={reading ? undefined : "4"}
    >
      {#each items as item, index (item.href)}
        <Link
          id="title-search-option-{index}"
          class={reading ? undefined : "dads-link"}
          role="option"
          href={item.href}
          aria-selected={index === active}
        >
          {item.title}
        </Link>
      {/each}
    </ul>
  {/if}
</search>
