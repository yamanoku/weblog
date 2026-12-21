import { defineHandler } from "void";
import { postImportFinish } from "../../../http/cosense-import.ts";

export const POST = defineHandler((c) => postImportFinish(c.req));
