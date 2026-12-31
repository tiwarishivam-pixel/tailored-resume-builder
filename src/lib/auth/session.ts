import { createHash } from "node:crypto";
import { sql } from "../db";
import { sendMail } from "./mail";
import { clientAgent, clientIp, deviceLabel, readCookie } from "./request";
import { SESSION_COOKIE } from "./csrf";
import { hashToken, newId, randomToken } from "./tokens";
import { getUserById, type UserRecord } from "./users";
import { writeAudit } from "./audit";

export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 14;

export type SessionRecord = {
  id: string;
  userId: string;
  expires: string;
  userAgent: string;
  ip: string;
  deviceLabel: string;
  twoFactorOk: boolean;
  createdAt: string;
  lastSeenAt: string;
};

function mapSession(row: Record<string, unknown>): SessionRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    expires: String(row.expires),
    userAgent: String(row.user_agent ?? ""),
    ip: String(row.ip ?? ""),
    deviceLabel: String(row.device_label ?? ""),
    twoFactorOk: Boolean(row.two_factor_ok),
    createdAt: String(row.created_at),
    lastSeenAt: String(row.last_seen_at),
  };
}

export async function createSession(input: {
  user: UserRecord;
  request: Request;
  twoFactorOk: boolean;
  rotateFrom?: string;
}): Promise<{ token: string; session: SessionRecord }> {
  if (input.rotateFrom) {
    await sql("delete from sessions where session_token_hash = $1", [hashToken(input.rotateFrom)]);
  }
  const token = randomToken();
  const id = newId("ses");
  const expires = new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000).toISOString();
  const userAgent = clientAgent(input.request);
  const ip = clientIp(input.request);
  await sql(
    `insert into sessions (id, session_token_hash, user_id, expires, user_agent, ip, device_label, two_factor_ok)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, hashToken(token), input.user.id, expires, userAgent, ip, deviceLabel(userAgent), input.twoFactorOk],
  );
  const fingerprint = createHash("sha256").update(`${userAgent}|${ip}`).digest("hex");
  const known = await sql("select fingerprint from known_devices where user_id = $1 and fingerprint = $2", [
    input.user.id,
    fingerprint,
  ]);
  if (!known[0]) {
    await sql("insert into known_devices (user_id, fingerprint) values ($1, $2)", [input.user.id, fingerprint]);
    const prior = await sql("select id from sessions where user_id = $1", [input.user.id]);
    if (prior.length > 1) {
      await sendMail({
        userId: input.user.id,
        email: input.user.email,
        subject: "New sign-in to OneSheet",
        body: `A new device signed in to your OneSheet account.\nDevice: ${deviceLabel(userAgent)}\nIP: ${ip}\nIf this was not you, sign out of all sessions from Settings.`,
      });
      await writeAudit({
        userId: input.user.id,
        kind: "new_device",
        detail: deviceLabel(userAgent),
        ip,
        userAgent,
      });
    }
  }
  await writeAudit({
    userId: input.user.id,
    kind: "sign_in",
    detail: input.twoFactorOk ? "session created" : "waiting for two-factor",
    ip,
    userAgent,
  });
  const session = await getSessionById(id);
  if (!session) throw new Error("Could not create a session.");
  return { token, session };
}

export async function getSessionById(id: string): Promise<SessionRecord | null> {
  const rows = await sql<Record<string, unknown>>("select * from sessions where id = $1", [id]);
  return rows[0] ? mapSession(rows[0]) : null;
}

export async function getSessionByToken(token: string): Promise<{ session: SessionRecord; user: UserRecord } | null> {
  if (!token) return null;
  const rows = await sql<Record<string, unknown>>(
    "select * from sessions where session_token_hash = $1",
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  if (new Date(String(row.expires)).getTime() < Date.now()) {
    await sql("delete from sessions where id = $1", [row.id]);
    return null;
  }
  const user = await getUserById(String(row.user_id));
  if (!user) return null;
  await sql("update sessions set last_seen_at = now() where id = $1", [row.id]);
  return { session: mapSession(row), user };
}

export async function readRequestSession(request: Request) {
  return getSessionByToken(readCookie(request, SESSION_COOKIE));
}

export async function markTwoFactorOk(sessionId: string): Promise<void> {
  await sql("update sessions set two_factor_ok = true where id = $1", [sessionId]);
}

export async function listSessions(userId: string): Promise<SessionRecord[]> {
  const rows = await sql<Record<string, unknown>>(
    "select * from sessions where user_id = $1 order by last_seen_at desc",
    [userId],
  );
  return rows.map(mapSession);
}

export async function deleteSession(userId: string, sessionId: string): Promise<void> {
  await sql("delete from sessions where user_id = $1 and id = $2", [userId, sessionId]);
}

export async function deleteAllSessions(userId: string): Promise<void> {
  await sql("delete from sessions where user_id = $1", [userId]);
}

export async function deleteSessionToken(token: string): Promise<void> {
  if (!token) return;
  await sql("delete from sessions where session_token_hash = $1", [hashToken(token)]);
}
