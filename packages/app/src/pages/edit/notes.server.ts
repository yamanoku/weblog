import { defineHandler } from "void";
import { publicLink, requestHostRole } from "../../domain/hosts.ts";
import { editListView } from "../../domain/edit-list-page.ts";
import { editArticleDatabase } from "../../store/edit-article.ts";
import { listNotesForEdit } from "../../store/edit-note.ts";

export const loader = defineHandler(async (c) => ({
  category: "notes",
  publicBase: publicLink(
    "",
    requestHostRole(c.req.header("x-forwarded-host") ?? c.req.header("host")),
  ),
  ...editListView(
    "/edit/notes",
    await listNotesForEdit(editArticleDatabase()),
    c.req.query("page"),
  ),
}));
