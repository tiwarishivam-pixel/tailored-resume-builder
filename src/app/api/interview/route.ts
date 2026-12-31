import { requireViewer, privateJson } from "@/lib/auth";
import { buildInterviewPack, mockInterviewReply } from "@/lib/interview";
import { analyzeJobDescription } from "@/lib/llm";
import { getGenerationProfile } from "@/lib/ingest/store";
import { enforceLlmQuota } from "@/lib/llm/quota";
import { z } from "zod";

export const maxDuration = 60;

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const limited = await enforceLlmQuota(request, viewer.sub);
  if (limited) return limited;
  const body = await request.json().catch(() => ({}));
  const profile = await getGenerationProfile(viewer.sub);
  if (body.answer) {
    const parsed = z.object({ question: z.string().min(1), answer: z.string().min(1).max(4000) }).safeParse(body);
    if (!parsed.success) return privateJson({ error: "Enter an answer." }, 400);
    return privateJson(mockInterviewReply({ ...parsed.data, profile }));
  }
  const parsed = z.object({ jdText: z.string().trim().min(20).max(20000) }).safeParse(body);
  if (!parsed.success) return privateJson({ error: "Paste a job description first." }, 400);
  const analysis = await analyzeJobDescription(parsed.data.jdText);
  return privateJson({ analysis, questions: buildInterviewPack(profile, analysis) });
}
