import { privateJson } from "@/lib/auth";
import { writeAudit } from "@/lib/auth/audit";
import { guardPost, appUrl } from "@/lib/auth/http";
import { isBreachedPassword } from "@/lib/auth/hibp";
import { productionMailUnavailable, publicMailPayload, sendMail } from "@/lib/auth/mail";
import { hashPassword, passwordIssues } from "@/lib/auth/password";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import { clientIp } from "@/lib/auth/request";
import { signupSchema } from "@/lib/auth/schemas";
import { createUser, getUserByEmail } from "@/lib/auth/users";
import { issueToken } from "@/lib/auth/verify-tokens";

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
  const limited = await consumeRateLimit(`signup:${clientIp(request)}`, 6);
  if (!limited.ok) return privateJson({ error: limited.error }, 429);
  const parsed = signupSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Enter a name, a valid email, and a password." }, 400);
  const issues = passwordIssues(parsed.data.password);
  if (issues.length) return privateJson({ error: issues[0] }, 400);
  try {
    if (await isBreachedPassword(parsed.data.password)) {
      return privateJson({ error: "That password appears in a public breach list. Choose another." }, 400);
    }
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Password check failed." }, 503);
  }
  if (productionMailUnavailable()) {
    return privateJson({ error: "Email delivery is not configured." }, 503);
  }
  if (await getUserByEmail(parsed.data.email)) {
    return privateJson({ error: "An account with that email already exists." }, 409);
  }
  const user = await createUser({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash: await hashPassword(parsed.data.password),
  });
  const token = await issueToken(user.email, "verify", 24 * 60 * 60 * 1000);
  const link = appUrl(request, `/verify?email=${encodeURIComponent(user.email)}&token=${encodeURIComponent(token)}`);
  const mail = await sendMail({
    userId: user.id,
    email: user.email,
    subject: "Verify your OneSheet email",
    body: `Confirm your email by opening this link:\n${link}\nThis link expires in 24 hours.`,
  });
  await writeAudit({ userId: user.id, kind: "signup", ip: clientIp(request) });
  return privateJson({
    ok: true,
    needsVerification: true,
    preview: publicMailPayload(mail).preview,
  });
}
