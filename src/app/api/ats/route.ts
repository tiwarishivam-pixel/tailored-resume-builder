import { requireViewer, privateJson } from "@/lib/auth";
import { checkAtsText } from "@/lib/ats-check";
import { extractResumeText } from "@/lib/parse-upload";
import { z } from "zod";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  void viewer;
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const parsed = z
      .object({
        resumeText: z.string().trim().min(1).max(100_000),
        jdText: z.string().max(20_000).optional(),
      })
      .safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return privateJson({ error: "Send resumeText and optional jdText." }, 400);
    const result = checkAtsText(parsed.data.resumeText);
    return privateJson(parsed.data.jdText ? { ...result, jdText: parsed.data.jdText } : result);
  }
  if (!contentType.includes("multipart/form-data")) {
    return privateJson({ error: "Send a multipart upload or JSON with resumeText." }, 400);
  }
  const form = await request.formData().catch(() => null);
  if (!form) return privateJson({ error: "Send a multipart upload or JSON with resumeText." }, 400);
  const file = form.get("file");
  if (!(file instanceof File)) return privateJson({ error: "Upload a PDF or DOCX resume." }, 400);
  try {
    const text = await extractResumeText(file);
    return privateJson(checkAtsText(text));
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Could not read that file." }, 400);
  }
}
