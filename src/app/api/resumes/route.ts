import { requireViewer, privateJson } from "@/lib/auth";
import { listResumes } from "@/lib/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const resumes = await listResumes(viewer.sub);
  return privateJson({
    resumes: resumes.map((item) => ({
      id: item.id,
      title: item.title,
      company: item.company,
      jobUrl: item.jobUrl,
      templateId: item.templateId,
      matchScore: item.matchScore,
      createdAt: item.createdAt,
      usedFallback: item.usedFallback,
      jobKey: item.jobKey,
      outcome: item.outcome,
    })),
  });
}
