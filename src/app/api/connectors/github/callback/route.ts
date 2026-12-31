import { requireViewer } from "@/lib/auth";
import { collectGithub } from "@/lib/ingest/connectors";
import { ingestDocument } from "@/lib/ingest/pipeline";
import { saveConnector } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code) return Response.redirect(new URL("/sources?github=error", url.origin));
  const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
    }),
  });
  const payload = (await tokenResponse.json()) as { access_token?: string };
  if (!payload.access_token) return Response.redirect(new URL("/sources?github=error", url.origin));
  await saveConnector(viewer.sub, "github", { status: "connected", token: payload.access_token });
  await ingestDocument(viewer.sub, await collectGithub(payload.access_token));
  return Response.redirect(new URL("/review", url.origin));
}
