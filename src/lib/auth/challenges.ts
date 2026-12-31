import { sql } from "../db";
import { newId } from "./tokens";

export async function saveChallenge(input: {
  userId?: string | null;
  kind: string;
  payload: string;
  ttlMs?: number;
}): Promise<string> {
  const id = newId("chg");
  const expires = new Date(Date.now() + (input.ttlMs ?? 10 * 60 * 1000)).toISOString();
  await sql(
    `insert into auth_challenges (id, user_id, kind, payload, expires) values ($1, $2, $3, $4, $5)`,
    [id, input.userId ?? null, input.kind, input.payload, expires],
  );
  return id;
}

export async function takeChallenge(id: string, kind: string): Promise<{ userId: string | null; payload: string } | null> {
  const rows = await sql<{ user_id: string | null; payload: string; expires: string; kind: string }>(
    "select user_id, payload, expires, kind from auth_challenges where id = $1",
    [id],
  );
  await sql("delete from auth_challenges where id = $1", [id]);
  const row = rows[0];
  if (!row || row.kind !== kind || new Date(row.expires).getTime() < Date.now()) return null;
  return { userId: row.user_id, payload: row.payload };
}
