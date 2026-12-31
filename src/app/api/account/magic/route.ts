import { privateJson } from "@/lib/auth";
import { appUrl, guardPost, withSession } from "@/lib/auth/http";
import { productionMailUnavailable, publicMailPayload, sendMail } from "@/lib/auth/mail";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import { clientIp, readCookie } from "@/lib/auth/request";
import { emailOnlySchema, tokenSchema } from "@/lib/auth/schemas";
import { createSession } from "@/lib/auth/session";
import { SESSION_COOKIE } from "@/lib/auth/csrf";
import { getUserByEmail, updateUser } from "@/lib/auth/users";
import { consumeToken, issueToken } from "@/lib/auth/verify-tokens";

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
  const body = await request.json().catch(() => ({}));
  if (body.token) {
    const parsed = tokenSchema.safeParse(body);
    if (!parsed.success) return privateJson({ error: "That magic link is incomplete." }, 400);
    const user = await getUserByEmail(parsed.data.email);
    if (!user) return privateJson({ error: "That magic link is invalid." }, 400);
    const limited = await consumeRateLimit(`magic:${user.email}:${clientIp(request)}`, 6);
    if (!limited.ok) return privateJson({ error: limited.error }, 429);
    const ok = await consumeToken(user.email, "magic", parsed.data.token);
    if (!ok) return privateJson({ error: "That magic link is invalid or expired." }, 400);
    if (!user.emailVerified) await updateUser(user.id, { emailVerified: true });
    const created = await createSession({
      user: { ...user, emailVerified: user.emailVerified ?? new Date().toISOString() },
      request,
      twoFactorOk: !user.totpEnabled,
      rotateFrom: readCookie(request, SESSION_COOKIE),
    });
    return withSession({ ok: true, twoFactor: user.totpEnabled }, created.token, request);
  }
  const parsed = emailOnlySchema.safeParse(body);
  if (!parsed.success) return privateJson({ error: "Enter a valid email." }, 400);
  const limited = await consumeRateLimit(`magic-send:${parsed.data.email}:${clientIp(request)}`, 5);
  if (!limited.ok) return privateJson({ error: limited.error }, 429);
  if (productionMailUnavailable()) {
    return privateJson({ error: "Email delivery is not configured." }, 503);
  }
  const user = await getUserByEmail(parsed.data.email);
  if (!user) return privateJson({ ok: true });
  const token = await issueToken(user.email, "magic", 15 * 60 * 1000);
  const link = appUrl(request, `/magic?email=${encodeURIComponent(user.email)}&token=${encodeURIComponent(token)}`);
  const mail = await sendMail({
    userId: user.id,
    email: user.email,
    subject: "Your OneSheet sign-in link",
    body: `Sign in with this single-use link:\n${link}\nIt expires in 15 minutes.`,
  });
  return privateJson(publicMailPayload(mail));
}
