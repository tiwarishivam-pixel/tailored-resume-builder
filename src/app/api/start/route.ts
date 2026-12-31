import { requireViewer, privateJson } from "@/lib/auth";
import { markProfileVerified } from "@/lib/ingest/store";
import { parseResumeText } from "@/lib/llm";
import { extractResumeText } from "@/lib/parse-upload";
import { profileSchema } from "@/lib/schema";

export const maxDuration = 60;

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  try {
    const type = request.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      const pasted = String(form.get("resumeText") ?? "");
      const text = file instanceof File && file.size > 0 ? await extractResumeText(file) : pasted;
      if (text.trim().length < 40) return privateJson({ error: "Upload a resume or paste the text." }, 400);
      const profile = await parseResumeText(text);
      return privateJson({ profile, resumeText: text.slice(0, 20000) });
    }
    const body = (await request.json()) as { action?: string; resumeText?: string; profile?: unknown };
    if (body.action === "confirm") {
      const parsed = profileSchema.safeParse(body.profile);
      if (!parsed.success) return privateJson({ error: "Check the extracted facts and try again." }, 400);
      if (!parsed.data.contact.fullName.trim()) return privateJson({ error: "Add your name before you generate." }, 400);
      await markProfileVerified(viewer.sub, parsed.data);
      return privateJson({ profile: parsed.data, verified: true });
    }
    const text = body.resumeText?.trim() ?? "";
    if (text.length < 40) return privateJson({ error: "Upload a resume or paste the text." }, 400);
    const profile = await parseResumeText(text);
    return privateJson({ profile, resumeText: text.slice(0, 20000) });
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Could not read that resume." }, 400);
  }
}
