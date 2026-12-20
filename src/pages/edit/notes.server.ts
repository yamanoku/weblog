import { defineHandler } from "void";
import { editListView } from "../../domain/edit-list-page.ts";
import { editArticleDatabase } from "../../store/edit-article.ts";
import { listNotesForEdit } from "../../store/edit-note.ts";

export const loader = defineHandler(async (c) => ({
  category: "notes",
  ...editListView(
    "/edit/notes",
    await listNotesForEdit(editArticleDatabase()),
    c.req.query("page"),
  ),
}));
