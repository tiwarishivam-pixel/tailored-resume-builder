import { requireViewer, privateJson } from "@/lib/auth";
import { parseResumeText } from "@/lib/llm";
import { extractResumeText } from "@/lib/parse-upload";
import { profileSchema } from "@/lib/schema";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return privateJson({ error: "Upload a PDF or DOCX file." }, 400);
  try {
    const text = await extractResumeText(file);
    const profile = profileSchema.parse(await parseResumeText(text));
    return privateJson({ profile, textPreview: text.slice(0, 500) });
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Could not read that file." }, 400);
  }
}
