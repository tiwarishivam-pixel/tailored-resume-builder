import { privateJson } from "@/lib/auth";
import { appUrl, guardPost } from "@/lib/auth/http";
import { isBreachedPassword } from "@/lib/auth/hibp";
import { productionMailUnavailable, publicMailPayload, sendMail } from "@/lib/auth/mail";
import { hashPassword, passwordIssues } from "@/lib/auth/password";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import { clientIp } from "@/lib/auth/request";
import { emailOnlySchema, resetSchema } from "@/lib/auth/schemas";
import { deleteAllSessions } from "@/lib/auth/session";
import { getUserByEmail, updateUser } from "@/lib/auth/users";
import { consumeToken, issueToken } from "@/lib/auth/verify-tokens";
import { writeAudit } from "@/lib/auth/audit";

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
  const body = await request.json().catch(() => ({}));
  if (body.token) {
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) return privateJson({ error: "Enter the reset token and a new password." }, 400);
    const limited = await consumeRateLimit(`reset:${parsed.data.email}:${clientIp(request)}`, 5);
    if (!limited.ok) return privateJson({ error: limited.error }, 429);
    const issues = passwordIssues(parsed.data.password);
    if (issues.length) return privateJson({ error: issues[0] }, 400);
    try {
      if (await isBreachedPassword(parsed.data.password)) {
        return privateJson({ error: "That password appears in a public breach list. Choose another." }, 400);
      }
    } catch (error) {
      return privateJson({ error: error instanceof Error ? error.message : "Password check failed." }, 503);
    }
    const user = await getUserByEmail(parsed.data.email);
    if (!user) return privateJson({ error: "That reset link is invalid." }, 400);
    const ok = await consumeToken(user.email, "reset", parsed.data.token);
    if (!ok) return privateJson({ error: "That reset link is invalid or expired." }, 400);
    await updateUser(user.id, { passwordHash: await hashPassword(parsed.data.password), emailVerified: true });
    await deleteAllSessions(user.id);
    await writeAudit({ userId: user.id, kind: "password_reset" });
    return privateJson({ ok: true });
  }
  const parsed = emailOnlySchema.safeParse(body);
  if (!parsed.success) return privateJson({ error: "Enter a valid email." }, 400);
  const limited = await consumeRateLimit(`reset-send:${parsed.data.email}:${clientIp(request)}`, 5);
  if (!limited.ok) return privateJson({ error: limited.error }, 429);
  if (productionMailUnavailable()) {
    return privateJson({ error: "Email delivery is not configured." }, 503);
  }
  const user = await getUserByEmail(parsed.data.email);
  if (!user) return privateJson({ ok: true });
  const token = await issueToken(user.email, "reset", 30 * 60 * 1000);
  const link = appUrl(request, `/reset?email=${encodeURIComponent(user.email)}&token=${encodeURIComponent(token)}`);
  const mail = await sendMail({
    userId: user.id,
    email: user.email,
    subject: "Reset your OneSheet password",
    body: `Reset your password with this single-use link:\n${link}\nIt expires in 30 minutes.`,
  });
  return privateJson(publicMailPayload(mail));
}
