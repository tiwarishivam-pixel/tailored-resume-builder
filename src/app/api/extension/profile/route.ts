import { requireExtensionViewer, privateJson } from "@/lib/auth";
import { getGenerationProfile } from "@/lib/ingest/store";
import { getResume, listResumes } from "@/lib/store";

export async function GET(request: Request) {
  const viewer = await requireExtensionViewer(request);
  if (viewer instanceof Response) return viewer;
  const url = new URL(request.url);
  const resumeId = url.searchParams.get("resumeId");
  const profile = await getGenerationProfile(viewer.sub);
  const resume = resumeId ? await getResume(viewer.sub, resumeId) : (await listResumes(viewer.sub))[0] ?? null;
  return privateJson({
    profile,
    resume: resume
      ? { id: resume.id, title: resume.title, company: resume.company, tailored: resume.tailored, coverLetter: resume.coverLetter }
      : null,
  });
}
