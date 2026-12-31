import { sql } from "./db";

export type UserPrefs = {
  roleTrack?: string;
  paperSize?: "a4" | "letter" | "auto";
  trueGaps?: string[];
};

export async function getPrefs(owner: string): Promise<UserPrefs> {
  const rows = await sql<{ data: UserPrefs }>("select data from user_prefs where owner_sub = $1", [owner]);
  return rows[0]?.data ?? {};
}

export async function savePrefs(owner: string, patch: UserPrefs): Promise<UserPrefs> {
  const current = await getPrefs(owner);
  const next = { ...current, ...patch };
  await sql(
    `insert into user_prefs (owner_sub, data, updated_at)
     values ($1, $2::jsonb, now())
     on conflict (owner_sub) do update set data = excluded.data, updated_at = now()`,
    [owner, JSON.stringify(next)],
  );
  return next;
}
