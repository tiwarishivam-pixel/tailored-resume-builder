import { requireViewer, privateJson } from "@/lib/auth";
import { exportUserData, eraseAccount } from "@/lib/account-data";
import { listAudit, writeAudit } from "@/lib/auth/audit";
import { clearSessionCookieHeader } from "@/lib/auth/csrf";
import { listSessions } from "@/lib/auth/session";
import { getUserById, updateUser } from "@/lib/auth/users";
import { sql } from "@/lib/db";
import { listConnectors } from "@/lib/ingest/store";
import { z } from "zod";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const user = await getUserById(viewer.sub);
  const accounts = await sql<{ provider: string; provider_account_id: string }>(
    "select provider, provider_account_id from accounts where user_id = $1",
    [viewer.sub],
  );
  const passkeys = await sql<{ id: string; created_at: string }>(
    "select id, created_at from webauthn_credentials where user_id = $1",
    [viewer.sub],
  );
  return privateJson({
    user: user
      ? {
          id: user.id,
          name: user.name,
          email: user.email,
          username: user.username,
          emailVerified: Boolean(user.emailVerified),
          totpEnabled: user.totpEnabled,
          hasPassword: Boolean(user.passwordHash),
        }
      : null,
    providers: accounts,
    passkeys,
    sessions: await listSessions(viewer.sub),
    connectors: await listConnectors(viewer.sub),
    audit: await listAudit(viewer.sub),
    oauth: {
      google: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
      github: Boolean(
        (process.env.AUTH_GITHUB_ID || process.env.GITHUB_CLIENT_ID) &&
          (process.env.AUTH_GITHUB_SECRET || process.env.GITHUB_CLIENT_SECRET),
      ),
      linkedin: Boolean(process.env.AUTH_LINKEDIN_ID && process.env.AUTH_LINKEDIN_SECRET),
    },
  });
}

export async function PATCH(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(80).optional(),
      username: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9-]{3,32}$/)
        .optional(),
    })
    .safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Enter a valid name or username." }, 400);
  try {
    const user = await updateUser(viewer.sub, parsed.data);
    await writeAudit({ userId: viewer.sub, kind: "profile_update" });
    return privateJson({ user: { name: user.name, username: user.username, email: user.email } });
  } catch {
    return privateJson({ error: "That username is already taken." }, 409);
  }
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (body.action === "export") {
    return privateJson(await exportUserData(viewer.sub));
  }
  if (body.action === "delete") {
    await writeAudit({ userId: viewer.sub, kind: "account_delete" });
    await eraseAccount(viewer.sub);
    const response = privateJson({ ok: true });
    response.headers.append("set-cookie", clearSessionCookieHeader(request));
    return response;
  }
  return privateJson({ error: "Unknown account action." }, 400);
}
