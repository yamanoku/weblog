import assert from "node:assert/strict";
import { test } from "vitest";
import { runBatch } from "../store/write-batch.ts";

test("runBatch sends every statement in one batch call", async () => {
  const seen: object[][] = [];
  const database = {
    batch: async (queries: object[]) => {
      seen.push(queries);
    },
  };
  const first = {};
  const second = {};
  await runBatch(database as never, [first, second]);
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0], [first, second]);
});

test("runBatch without batch runs statements in order", async () => {
  const order: string[] = [];
  await runBatch({} as never, [
    Promise.resolve().then(() => {
      order.push("a");
    }),
    Promise.resolve().then(() => {
      order.push("b");
    }),
  ]);
  assert.deepEqual(order, ["a", "b"]);
});
