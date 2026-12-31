import { requireViewer, privateJson } from "@/lib/auth";
import { getGenerationProfile } from "@/lib/ingest/store";
import { runPipeline } from "@/lib/pipeline/run";
import { SECTION_IDS, tailoredResumeSchema, type SectionId, type TailoredResume } from "@/lib/schema";
import { z } from "zod";
import { getResume, updateResume } from "@/lib/store";
import { fitOnePage } from "@/lib/fit";
import { lintResume } from "@/lib/ai-tell";
import { enforceLlmQuota } from "@/lib/llm/quota";

type Params = { params: Promise<{ id: string }> };

export const maxDuration = 60;

export async function POST(request: Request, { params }: Params) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const limited = await enforceLlmQuota(request, viewer.sub);
  if (limited) return limited;
  const parsed = z.object({ section: z.enum(SECTION_IDS) }).safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Choose a section to regenerate." }, 400);
  const section = parsed.data.section;
  const { id } = await params;
  const current = await getResume(viewer.sub, id);
  if (!current) return privateJson({ error: "Resume not found." }, 404);
  const profile = await getGenerationProfile(viewer.sub);
  const result = await runPipeline(profile, current.jdText);
  if (!result.resume) return privateJson({ error: "Could not regenerate that section." }, 422);
  const existing = tailoredResumeSchema.parse(current.tailored);
  const next: TailoredResume = { ...existing, [section]: result.resume[section] } as TailoredResume;
  if (section === "summary") {
    next.summary = result.resume.summary;
    next.summarySource = result.resume.summarySource;
  }
  const linted = lintResume(next).resume;
  const fit = await fitOnePage({
    resume: linted,
    templateId: current.templateId,
    sectionOrder: current.sectionOrder as SectionId[],
    hiddenSections: current.hiddenSections as SectionId[],
  });
  await updateResume(viewer.sub, id, { tailored: fit.resume });
  return privateJson({ resume: await getResume(viewer.sub, id), svg: fit.render.svg, pageCount: fit.render.pageCount });
}
