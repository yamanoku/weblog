import { defineHandler } from "void";
import { loginStatusHeaders } from "../../domain/hosts.ts";
import { verifiedOwner } from "../../middleware/01.access.ts";

export const GET = defineHandler(async (c) => {
  const owner = await verifiedOwner(c);
  return new Response(JSON.stringify({ owner }), {
    headers: loginStatusHeaders(c.req.header("origin")),
  });
});
