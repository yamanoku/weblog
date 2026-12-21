import { defineHandler } from "void";
import { createOwnerEntry, listOwnerEntries } from "../../http/entries.ts";
export const GET = defineHandler((c) => listOwnerEntries(c.req));
export const POST = defineHandler((c) => createOwnerEntry(c.req));
