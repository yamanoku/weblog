import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

type BatchPrepared = {
  stmt?: { bind: (...params: unknown[]) => unknown };
  getQuery: () => { sql: string; params: unknown[] };
  mapResult: (result: unknown, fromBatch: boolean) => unknown;
};

type BatchDatabase = BetterSQLite3Database & {
  batch?: (queries: readonly object[]) => Promise<unknown>;
  session?: {
    prepareQuery?: (
      query: { sql: string; params: unknown[] },
      fields: undefined,
      method: "run",
      arrayMode: false,
    ) => BatchPrepared;
  };
};

// D1's batch calls prepared.stmt.bind. db.run() is a raw query with getQuery and no stmt.
export function prepareBatchStatements(
  database: BetterSQLite3Database,
  statements: readonly object[],
): object[] {
  const session = (database as BatchDatabase).session;
  return statements.map((statement) => {
    const raw = statement as { getQuery?: () => { sql: string; params: unknown[] } };
    if (typeof raw.getQuery !== "function" || !session?.prepareQuery) return statement;
    const query = raw.getQuery();
    return { _prepare: () => session.prepareQuery!(query, undefined, "run", false) };
  });
}

export async function runBatch(
  database: BetterSQLite3Database,
  statements: readonly object[],
): Promise<void> {
  if (statements.length === 0) return;
  const batchDb = database as BatchDatabase;
  if (typeof batchDb.batch === "function") {
    await batchDb.batch(prepareBatchStatements(database, statements));
    return;
  }
  for (const statement of statements) await statement;
}
