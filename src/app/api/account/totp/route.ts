import { requireViewer, privateJson } from "@/lib/auth";
import { writeAudit } from "@/lib/auth/audit";
import { decryptSecret, encryptSecret } from "@/lib/ingest/crypto";
import { newTotpSecret, replaceBackupCodes, totpUri, verifyTotp } from "@/lib/auth/totp";
import { getUserById, updateUser } from "@/lib/auth/users";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const user = await getUserById(viewer.sub);
  if (!user) return privateJson({ error: "Account not found." }, 404);
  const body = (await request.json().catch(() => ({}))) as { action?: string; code?: string };
  if (body.action === "start") {
    const secret = newTotpSecret();
    await updateUser(user.id, { totpSecretCipher: await encryptSecret(secret), totpEnabled: false });
    return privateJson({ secret, uri: totpUri(user.email, secret) });
  }
  if (body.action === "confirm") {
    if (!user.totpSecretCipher) return privateJson({ error: "Start two-factor setup first." }, 400);
    const secret = await decryptSecret(user.totpSecretCipher);
    if (!verifyTotp(secret, body.code ?? "")) return privateJson({ error: "That authenticator code is not valid." }, 400);
    await updateUser(user.id, { totpEnabled: true });
    const backupCodes = await replaceBackupCodes(user.id);
    await writeAudit({ userId: user.id, kind: "totp_enable" });
    return privateJson({ ok: true, backupCodes });
  }
  if (body.action === "disable") {
    if (!user.totpSecretCipher || !verifyTotp(await decryptSecret(user.totpSecretCipher), body.code ?? "")) {
      return privateJson({ error: "Enter a current authenticator code to turn this off." }, 400);
    }
    await updateUser(user.id, { totpEnabled: false, totpSecretCipher: null });
    await writeAudit({ userId: user.id, kind: "totp_disable" });
    return privateJson({ ok: true });
  }
  return privateJson({ error: "Unknown two-factor action." }, 400);
}
