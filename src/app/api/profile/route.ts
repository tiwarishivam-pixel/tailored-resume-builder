import { requireViewer, privateJson } from "@/lib/auth";
import { getGenerationProfile, markProfileVerified } from "@/lib/ingest/store";
import { profileSchema } from "@/lib/schema";
import { getProfile } from "@/lib/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const generated = await getGenerationProfile(viewer.sub);
  return privateJson({ profile: generated.contact.fullName ? generated : await getProfile(viewer.sub) });
}

export async function PUT(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = await request.json();
  const parsed = profileSchema.safeParse(body.profile);
  if (!parsed.success) return privateJson({ error: "Profile is invalid." }, 400);
  await markProfileVerified(viewer.sub, parsed.data);
  return privateJson({ profile: parsed.data });
}
