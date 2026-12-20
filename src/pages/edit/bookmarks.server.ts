import { defineHandler } from "void";
import { editListView } from "../../domain/edit-list-page.ts";
import { editArticleDatabase } from "../../store/edit-article.ts";
import { listBookmarksForEdit } from "../../store/edit-bookmark.ts";

export const loader = defineHandler(async (c) => ({
  category: "bookmarks",
  ...editListView(
    "/edit/bookmarks",
    await listBookmarksForEdit(editArticleDatabase()),
    c.req.query("page"),
  ),
}));
