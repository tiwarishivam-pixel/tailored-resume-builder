import { requireViewer, privateJson } from "@/lib/auth";
import { writeAudit } from "@/lib/auth/audit";
import { isBreachedPassword } from "@/lib/auth/hibp";
import { hashPassword, passwordIssues, verifyPassword } from "@/lib/auth/password";
import { getUserById, updateUser } from "@/lib/auth/users";
import { z } from "zod";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const parsed = z
    .object({ currentPassword: z.string().max(200).optional(), password: z.string().min(10).max(200) })
    .safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Enter a new password with at least 10 characters." }, 400);
  const issues = passwordIssues(parsed.data.password);
  if (issues.length) return privateJson({ error: issues[0] }, 400);
  const user = await getUserById(viewer.sub);
  if (!user) return privateJson({ error: "Account not found." }, 404);
  if (user.passwordHash) {
    const ok = parsed.data.currentPassword
      ? await verifyPassword(user.passwordHash, parsed.data.currentPassword)
      : false;
    if (!ok) return privateJson({ error: "Current password is incorrect." }, 401);
  }
  try {
    if (await isBreachedPassword(parsed.data.password)) {
      return privateJson({ error: "That password appears in a public breach list. Choose another." }, 400);
    }
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Password check failed." }, 503);
  }
  await updateUser(user.id, { passwordHash: await hashPassword(parsed.data.password) });
  await writeAudit({ userId: user.id, kind: "password_change" });
  return privateJson({ ok: true });
}
