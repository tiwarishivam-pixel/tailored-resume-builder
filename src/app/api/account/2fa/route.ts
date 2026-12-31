import { privateJson } from "@/lib/auth";
import { decryptSecret } from "@/lib/ingest/crypto";
import { guardPost } from "@/lib/auth/http";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import { clientIp } from "@/lib/auth/request";
import { markTwoFactorOk, readRequestSession } from "@/lib/auth/session";
import { consumeBackupCode, verifyTotp } from "@/lib/auth/totp";
import { writeAudit } from "@/lib/auth/audit";

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
  const current = await readRequestSession(request);
  if (!current) return privateJson({ error: "Sign in to continue." }, 401);
  const limited = await consumeRateLimit(`otp:${current.user.id}:${clientIp(request)}`, 6);
  if (!limited.ok) return privateJson({ error: limited.error }, 429);
  const body = (await request.json().catch(() => ({}))) as { code?: string };
  const code = body.code?.trim() ?? "";
  if (!code) return privateJson({ error: "Enter the authenticator code or a backup code." }, 400);
  let ok = false;
  if (current.user.totpSecretCipher) {
    ok = verifyTotp(await decryptSecret(current.user.totpSecretCipher), code);
  }
  if (!ok) ok = await consumeBackupCode(current.user.id, code);
  if (!ok) return privateJson({ error: "That code is not valid." }, 401);
  await markTwoFactorOk(current.session.id);
  await writeAudit({ userId: current.user.id, kind: "two_factor_ok" });
  return privateJson({ ok: true });
}
