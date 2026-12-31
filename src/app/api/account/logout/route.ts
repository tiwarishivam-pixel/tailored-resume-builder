import { privateJson } from "@/lib/auth";
import { clearSessionCookieHeader, SESSION_COOKIE } from "@/lib/auth/csrf";
import { guardPost } from "@/lib/auth/http";
import { readCookie } from "@/lib/auth/request";
import { deleteSessionToken, readRequestSession } from "@/lib/auth/session";
import { writeAudit } from "@/lib/auth/audit";

export async function POST(request: Request) {
  const csrf = guardPost(request);
  if (csrf) return csrf;
  const current = await readRequestSession(request);
  await deleteSessionToken(readCookie(request, SESSION_COOKIE));
  if (current) await writeAudit({ userId: current.user.id, kind: "sign_out" });
  const response = privateJson({ ok: true });
  response.headers.append("set-cookie", clearSessionCookieHeader(request));
  return response;
}
