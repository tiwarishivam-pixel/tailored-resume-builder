import { requireViewer } from "@/lib/auth";
import { exportDocx } from "@/lib/docx-export";
import { tailoredResumeSchema, type SectionId } from "@/lib/schema";
import { getResume } from "@/lib/store";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await params;
  const resume = await getResume(viewer.sub, id);
  if (!resume) return new Response("Not found", { status: 404 });
  const buffer = await exportDocx(
    tailoredResumeSchema.parse(resume.tailored),
    resume.sectionOrder as SectionId[],
    resume.hiddenSections as SectionId[],
  );
  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "content-disposition": `attachment; filename="${resume.title.replace(/[^\w]+/g, "-")}.docx"`,
      "cache-control": "private, no-store",
    },
  });
}
