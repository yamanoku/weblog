import { defineHandler } from "void";
import { tokyoDateTitle } from "../../domain/tokyo-date.ts";

export const loader = defineHandler(async (c) => {
  const title = c.req.query("title");
  const url = c.req.query("url");
  const named = typeof title === "string" ? title : "";
  const bookmarkUrl = typeof url === "string" ? url.trim() : "";
  return {
    presetTitle: bookmarkUrl === "" ? named : "",
    diaryTitle: tokyoDateTitle(),
    presetBookmarkTitle: bookmarkUrl === "" ? "" : named,
    presetBookmarkUrl: bookmarkUrl,
  };
});
