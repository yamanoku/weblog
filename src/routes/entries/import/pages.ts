import { defineHandler } from "void";
import { postImportPage } from "../../../http/cosense-import.ts";

export const POST = defineHandler((c) => postImportPage(c.req));
