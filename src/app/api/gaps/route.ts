import { requireViewer, privateJson } from "@/lib/auth";
import { buildFitReport } from "@/lib/fit-gaps";
import { learningResource, recordSkillExperience } from "@/lib/gap-fill";
import { getGenerationProfile, markProfileVerified } from "@/lib/ingest/store";
import { getPrefs, savePrefs } from "@/lib/prefs";
import { getProfile } from "@/lib/store";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as { skill?: string; answer?: string; jdText?: string; none?: boolean };
  const skill = body.skill?.trim() ?? "";
  if (!skill) return privateJson({ error: "Pick a missing skill." }, 400);
  const generated = await getGenerationProfile(viewer.sub);
  const profile = generated.contact.fullName ? generated : await getProfile(viewer.sub);
  const answer = body.answer?.trim() ?? "";

  if (body.none || !answer) {
    if (!body.none && !answer) return privateJson({ error: "Describe real experience, or mark that you have none." }, 400);
    const prefs = await getPrefs(viewer.sub);
    const trueGaps = [...new Set([...(prefs.trueGaps ?? []), skill])];
    await savePrefs(viewer.sub, { trueGaps });
    const report = body.jdText ? await buildFitReport(profile, body.jdText) : null;
    return privateJson({
      profile,
      trueGap: true,
      resource: learningResource(skill),
      report,
    });
  }

  const next = recordSkillExperience(profile, skill, answer);
  await markProfileVerified(viewer.sub, next);
  const report = body.jdText ? await buildFitReport(next, body.jdText) : null;
  return privateJson({ profile: next, trueGap: false, report });
}
