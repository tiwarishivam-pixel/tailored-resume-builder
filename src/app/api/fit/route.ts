import { requireViewer, privateJson } from "@/lib/auth";
import { buildFitReport } from "@/lib/fit-gaps";
import { getGenerationProfile } from "@/lib/ingest/store";
import { enforceLlmQuota } from "@/lib/llm/quota";
import { z } from "zod";

export const maxDuration = 60;

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const limited = await enforceLlmQuota(request, viewer.sub);
  if (limited) return limited;
  const parsed = z.object({ jdText: z.string().trim().min(20).max(20000) }).safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Paste a job description first." }, 400);
  const profile = await getGenerationProfile(viewer.sub);
  if (!profile.contact.fullName) return privateJson({ error: "Save a profile with your name first." }, 400);
  return privateJson(await buildFitReport(profile, parsed.data.jdText));
}
