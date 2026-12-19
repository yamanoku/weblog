import { defineHandler } from "void";
import { editArticleDatabase, listArticlesForEdit } from "../../store/edit-article.ts";
export const loader = defineHandler(async () => ({
  category: "entries",
  items: await listArticlesForEdit(editArticleDatabase()),
}));
