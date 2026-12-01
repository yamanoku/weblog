import { defineHandler } from "void";
import { postReissueToken } from "../http/owner-token.ts";

export const POST = defineHandler((c) => postReissueToken(c.req));
