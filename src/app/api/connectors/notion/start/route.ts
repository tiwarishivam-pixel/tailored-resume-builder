import { requireViewer, privateJson } from "@/lib/auth";
import { notionAuthUrl, notionConfigured } from "@/lib/ingest/notion";
import { createOauthState, originOf } from "@/lib/ingest/oauth";
import { saveConnector } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  if (!notionConfigured()) {
    await saveConnector(viewer.sub, "notion", { status: "demo", meta: { mock: true } });
    return privateJson({ demo: true, url: "/sources?notion=demo" });
  }
  const state = await createOauthState(viewer.sub, "notion");
  return privateJson({ url: notionAuthUrl(originOf(request), state) });
}
