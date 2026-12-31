import { requireViewer, privateJson } from "@/lib/auth";
import { collectDrive, listDriveFiles } from "@/lib/ingest/drive";
import { ingestDocument } from "@/lib/ingest/pipeline";
import { readConnectorToken } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  try {
    const token = await readConnectorToken(viewer.sub, "drive");
    return privateJson({ files: await listDriveFiles(token ?? undefined) });
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Could not list files." }, 400);
  }
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  try {
    const body = (await request.json()) as { fileIds?: string[] };
    const token = await readConnectorToken(viewer.sub, "drive");
    const review = await ingestDocument(viewer.sub, await collectDrive(body.fileIds ?? [], token ?? undefined));
    return privateJson({ review });
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Drive import failed." }, 400);
  }
}
