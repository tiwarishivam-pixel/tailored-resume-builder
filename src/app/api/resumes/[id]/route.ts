import { requireViewer, privateJson } from "@/lib/auth";
import { tailoredResumeSchema, type SectionId } from "@/lib/schema";
import { getResume, updateResume } from "@/lib/store";
import { fitOnePage } from "@/lib/fit";
import { lintResume } from "@/lib/ai-tell";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await params;
  const resume = await getResume(viewer.sub, id);
  if (!resume) return privateJson({ error: "Resume not found." }, 404);
  return privateJson({ resume });
}

export async function PATCH(request: Request, { params }: Params) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await params;
  const current = await getResume(viewer.sub, id);
  if (!current) return privateJson({ error: "Resume not found." }, 404);
  const body = (await request.json()) as {
    tailored?: unknown;
    templateId?: string;
    sectionOrder?: SectionId[];
    hiddenSections?: SectionId[];
    coverLetter?: string;
    recruiterMessage?: string;
    hiringMessage?: string;
    outcome?: string;
  };
  const tailored = body.tailored ? tailoredResumeSchema.parse(body.tailored) : tailoredResumeSchema.parse(current.tailored);
  const linted = lintResume(tailored).resume;
  const templateId = body.templateId ?? current.templateId;
  const sectionOrder = body.sectionOrder ?? (current.sectionOrder as SectionId[]);
  const hiddenSections = body.hiddenSections ?? (current.hiddenSections as SectionId[]);
  const fit = await fitOnePage({ resume: linted, templateId, sectionOrder, hiddenSections });
  await updateResume(viewer.sub, id, {
    tailored: fit.resume,
    templateId,
    sectionOrder,
    hiddenSections,
    coverLetter: body.coverLetter,
    recruiterMessage: body.recruiterMessage,
    hiringMessage: body.hiringMessage,
    outcome: body.outcome,
  });
  return privateJson({
    resume: await getResume(viewer.sub, id),
    pageCount: fit.render.pageCount,
    svg: fit.render.svg,
  });
}
