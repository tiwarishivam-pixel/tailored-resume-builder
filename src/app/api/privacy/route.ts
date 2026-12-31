import { requireViewer, privateJson } from "@/lib/auth";
import { deleteUserData, disconnectConnector, listConnectors } from "@/lib/ingest/store";
import type { ConnectorId } from "@/lib/ingest/types";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({ connectors: await listConnectors(viewer.sub) });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as { action?: string; connector?: ConnectorId };
  if (body.action === "disconnect" && body.connector) {
    await disconnectConnector(viewer.sub, body.connector);
    return privateJson({ ok: true });
  }
  if (body.action === "delete") {
    await deleteUserData(viewer.sub);
    return privateJson({ ok: true });
  }
  return privateJson({ error: "Unknown privacy action." }, 400);
}
