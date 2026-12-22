import { defineHandler } from "void";
import { publicLink, requestHostRole } from "../../domain/hosts.ts";
import { editListView } from "../../domain/edit-list-page.ts";
import { editArticleDatabase, listDiariesForEdit } from "../../store/edit-article.ts";

export const loader = defineHandler(async (c) => ({
  category: "diaries",
  publicBase: publicLink(
    "",
    requestHostRole(c.req.header("x-forwarded-host") ?? c.req.header("host")),
  ),
  ...editListView(
    "/edit/diaries",
    await listDiariesForEdit(editArticleDatabase()),
    c.req.query("page"),
  ),
}));
