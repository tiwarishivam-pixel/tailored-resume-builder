import { requireViewer, privateJson } from "@/lib/auth";
import { writeAudit } from "@/lib/auth/audit";
import { clearSessionCookieHeader } from "@/lib/auth/csrf";
import { deleteAllSessions, deleteSession, listSessions, readRequestSession } from "@/lib/auth/session";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const current = await readRequestSession(request);
  return privateJson({ sessions: await listSessions(viewer.sub), currentId: current?.session.id ?? null });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => ({}))) as { action?: string; sessionId?: string };
  if (body.action === "revoke" && body.sessionId) {
    await deleteSession(viewer.sub, body.sessionId);
    await writeAudit({ userId: viewer.sub, kind: "session_revoke", detail: body.sessionId });
    return privateJson({ ok: true });
  }
  if (body.action === "revoke_all") {
    await deleteAllSessions(viewer.sub);
    await writeAudit({ userId: viewer.sub, kind: "session_revoke_all" });
    const response = privateJson({ ok: true });
    response.headers.append("set-cookie", clearSessionCookieHeader(request));
    return response;
  }
  return privateJson({ error: "Unknown session action." }, 400);
}
