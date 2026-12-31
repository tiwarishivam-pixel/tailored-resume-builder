import { privateJson } from "@/lib/auth";
import { guardPost } from "@/lib/auth/http";
import { tokenSchema } from "@/lib/auth/schemas";
import { getUserByEmail, updateUser } from "@/lib/auth/users";
import { consumeToken } from "@/lib/auth/verify-tokens";
import { writeAudit } from "@/lib/auth/audit";

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
  const parsed = tokenSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "That verification link is incomplete." }, 400);
  const user = await getUserByEmail(parsed.data.email);
  if (!user) return privateJson({ error: "That verification link is invalid." }, 400);
  const ok = await consumeToken(user.email, "verify", parsed.data.token);
  if (!ok) return privateJson({ error: "That verification link is invalid or expired." }, 400);
  await updateUser(user.id, { emailVerified: true });
  await writeAudit({ userId: user.id, kind: "email_verified" });
  return privateJson({ ok: true });
}
