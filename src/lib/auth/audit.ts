import { sql } from "../db";
import { newId } from "./tokens";

export async function writeAudit(input: {
  userId: string;
  kind: string;
  detail?: string;
  ip?: string;
  userAgent?: string;
}): Promise<void> {
  await sql(
    `insert into audit_events (id, user_id, kind, detail, ip, user_agent)
     values ($1, $2, $3, $4, $5, $6)`,
    [newId("aud"), input.userId, input.kind, input.detail ?? "", input.ip ?? "", input.userAgent ?? ""],
  );
}

export async function listAudit(userId: string) {
  return sql<{ id: string; kind: string; detail: string; ip: string; user_agent: string; created_at: string }>(
    `select id, kind, detail, ip, user_agent, created_at
     from audit_events where user_id = $1 order by created_at desc limit 50`,
    [userId],
  );
}
