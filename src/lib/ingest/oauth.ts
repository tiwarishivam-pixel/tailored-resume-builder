import { randomBytes } from "node:crypto";
import { requireViewer } from "../auth";
import { sql } from "../db";

export function oauthConfigured(idEnv: string, secretEnv: string): boolean {
  return Boolean(process.env[idEnv]?.trim() && process.env[secretEnv]?.trim());
}

export async function createOauthState(owner: string, connector: string): Promise<string> {
  const state = randomBytes(16).toString("hex");
  await sql(
    `insert into app_secrets (name, value) values ($1, $2)
     on conflict (name) do update set value = excluded.value`,
    [`oauth:${connector}:${state}`, `${owner}|${Date.now()}`],
  );
  return state;
}

export async function consumeOauthState(connector: string, state: string): Promise<string | null> {
  const rows = await sql<{ value: string }>("select value from app_secrets where name = $1", [
    `oauth:${connector}:${state}`,
  ]);
  await sql("delete from app_secrets where name = $1", [`oauth:${connector}:${state}`]);
  const value = rows[0]?.value;
  if (!value) return null;
  const [owner, created] = value.split("|");
  if (!owner || Date.now() - Number(created) > 15 * 60 * 1000) return null;
  return owner;
}

export async function requireOauthOwner(request: Request, connector: string, state: string): Promise<string | null> {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return null;
  const owner = await consumeOauthState(connector, state);
  if (!owner || owner !== viewer.sub) return null;
  return owner;
}

export function originOf(request: Request): string {
  return new URL(request.url).origin;
}
