import { requireViewer, privateJson } from "@/lib/auth";
import { getGenerationProfile } from "@/lib/ingest/store";
import { outcomeInsightFor, trackFromRole } from "@/lib/outcome-learn";
import { getPrefs } from "@/lib/prefs";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const prefs = await getPrefs(viewer.sub);
  const profile = await getGenerationProfile(viewer.sub);
  const insight = await outcomeInsightFor(viewer.sub, trackFromRole(null, { ...profile, roleTrack: profile.roleTrack ?? (prefs.roleTrack as typeof profile.roleTrack) }));
  return privateJson(insight);
}
