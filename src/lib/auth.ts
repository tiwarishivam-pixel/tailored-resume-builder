import { getIdentity } from "../../cursor/identity";
import { assertCsrf } from "./auth/csrf";
import { readRequestSession } from "./auth/session";
import { createUser, getUserById } from "./auth/users";
import { hashToken } from "./auth/tokens";
import { sql } from "./db";

export type Viewer = {
  sub: string;
  name: string;
  email: string;
};

async function viewerFromExtension(request: Request): Promise<Viewer | null> {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const rows = await sql<{ user_id: string }>(
    "select user_id from extension_tokens where token_hash = $1",
    [hashToken(token)],
  );
  if (!rows[0]) return null;
  await sql("update extension_tokens set last_used_at = now() where token_hash = $1", [hashToken(token)]);
  const user = await getUserById(rows[0].user_id);
  if (!user) return null;
  return { sub: user.id, name: user.name || "You", email: user.email };
}

async function viewerFromCursor(request: Request): Promise<Viewer | null> {
  const published = Boolean(process.env.CURSOR_APP_ID?.trim() || process.env.VERCEL);
  if (!published) return null;
  const identity = await getIdentity(request);
  if (!identity.verified || identity.kind === "key") return null;
  const sub = identity.sub;
  if (!sub) return null;
  const existing = await getUserById(sub);
  if (!existing) {
    await createUser({
      id: sub,
      name: identity.name || "You",
      email: identity.email || `${sub}@users.onesheet.local`,
      emailVerified: true,
    });
  }
  const user = await getUserById(sub);
  if (!user) return null;
  return { sub: user.id, name: user.name || "You", email: user.email };
}

function authorizationPresent(request: Request): boolean {
  return request.headers.has("authorization");
}

export async function requireExtensionViewer(request: Request): Promise<Viewer | Response> {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/extension/")) {
    return Response.json({ error: "Extension tokens are only accepted on extension routes." }, { status: 401 });
  }
  const extension = await viewerFromExtension(request);
  if (extension) return extension;
  return Response.json({ error: "Invalid authorization token." }, { status: 401 });
}

export async function requireViewer(request: Request): Promise<Viewer | Response> {
  if (authorizationPresent(request)) {
    return Response.json({ error: "Invalid authorization token." }, { status: 401 });
  }

  const csrf = assertCsrf(request);
  if (csrf) return csrf;

  const current = await readRequestSession(request);
  if (current) {
    if (!current.session.twoFactorOk) {
      return Response.json({ error: "Two-factor authentication is required.", twoFactor: true }, { status: 401 });
    }
    return {
      sub: current.user.id,
      name: current.user.name || "You",
      email: current.user.email,
    };
  }

  const cursorViewer = await viewerFromCursor(request);
  if (cursorViewer) return cursorViewer;

  return Response.json({ error: "Sign in to continue." }, { status: 401 });
}

export async function optionalViewer(request: Request): Promise<Viewer | null> {
  const viewer = await requireViewer(request);
  return viewer instanceof Response ? null : viewer;
}

export function privateJson(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}
