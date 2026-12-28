import assert from "node:assert/strict";
import { test } from "vitest";
import {
  editListHref,
  editListPage,
  editListPageSize,
  editListView,
} from "../domain/edit-list-page.ts";

test("an edit list page is ten rows and keeps the first page free of a query", () => {
  assert.equal(editListPageSize, 10);
  assert.equal(editListPage(undefined), 1);
  assert.equal(editListPage(""), 1);
  assert.equal(editListPage("0"), 1);
  assert.equal(editListPage("2a"), 1);
  assert.equal(editListPage("2"), 2);
  assert.equal(editListHref("/edit/entries", 1), "/edit/entries");
  assert.equal(editListHref("/edit/entries", 2), "/edit/entries?page=2");

  const items = Array.from({ length: 11 }, (_, index) => index);
  const first = editListView("/edit/entries", items, null);
  assert.deepEqual(first.items, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(first.pages, 2);
  assert.equal(first.previousHref, null);
  assert.equal(first.nextHref, "/edit/entries?page=2");

  const second = editListView("/edit/entries", items, "2");
  assert.deepEqual(second.items, [10]);
  assert.equal(second.previousHref, "/edit/entries");
  assert.equal(second.nextHref, null);

  const past = editListView("/edit/diaries", items, "9");
  assert.deepEqual(past.items, []);
  assert.equal(past.firstHref, "/edit/diaries");

  const short = editListView("/edit/bookmarks", items.slice(0, 10), "1");
  assert.equal(short.pages, 1);
  assert.equal(short.nextHref, null);
  assert.equal(short.previousHref, null);
});
