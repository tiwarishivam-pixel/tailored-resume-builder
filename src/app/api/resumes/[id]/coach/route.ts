import { requireViewer, privateJson } from "@/lib/auth";
import { replaceBullet, suggestBullet, type CoachAction } from "@/lib/bullet-coach";
import { checkFabrication } from "@/lib/fabrication";
import { fitOnePage } from "@/lib/fit";
import { getGenerationProfile } from "@/lib/ingest/store";
import { lintResume } from "@/lib/ai-tell";
import { tailoredResumeSchema, type SectionId } from "@/lib/schema";
import { getResume, updateResume } from "@/lib/store";

type Params = { params: Promise<{ id: string }> };

const ACTIONS = new Set(["metric", "tighten", "align", "rephrase"]);

export async function POST(request: Request, { params }: Params) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await params;
  const resume = await getResume(viewer.sub, id);
  if (!resume) return privateJson({ error: "Resume not found." }, 404);
  const body = (await request.json()) as {
    action?: string;
    bullet?: string;
    sourceText?: string;
    accept?: boolean;
    suggestion?: string;
  };
  const tailored = tailoredResumeSchema.parse(resume.tailored);
  const profile = await getGenerationProfile(viewer.sub);
  const bullet = body.bullet?.trim() ?? "";
  if (!bullet) return privateJson({ error: "Pick a bullet." }, 400);

  if (body.accept) {
    const suggestion = body.suggestion?.trim() ?? "";
    if (!suggestion) return privateJson({ error: "Nothing to accept." }, 400);
    const next = lintResume(replaceBullet(tailored, bullet, suggestion)).resume;
    const fabrication = checkFabrication(profile, next);
    if (!fabrication.ok) return privateJson({ error: "That suggestion is not backed by your facts." }, 400);
    const fit = await fitOnePage({
      resume: next,
      templateId: resume.templateId,
      sectionOrder: resume.sectionOrder as SectionId[],
      hiddenSections: resume.hiddenSections as SectionId[],
    });
    await updateResume(viewer.sub, id, { tailored: fit.resume });
    return privateJson({ resume: { ...resume, tailored: fit.resume }, svg: fit.render.svg });
  }

  if (!ACTIONS.has(body.action ?? "")) return privateJson({ error: "Choose a coaching action." }, 400);
  const result = suggestBullet({
    action: body.action as CoachAction,
    bullet,
    sourceText: body.sourceText ?? bullet,
    profile,
    jdText: resume.jdText,
    resume: tailored,
    path: "bullet",
  });
  if (!result.ok) return privateJson({ error: result.reason, suggestion: result.suggestion }, 400);
  return privateJson(result);
}
