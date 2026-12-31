import { requireViewer, privateJson } from "@/lib/auth";
import { diffLines, outcomeStats, resumePlainText } from "@/lib/versions";
import { getResume, listResumes, updateResume } from "@/lib/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const url = new URL(request.url);
  const leftId = url.searchParams.get("left");
  const rightId = url.searchParams.get("right");
  const resumes = await listResumes(viewer.sub);
  const stats = outcomeStats(resumes.map((item) => ({ templateId: item.templateId, outcome: item.outcome })));
  if (leftId && rightId) {
    const left = await getResume(viewer.sub, leftId);
    const right = await getResume(viewer.sub, rightId);
    if (!left || !right) return privateJson({ error: "Resume not found." }, 404);
    return privateJson({
      left,
      right,
      diff: diffLines(resumePlainText(left.tailored), resumePlainText(right.tailored)),
      stats,
    });
  }
  return privateJson({
    resumes: resumes.map((item) => ({
      id: item.id,
      title: item.title,
      company: item.company,
      jobKey: item.jobKey,
      templateId: item.templateId,
      matchScore: item.matchScore,
      outcome: item.outcome,
      createdAt: item.createdAt,
    })),
    stats,
  });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => ({}))) as { id?: string; outcome?: string };
  if (!body.id || (body.outcome !== "callback" && body.outcome !== "no_callback" && body.outcome !== "")) {
    return privateJson({ error: "Choose callback or no callback." }, 400);
  }
  const resume = await getResume(viewer.sub, body.id);
  if (!resume) return privateJson({ error: "Resume not found." }, 404);
  await updateResume(viewer.sub, body.id, { outcome: body.outcome });
  return privateJson({ ok: true });
}
