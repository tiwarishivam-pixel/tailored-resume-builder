import { privateJson } from "@/lib/auth";
import { guardPost, withSession } from "@/lib/auth/http";
import { readCookie } from "@/lib/auth/request";
import { createSession } from "@/lib/auth/session";
import { SESSION_COOKIE } from "@/lib/auth/csrf";
import { demoAuthEnabled } from "@/lib/auth/demo";
import { ensureDemoUser } from "@/lib/auth/users";

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
  if (!demoAuthEnabled()) return privateJson({ error: "Demo sign-in is disabled." }, 404);
  const user = await ensureDemoUser();
  const created = await createSession({
    user,
    request,
    twoFactorOk: !user.totpEnabled,
    rotateFrom: readCookie(request, SESSION_COOKIE),
  });
  return withSession({ ok: true, demo: true }, created.token, request);
}

export async function GET() {
  return privateJson({ enabled: demoAuthEnabled() });
}
