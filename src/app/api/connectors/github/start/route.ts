import { requireViewer, privateJson } from "@/lib/auth";
import { collectGithub, githubConfigured } from "@/lib/ingest/connectors";
import { ingestDocument } from "@/lib/ingest/pipeline";
import { createOauthState } from "@/lib/ingest/oauth";
import { saveConnector } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  if (!githubConfigured()) {
    await saveConnector(viewer.sub, "github", { status: "demo", meta: { mock: true } });
    await ingestDocument(viewer.sub, await collectGithub());
    return privateJson({ demo: true, url: "/review" });
  }
  const origin = new URL(request.url).origin;
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID!.trim(),
    redirect_uri: `${origin}/api/connectors/github/callback`,
    scope: "read:user public_repo",
    state: await createOauthState(viewer.sub, "github"),
  });
  return privateJson({ url: `https://github.com/login/oauth/authorize?${params.toString()}` });
}
