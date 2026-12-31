import { requireViewer } from "@/lib/auth";
import { collectGithub } from "@/lib/ingest/connectors";
import { originOf, requireOauthOwner } from "@/lib/ingest/oauth";
import { ingestDocument } from "@/lib/ingest/pipeline";
import { saveConnector } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const url = new URL(request.url);
  const origin = originOf(request);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  const owner = await requireOauthOwner(request, "github", state);
  if (!code || !owner) return Response.redirect(new URL("/sources?github=error", origin));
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
  if (!payload.access_token) return Response.redirect(new URL("/sources?github=error", origin));
  await saveConnector(owner, "github", { status: "connected", token: payload.access_token });
  await ingestDocument(owner, await collectGithub(payload.access_token));
  return Response.redirect(new URL("/review", origin));
}
