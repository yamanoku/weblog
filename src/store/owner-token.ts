import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { eq, sql } from "void/db";
import { ownerToken } from "../db/schema.ts";
import { runBatch } from "./write-batch.ts";

export type TokenDatabase = BetterSQLite3Database;

const encoder = new TextEncoder();

async function digestBytes(token: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return new Uint8Array(digest);
}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

// Equal lengths are compared in full. A length mismatch is not a content compare.
function sameText(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    const leftByte = a[index] ?? 0;
    const rightByte = b[index] ?? 0;
    diff |= leftByte ^ rightByte;
  }
  return diff === 0;
}

// The stored value is the SHA-256 of the token string, as hex or base64url.
export async function tokenMatches(stored: string, token: string): Promise<boolean> {
  const bytes = await digestBytes(token);
  const candidates = [hex(bytes), base64Url(bytes)];
  let matched = false;
  for (const candidate of candidates) {
    if (candidate.length === stored.length && sameText(candidate, stored)) matched = true;
  }
  return matched;
}

export async function issueOwnerToken(database: TokenDatabase, now = new Date()): Promise<string> {
  const token = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = hex(await digestBytes(token));
  const issuedAt = now.toISOString();
  const rows = await database.select({ hash: ownerToken.hash }).from(ownerToken);
  const statements: object[] = [];
  if (rows.length === 0) {
    statements.push(database.insert(ownerToken).values({ hash, issuedAt }));
  } else {
    const seen = new Set<string>();
    for (const row of rows) {
      if (seen.has(row.hash)) continue;
      seen.add(row.hash);
      statements.push(
        database.update(ownerToken).set({ hash, issuedAt }).where(eq(ownerToken.hash, row.hash)),
      );
    }
    if (rows.length > 1) {
      statements.push(
        database.run(
          sql`delete from owner_token where rowid not in (select min(rowid) from owner_token)`,
        ),
      );
    }
  }
  await runBatch(database, statements);
  return token;
}
