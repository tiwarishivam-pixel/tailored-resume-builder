import { requireViewer, privateJson } from "@/lib/auth";
import { hashToken, newId, randomToken } from "@/lib/auth/tokens";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const tokens = await sql(
    "select id, label, created_at, last_used_at from extension_tokens where user_id = $1 order by created_at desc",
    [viewer.sub],
  );
  return privateJson({ tokens });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => ({}))) as { action?: string; id?: string };
  if (body.action === "revoke" && body.id) {
    await sql("delete from extension_tokens where user_id = $1 and id = $2", [viewer.sub, body.id]);
    return privateJson({ ok: true });
  }
  const token = randomToken();
  await sql("insert into extension_tokens (id, user_id, token_hash) values ($1, $2, $3)", [
    newId("ext"),
    viewer.sub,
    hashToken(token),
  ]);
  return privateJson({ token });
}
