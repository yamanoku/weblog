import { defineHandler } from "void";
import { editListView } from "../../domain/edit-list-page.ts";
import { editArticleDatabase, listDiariesForEdit } from "../../store/edit-article.ts";

export const loader = defineHandler(async (c) => ({
  category: "diaries",
  ...editListView(
    "/edit/diaries",
    await listDiariesForEdit(editArticleDatabase()),
    c.req.query("page"),
  ),
}));
