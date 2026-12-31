import { requireViewer, privateJson } from "@/lib/auth";
import { SAMPLE_JDS, SAMPLE_PROFILES } from "@/lib/samples";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({ profiles: SAMPLE_PROFILES, jds: SAMPLE_JDS });
}
