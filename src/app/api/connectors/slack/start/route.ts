import { requireViewer, privateJson } from "@/lib/auth";
import { createOauthState, originOf } from "@/lib/ingest/oauth";
import { slackAuthUrl, slackConfigured } from "@/lib/ingest/slack";
import { getConnector, saveConnector } from "@/lib/ingest/store";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as { consent?: boolean };
  if (!body.consent) {
    return privateJson({ error: "Slack stays off until you consent to import your profile and selected channels." }, 400);
  }
  if (!slackConfigured()) {
    await saveConnector(viewer.sub, "slack", { status: "demo", meta: { mock: true, consented: true } });
    return privateJson({ demo: true, url: "/sources?slack=demo" });
  }
  const state = await createOauthState(viewer.sub, "slack");
  await saveConnector(viewer.sub, "slack", { status: "consent", meta: { consented: true } });
  return privateJson({ url: slackAuthUrl(originOf(request), state) });
}

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const row = await getConnector(viewer.sub, "slack");
  return privateJson({
    enabled: Boolean(row && row.status !== "disconnected"),
    status: row ? String(row.status) : "off",
  });
}
