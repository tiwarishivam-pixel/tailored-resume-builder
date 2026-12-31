import { sql } from "../db";
import { hashToken, randomToken } from "./tokens";

export async function issueToken(identifier: string, purpose: string, ttlMs: number): Promise<string> {
  const token = randomToken();
  await sql("delete from verification_tokens where identifier = $1 and purpose = $2", [identifier, purpose]);
  await sql(
    `insert into verification_tokens (identifier, token_hash, purpose, expires)
     values ($1, $2, $3, $4)`,
    [identifier, hashToken(token), purpose, new Date(Date.now() + ttlMs).toISOString()],
  );
  return token;
}

export async function consumeToken(identifier: string, purpose: string, token: string): Promise<boolean> {
  const rows = await sql<{ expires: string; used_at: string | null }>(
    `select expires, used_at from verification_tokens
     where identifier = $1 and purpose = $2 and token_hash = $3`,
    [identifier, purpose, hashToken(token)],
  );
  const row = rows[0];
  if (!row || row.used_at || new Date(row.expires).getTime() < Date.now()) return false;
  await sql(
    `update verification_tokens set used_at = now()
     where identifier = $1 and purpose = $2 and token_hash = $3`,
    [identifier, purpose, hashToken(token)],
  );
  return true;
}
