import { defineHandler } from "void";
import { postEditToken } from "../../http/owner-token.ts";

// Access on /edit/* already refused an unverified browser session.
export const POST = defineHandler(() => postEditToken());
