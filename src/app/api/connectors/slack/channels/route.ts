import { requireViewer, privateJson } from "@/lib/auth";
import { collectSlack, listSlackChannels } from "@/lib/ingest/slack";
import { ingestDocument } from "@/lib/ingest/pipeline";
import { getConnector, readConnectorToken } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const row = await getConnector(viewer.sub, "slack");
  if (!row || row.status === "disconnected") {
    return privateJson({ error: "Slack is off. Enable it and consent before listing channels." }, 400);
  }
  try {
    const token = await readConnectorToken(viewer.sub, "slack");
    return privateJson({ channels: await listSlackChannels(token ?? undefined) });
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Could not list channels." }, 400);
  }
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const row = await getConnector(viewer.sub, "slack");
  if (!row || row.status === "disconnected") {
    return privateJson({ error: "Slack is off until you consent." }, 400);
  }
  try {
    const body = (await request.json()) as { channelIds?: string[] };
    const token = await readConnectorToken(viewer.sub, "slack");
    const review = await ingestDocument(viewer.sub, await collectSlack(body.channelIds ?? [], token ?? undefined));
    return privateJson({ review });
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Slack import failed." }, 400);
  }
}
