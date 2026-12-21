import { defineHandler } from "void";
import { postImportPlan } from "../../../http/cosense-import.ts";

export const POST = defineHandler((c) => postImportPlan(c.req));
