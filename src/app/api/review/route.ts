import { requireViewer, privateJson } from "@/lib/auth";
import { reviewState } from "@/lib/ingest/pipeline";
import { listConflicts, listFacts, replaceConflicts, replaceFacts, syncVerifiedProfile } from "@/lib/ingest/store";
import type { FactStatus } from "@/lib/ingest/types";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({ review: await reviewState(viewer.sub) });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as {
    factId?: string;
    status?: FactStatus;
    conflictId?: string;
    keepFactId?: string;
    verifyAll?: boolean;
  };
  const facts = await listFacts(viewer.sub);
  if (body.verifyAll) {
    await replaceFacts(
      viewer.sub,
      facts.map((fact) => (fact.status === "rejected" ? fact : { ...fact, status: "verified" })),
    );
  } else if (body.factId && body.status) {
    await replaceFacts(
      viewer.sub,
      facts.map((fact) => (fact.id === body.factId ? { ...fact, status: body.status! } : fact)),
    );
  }
  if (body.conflictId && body.keepFactId) {
    const conflicts = await listConflicts(viewer.sub);
    const conflict = conflicts.find((item) => item.id === body.conflictId);
    if (conflict) {
      const dropId = conflict.leftFactId === body.keepFactId ? conflict.rightFactId : conflict.leftFactId;
      await replaceFacts(
        viewer.sub,
        (await listFacts(viewer.sub)).map((fact) => (fact.id === dropId ? { ...fact, status: "rejected" } : fact)),
      );
      await replaceConflicts(
        viewer.sub,
        conflicts.map((item) => (item.id === conflict.id ? { ...item, status: "resolved" } : item)),
      );
    }
  }
  await syncVerifiedProfile(viewer.sub);
  return privateJson({ review: await reviewState(viewer.sub) });
}
