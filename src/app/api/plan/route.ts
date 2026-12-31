import { requireViewer, privateJson } from "@/lib/auth";
import { analyzeJobDescription } from "@/lib/llm";
import { filterProfileForJd } from "@/lib/ingest/filter";
import { getGenerationProfile } from "@/lib/ingest/store";
import { enforceLlmQuota } from "@/lib/llm/quota";
import { mapEvidence } from "@/lib/pipeline/evidence";
import { validateJobDescription } from "@/lib/pipeline/jd-guard";
import { planResume } from "@/lib/pipeline/plan";
import { runWithCacheOwner } from "@/lib/pipeline/cache";
import { z } from "zod";

export const maxDuration = 60;

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const limited = await enforceLlmQuota(request, viewer.sub);
  if (limited) return limited;
  const parsed = z.object({ jdText: z.string().trim().min(20).max(20000) }).safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Paste a job description first." }, 400);
  const guard = validateJobDescription(parsed.data.jdText);
  if (!guard.ok) return privateJson({ error: guard.reason }, 400);
  const profile = await getGenerationProfile(viewer.sub);
  if (!profile.contact.fullName) return privateJson({ error: "Save a profile with your name first." }, 400);
  return runWithCacheOwner(viewer.sub, async () => {
    const analysis = await analyzeJobDescription(parsed.data.jdText);
    const scoped = filterProfileForJd(profile, analysis);
    const evidence = await mapEvidence(scoped, analysis);
    const plan = await planResume(scoped, analysis, evidence);
    return privateJson({ plan, title: analysis.title });
  });
}
