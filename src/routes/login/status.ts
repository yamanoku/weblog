import { defineHandler } from "void";
import { verifiedOwner } from "../../middleware/01.access.ts";

export const GET = defineHandler(async (c) => {
  const owner = await verifiedOwner(c);
  return new Response(JSON.stringify({ owner }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
      vary: "Cookie",
    },
  });
});
