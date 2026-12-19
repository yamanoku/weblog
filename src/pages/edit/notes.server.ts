import { defineHandler } from "void";
import { editArticleDatabase } from "../../store/edit-article.ts";
import { listNotesForEdit } from "../../store/edit-note.ts";
export const loader = defineHandler(async () => ({
  category: "notes",
  items: await listNotesForEdit(editArticleDatabase()),
}));
