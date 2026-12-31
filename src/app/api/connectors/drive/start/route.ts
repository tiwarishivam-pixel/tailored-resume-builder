import { requireViewer, privateJson } from "@/lib/auth";
import { driveAuthUrl, driveConfigured } from "@/lib/ingest/drive";
import { createOauthState, originOf } from "@/lib/ingest/oauth";
import { saveConnector } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  if (!driveConfigured()) {
    await saveConnector(viewer.sub, "drive", { status: "demo", meta: { mock: true } });
    return privateJson({ demo: true, url: "/sources?drive=demo" });
  }
  const state = await createOauthState(viewer.sub, "drive");
  return privateJson({ url: driveAuthUrl(originOf(request), state) });
}
