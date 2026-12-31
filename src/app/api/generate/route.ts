import { requireViewer, privateJson } from "@/lib/auth";
import { runPipeline, safeCoverLetter } from "@/lib/pipeline/run";
import { profileSchema } from "@/lib/schema";
import { filterProfileForJd } from "@/lib/ingest/filter";
import { getGenerationProfile, markProfileVerified } from "@/lib/ingest/store";
import { insertResume } from "@/lib/store";
import { analyzeJobDescription } from "@/lib/llm";
import { writeLetter } from "@/lib/letters";
import { enforceLlmQuota } from "@/lib/llm/quota";
import { parsePaperSize } from "@/lib/paper";

export const maxDuration = 60;

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const limited = await enforceLlmQuota(request, viewer.sub);
  if (limited) return limited;
  const body = (await request.json()) as { jdText?: string; jobUrl?: string; profile?: unknown; paperSize?: string };
  const profile = body.profile ? profileSchema.parse(body.profile) : await getGenerationProfile(viewer.sub);
  if (body.profile) await markProfileVerified(viewer.sub, profile);
  if (!profile.contact.fullName) return privateJson({ error: "Save a profile with your name first, then verify imported facts." }, 400);
  const jdText = body.jdText?.trim() ?? "";
  const analysis = await analyzeJobDescription(jdText).catch(() => null);
  const scoped = analysis ? filterProfileForJd(profile, analysis) : profile;
  const paperSize = parsePaperSize(body.paperSize, jdText);
  const result = await runPipeline(scoped, jdText, { paper: paperSize });
  (result as { paperSize?: string }).paperSize = paperSize;
  if (result.rejected) return privateJson({ error: result.rejected }, 400);
  if (!result.ok || !result.resume) {
    return privateJson({ error: "The resume did not pass the quality gates.", result }, 422);
  }
  const id = `r_${Math.random().toString(36).slice(2, 10)}`;
  const coverLetter = await safeCoverLetter(profile, result);
  const recruiterMessage = result.analysis ? await writeLetter("recruiter", profile, result.analysis) : "";
  const hiringMessage = result.analysis ? await writeLetter("hiring_manager", profile, result.analysis) : "";
  await insertResume(viewer.sub, {
    id,
    title: result.analysis?.title || "Tailored resume",
    company: result.analysis?.company || "",
    jobUrl: body.jobUrl?.trim() || "",
    jdText,
    result,
    coverLetter,
    recruiterMessage,
    hiringMessage,
  });
  return privateJson({
    id,
    result: { ...result, pdfBase64: undefined, svg: undefined },
    coverLetter,
    recruiterMessage,
    hiringMessage,
  });
}
