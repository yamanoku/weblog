<script lang="ts">
  import { Link } from "@void/svelte";

  let {
    id,
    heading,
    empty,
    rows,
    deleteAction = "",
    deleteName = "",
    showEdit = true,
    page = 1,
    pages = 0,
    previousHref = null,
    nextHref = null,
    firstHref = null,
  }: {
    id: string;
    heading: string;
    empty: string;
    rows: { id: string; label: string; editHref: string; publicHref: string | null }[];
    deleteAction?: string;
    deleteName?: string;
    showEdit?: boolean;
    page?: number;
    pages?: number;
    previousHref?: string | null;
    nextHref?: string | null;
    firstHref?: string | null;
  } = $props();

  const headingId = $derived(`${id}-heading`);
</script>

<div>
  <div class="dads-heading" data-size="24">
    <h2 class="dads-heading__heading" id={headingId}>{heading}</h2>
  </div>
  {#if rows.length === 0 && !firstHref}
    <p>{empty}</p>
  {:else if rows.length > 0}
    <div class="edit-list" tabindex="0" role="region" aria-labelledby={headingId}>
      <table>
        <thead>
          <tr>
            <th>ページタイトル・内容</th>
            <th>移動</th>
            {#if showEdit}<th>編集</th>{/if}
            <th>削除</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row (row.id)}
            <tr>
              <th scope="row">{row.label}</th>
              <td class:is-empty={!row.publicHref}>
                {#if row.publicHref}
                  <Link
                    class="dads-button"
                    data-size="md"
                    data-type="solid-fill"
                    href={row.publicHref}
                  >
                    移動
                  </Link>
                {/if}
              </td>
              {#if showEdit}
                <td>
                  <Link class="dads-button" data-size="md" data-type="outline" href={row.editHref}>
                    編集
                  </Link>
                </td>
              {/if}
              <td class="delete-cell">
                {#if deleteAction && deleteName}
                  <form method="post" action={deleteAction}>
                    <input type="hidden" name={deleteName} value={row.id} />
                    <button class="dads-button" data-size="md" data-type="outline" type="submit">
                      削除
                    </button>
                  </form>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
  {#if firstHref}
    <p><Link class="dads-link" href={firstHref}>最初のページ</Link></p>
  {/if}
  {#if pages > 1}
    <nav class="edit-pages" aria-label="ページ">
      {#if previousHref}<Link class="dads-link" href={previousHref}>前へ</Link>{/if}
      <span>{page} / {pages}</span>
      {#if nextHref}<Link class="dads-link" href={nextHref}>次へ</Link>{/if}
    </nav>
  {/if}
</div>

<style>
  .edit-list {
    overflow: auto;
    max-inline-size: 100%;
    container-type: inline-size;
  }

  table {
    border-collapse: separate;
    border-spacing: 0;
    inline-size: 100%;
    --label-2: "移動";
    --label-3: "編集";
    --label-4: "削除";
  }

  th,
  td {
    padding: 0.5rem;
    text-align: start;
    vertical-align: middle;
    border-block-end: 1px solid var(--color-neutral-solid-gray-200);
  }

  thead th {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    background: canvas;
  }

  tbody th {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    background: canvas;
    font-weight: 400;
  }

  @container (width < 600px) {
    table,
    thead,
    tbody,
    tr,
    th,
    td {
      display: block;
    }

    thead {
      display: none;
    }

    tr {
      margin-block-end: 1rem;
      border: 1px solid var(--color-neutral-solid-gray-200);
    }

    tbody th {
      position: sticky;
      inset-block-start: 0;
      z-index: 2;
      font-weight: 700;
    }

    td:nth-child(2)::before {
      content: var(--label-2) ": ";
    }

    td:nth-child(3)::before {
      content: var(--label-3) ": ";
    }

    td.delete-cell::before {
      content: var(--label-4) ": ";
    }

    td.is-empty {
      display: none;
    }
  }

  .edit-pages {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem;
    margin-block-start: 1rem;
  }
</style>
