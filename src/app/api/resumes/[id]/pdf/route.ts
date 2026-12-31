import { requireViewer } from "@/lib/auth";
import { fitOnePage } from "@/lib/fit";
import { tailoredResumeSchema, type SectionId } from "@/lib/schema";
import { getResume } from "@/lib/store";
import { paperFromRecord } from "@/lib/paper";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await params;
  const resume = await getResume(viewer.sub, id);
  if (!resume) return new Response("Not found", { status: 404 });
  const fit = await fitOnePage({
    resume: tailoredResumeSchema.parse(resume.tailored),
    templateId: resume.templateId,
    sectionOrder: resume.sectionOrder as SectionId[],
    hiddenSections: resume.hiddenSections as SectionId[],
    paper: paperFromRecord(resume),
  });
  return new Response(new Uint8Array(fit.render.pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${resume.title.replace(/[^\w]+/g, "-")}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
