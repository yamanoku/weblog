import { defineHandler } from "void";
import { deleteOwnerEntry, getOwnerEntry, replaceOwnerEntry } from "../../http/entries.ts";
export const GET = defineHandler((c) => getOwnerEntry(c.req, c.req.param("id") ?? ""));
export const PUT = defineHandler((c) => replaceOwnerEntry(c.req, c.req.param("id") ?? ""));
export const DELETE = defineHandler((c) => deleteOwnerEntry(c.req, c.req.param("id") ?? ""));
