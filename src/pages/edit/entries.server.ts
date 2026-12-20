import { defineHandler } from "void";
import { editListView } from "../../domain/edit-list-page.ts";
import { editArticleDatabase, listArticlesForEdit } from "../../store/edit-article.ts";

export const loader = defineHandler(async (c) => ({
  category: "entries",
  ...editListView(
    "/edit/entries",
    await listArticlesForEdit(editArticleDatabase()),
    c.req.query("page"),
  ),
}));
