import { privateJson, requireViewer } from "@/lib/auth";
import { writeAudit } from "@/lib/auth/audit";
import { guardPost, withSession } from "@/lib/auth/http";
import { readCookie } from "@/lib/auth/request";
import { createSession, readRequestSession } from "@/lib/auth/session";
import { SESSION_COOKIE } from "@/lib/auth/csrf";
import { createUser, ensureDemoUser, getUserByEmail, getUserById } from "@/lib/auth/users";
import { newId } from "@/lib/auth/tokens";
import { demoAuthEnabled } from "@/lib/auth/demo";
import { sql } from "@/lib/db";

const PROVIDERS = new Set(["google", "github", "linkedin"]);

function live(provider: string): boolean {
  if (provider === "google") return Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
  if (provider === "github") {
    return Boolean(
      (process.env.AUTH_GITHUB_ID || process.env.GITHUB_CLIENT_ID) &&
        (process.env.AUTH_GITHUB_SECRET || process.env.GITHUB_CLIENT_SECRET),
    );
  }
  return Boolean(process.env.AUTH_LINKEDIN_ID && process.env.AUTH_LINKEDIN_SECRET);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const provider = url.searchParams.get("provider") ?? "";
  if (!PROVIDERS.has(provider)) return privateJson({ error: "Unknown provider." }, 400);
  if (live(provider)) {
    return Response.redirect(new URL(`/api/auth/signin/${provider}`, url.origin));
  }
  if (!demoAuthEnabled()) return privateJson({ demo: false, live: false, provider });
  return privateJson({ demo: true, provider });
}

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
  const body = (await request.json().catch(() => ({}))) as { provider?: string; action?: string };
  const provider = body.provider ?? "";
  if (!PROVIDERS.has(provider)) return privateJson({ error: "Unknown provider." }, 400);

  if (body.action === "unlink") {
    const viewer = await requireViewer(request);
    if (viewer instanceof Response) return viewer;
    await sql("delete from accounts where user_id = $1 and provider = $2", [viewer.sub, provider]);
    await writeAudit({ userId: viewer.sub, kind: "oauth_unlink", detail: provider });
    return privateJson({ ok: true });
  }

  if (live(provider) && body.action !== "demo") {
    return privateJson({ redirect: `/api/auth/signin/${provider}` });
  }
  if (!demoAuthEnabled()) return privateJson({ error: "Demo sign-in is disabled." }, 404);

  const current = await readRequestSession(request);
  const demoEmail = `${provider}.demo@example.com`;
  let user = current?.user ?? (await getUserByEmail(demoEmail));
  if (!user) {
    user =
      provider === "github"
        ? await ensureDemoUser()
        : await createUser({
            name: `${provider} demo`,
            email: demoEmail,
            emailVerified: true,
          });
  }
  await sql(
    `insert into accounts (id, user_id, type, provider, provider_account_id)
     values ($1, $2, 'oauth', $3, $4)
     on conflict (provider, provider_account_id) do update set user_id = excluded.user_id`,
    [newId("acc"), user.id, provider, `${provider}-demo`],
  );
  await writeAudit({ userId: user.id, kind: "oauth_link", detail: `${provider} demo` });
  if (current) return privateJson({ ok: true, linked: true });
  const fresh = (await getUserById(user.id)) ?? user;
  const created = await createSession({
    user: fresh,
    request,
    twoFactorOk: !fresh.totpEnabled,
    rotateFrom: readCookie(request, SESSION_COOKIE),
  });
  return withSession({ ok: true, twoFactor: fresh.totpEnabled, demo: true }, created.token, request);
}
