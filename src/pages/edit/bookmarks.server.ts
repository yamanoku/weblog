import { defineHandler } from "void";
import { editArticleDatabase } from "../../store/edit-article.ts";
import { listBookmarksForEdit } from "../../store/edit-bookmark.ts";
export const loader = defineHandler(async () => ({
  category: "bookmarks",
  items: await listBookmarksForEdit(editArticleDatabase()),
}));
