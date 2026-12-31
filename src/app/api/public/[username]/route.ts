import { privateJson, optionalViewer } from "@/lib/auth";
import { loadPublicProfile } from "@/lib/public-profile";

type Params = { params: Promise<{ username: string }> };

export async function GET(request: Request, { params }: Params) {
  const { username } = await params;
  const viewer = await optionalViewer(request);
  const profile = await loadPublicProfile(username, viewer?.sub);
  if (!profile) return privateJson({ error: "Profile not found." }, 404);
  return privateJson(profile);
}
