import { requireViewer, privateJson } from "@/lib/auth";
import { analyzeJobDescription } from "@/lib/llm";
import { writeLetter, type LetterKind } from "@/lib/letters";
import { getGenerationProfile } from "@/lib/ingest/store";
import { getResume, updateResume } from "@/lib/store";
import { enforceLlmQuota } from "@/lib/llm/quota";
import { z } from "zod";

export const maxDuration = 60;

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const limited = await enforceLlmQuota(request, viewer.sub);
  if (limited) return limited;
  const parsed = z
    .object({
      kind: z.enum(["cover", "recruiter", "hiring_manager"]),
      jdText: z.string().trim().min(20).max(20000).optional(),
      resumeId: z.string().optional(),
    })
    .safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Choose a letter type and a job description." }, 400);
  const profile = await getGenerationProfile(viewer.sub);
  const resume = parsed.data.resumeId ? await getResume(viewer.sub, parsed.data.resumeId) : null;
  const jdText = parsed.data.jdText || resume?.jdText || "";
  if (jdText.length < 20) return privateJson({ error: "Paste a job description first." }, 400);
  const analysis = resume?.analysis && typeof resume.analysis === "object" ? (resume.analysis as Awaited<ReturnType<typeof analyzeJobDescription>>) : await analyzeJobDescription(jdText);
  const letter = await writeLetter(parsed.data.kind as LetterKind, profile, analysis);
  if (resume) {
    await updateResume(viewer.sub, resume.id, {
      coverLetter: parsed.data.kind === "cover" ? letter : resume.coverLetter,
      recruiterMessage: parsed.data.kind === "recruiter" ? letter : resume.recruiterMessage,
      hiringMessage: parsed.data.kind === "hiring_manager" ? letter : resume.hiringMessage,
    });
  }
  return privateJson({ letter });
}
