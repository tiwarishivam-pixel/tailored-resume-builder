import { requireViewer, privateJson } from "@/lib/auth";
import { checkAtsText } from "@/lib/ats-check";
import { extractResumeText } from "@/lib/parse-upload";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  void viewer;
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return privateJson({ error: "Upload a PDF or DOCX resume." }, 400);
  try {
    const text = await extractResumeText(file);
    return privateJson(checkAtsText(text));
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Could not read that file." }, 400);
  }
}
