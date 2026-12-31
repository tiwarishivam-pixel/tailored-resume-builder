import { privateJson } from "@/lib/auth";
import { guardPost, withSession } from "@/lib/auth/http";
import { readCookie } from "@/lib/auth/request";
import { createSession } from "@/lib/auth/session";
import { SESSION_COOKIE } from "@/lib/auth/csrf";
import { ensureDemoUser } from "@/lib/auth/users";

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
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
  return privateJson({ error: "Use POST." }, 405);
}
