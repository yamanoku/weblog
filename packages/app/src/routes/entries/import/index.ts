import { defineHandler } from "void";
import { getImportWalk } from "../../../http/cosense-import.ts";

export const GET = defineHandler((c) => getImportWalk(c.req));
