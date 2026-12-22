import { defineHandler } from "void";
import { publicLink, requestHostRole } from "../../domain/hosts.ts";
import { editListView } from "../../domain/edit-list-page.ts";
import { editArticleDatabase } from "../../store/edit-article.ts";
import { listBookmarksForEdit } from "../../store/edit-bookmark.ts";

export const loader = defineHandler(async (c) => ({
  category: "bookmarks",
  publicBase: publicLink(
    "",
    requestHostRole(c.req.header("x-forwarded-host") ?? c.req.header("host")),
  ),
  ...editListView(
    "/edit/bookmarks",
    await listBookmarksForEdit(editArticleDatabase()),
    c.req.query("page"),
  ),
}));
