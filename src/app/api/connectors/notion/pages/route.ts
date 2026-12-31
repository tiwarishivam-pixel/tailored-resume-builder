import { requireViewer, privateJson } from "@/lib/auth";
import { collectNotion, listNotionPages } from "@/lib/ingest/notion";
import { ingestDocument } from "@/lib/ingest/pipeline";
import { readConnectorToken } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  try {
    const token = await readConnectorToken(viewer.sub, "notion");
    return privateJson({ pages: await listNotionPages(token ?? undefined) });
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Could not list pages." }, 400);
  }
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  try {
    const body = (await request.json()) as { pageIds?: string[] };
    const token = await readConnectorToken(viewer.sub, "notion");
    const review = await ingestDocument(viewer.sub, await collectNotion(body.pageIds ?? [], token ?? undefined));
    return privateJson({ review });
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Notion import failed." }, 400);
  }
}
