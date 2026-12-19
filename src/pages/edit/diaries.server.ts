import { defineHandler } from "void";
import { editArticleDatabase, listDiariesForEdit } from "../../store/edit-article.ts";
export const loader = defineHandler(async () => ({
  category: "diaries",
  items: await listDiariesForEdit(editArticleDatabase()),
}));
