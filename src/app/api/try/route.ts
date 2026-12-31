import { assertCsrf } from "@/lib/auth/csrf";
import { clientIp } from "@/lib/auth/request";
import { enforceLlmQuota, LLM_LIMIT_MESSAGE } from "@/lib/llm/quota";
import { buildTryPreview, jobTextFromInput, resumeTextFromInput } from "@/lib/try-sandbox";

export const maxDuration = 60;

async function readInput(request: Request): Promise<{
  file: File | null;
  resumeText: string;
  jdText: string;
  jobUrl: string;
}> {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    return {
      file: file instanceof File ? file : null,
      resumeText: String(form.get("resumeText") ?? ""),
      jdText: String(form.get("jdText") ?? ""),
      jobUrl: String(form.get("jobUrl") ?? ""),
    };
  }
  const body = (await request.json()) as { resumeText?: string; jdText?: string; jobUrl?: string };
  return {
    file: null,
    resumeText: body.resumeText ?? "",
    jdText: body.jdText ?? "",
    jobUrl: body.jobUrl ?? "",
  };
}

export async function POST(request: Request) {
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const ip = clientIp(request) || "unknown";
  const limited = await enforceLlmQuota(request, `try:${ip}`);
  if (limited) return limited;
  try {
    const input = await readInput(request);
    const resumeText = await resumeTextFromInput(input);
    const jdText = await jobTextFromInput(input);
    const preview = await buildTryPreview(resumeText, jdText);
    return Response.json({
      token: preview.token,
      title: preview.title,
      company: preview.company,
      matchScore: preview.matchScore,
      svg: preview.svg,
      downloadPath: `/api/try/${preview.token}/pdf`,
      limitedDownload: true,
      message: "This preview is watermarked. Sign up to save it and download a clean copy.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not build that preview.";
    const status = message === LLM_LIMIT_MESSAGE ? 429 : 400;
    return Response.json({ error: message }, { status });
  }
}
