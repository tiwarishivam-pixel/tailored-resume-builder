import { requireViewer, privateJson } from "@/lib/auth";
import { SAMPLE_JDS, SAMPLE_PROFILES } from "@/lib/samples";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { getPrefs } = await import("@/lib/prefs");
  const { parseRoleTrack, trackSampleKey } = await import("@/lib/role-track");
  const track = parseRoleTrack((await getPrefs(viewer.sub)).roleTrack);
  return privateJson({ profiles: SAMPLE_PROFILES, jds: SAMPLE_JDS, recommended: trackSampleKey(track), track });
}
