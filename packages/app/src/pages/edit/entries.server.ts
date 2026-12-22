import { defineHandler } from "void";
import { publicLink, requestHostRole } from "../../domain/hosts.ts";
import { editListView } from "../../domain/edit-list-page.ts";
import { editArticleDatabase, listArticlesForEdit } from "../../store/edit-article.ts";

export const loader = defineHandler(async (c) => ({
  category: "entries",
  publicBase: publicLink(
    "",
    requestHostRole(c.req.header("x-forwarded-host") ?? c.req.header("host")),
  ),
  ...editListView(
    "/edit/entries",
    await listArticlesForEdit(editArticleDatabase()),
    c.req.query("page"),
  ),
}));
