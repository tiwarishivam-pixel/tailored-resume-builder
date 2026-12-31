import { privateJson } from "@/lib/auth";
import { guardPost, withSession } from "@/lib/auth/http";
import { verifyPassword } from "@/lib/auth/password";
import { clearAuthFailures, consumeRateLimit, recordAuthFailure } from "@/lib/auth/rate-limit";
import { clientIp, readCookie } from "@/lib/auth/request";
import { loginSchema } from "@/lib/auth/schemas";
import { createSession } from "@/lib/auth/session";
import { SESSION_COOKIE } from "@/lib/auth/csrf";
import { getUserByEmail } from "@/lib/auth/users";

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
  const parsed = loginSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Enter your email and password." }, 400);
  const key = `login:${parsed.data.email.toLowerCase()}:${clientIp(request)}`;
  const limited = await consumeRateLimit(key, 5);
  if (!limited.ok) return privateJson({ error: limited.error }, 429);
  const user = await getUserByEmail(parsed.data.email);
  const ok = user?.passwordHash ? await verifyPassword(user.passwordHash, parsed.data.password) : false;
  if (!user || !ok) {
    await recordAuthFailure(key);
    return privateJson({ error: "Email or password is incorrect." }, 401);
  }
  if (!user.emailVerified) return privateJson({ error: "Verify your email before signing in." }, 403);
  await clearAuthFailures(key);
  const created = await createSession({
    user,
    request,
    twoFactorOk: !user.totpEnabled,
    rotateFrom: readCookie(request, SESSION_COOKIE),
  });
  return withSession(
    { ok: true, twoFactor: user.totpEnabled, email: user.email },
    created.token,
    request,
  );
}
