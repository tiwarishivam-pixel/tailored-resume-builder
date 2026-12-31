import { requireViewer, privateJson } from "@/lib/auth";
import { getPrefs, savePrefs } from "@/lib/prefs";
import {
  parseRoleTrack,
  ROLE_TRACK_LABELS,
  ROLE_TRACKS,
  trackChatPrompt,
  trackJobRole,
  trackSampleKey,
  trackTemplateId,
} from "@/lib/role-track";
import { SAMPLE_PROFILES } from "@/lib/samples";
import { getProfile, saveProfile } from "@/lib/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const track = parseRoleTrack((await getPrefs(viewer.sub)).roleTrack);
  return privateJson({
    track,
    label: ROLE_TRACK_LABELS[track],
    tracks: ROLE_TRACKS.map((id) => ({ id, label: ROLE_TRACK_LABELS[id] })),
    sampleKey: trackSampleKey(track),
    sample: SAMPLE_PROFILES[trackSampleKey(track)],
    templateId: trackTemplateId(track),
    jobRole: trackJobRole(track),
    chatPrompt: trackChatPrompt(track),
  });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as { track?: string };
  const track = parseRoleTrack(body.track);
  await savePrefs(viewer.sub, { roleTrack: track });
  const profile = await getProfile(viewer.sub);
  await saveProfile(viewer.sub, { ...profile, roleTrack: track });
  return privateJson({
    track,
    label: ROLE_TRACK_LABELS[track],
    sampleKey: trackSampleKey(track),
    templateId: trackTemplateId(track),
    jobRole: trackJobRole(track),
    chatPrompt: trackChatPrompt(track),
  });
}
