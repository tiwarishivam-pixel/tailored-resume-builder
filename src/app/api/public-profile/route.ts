import { requireViewer, privateJson } from "@/lib/auth";
import { getPublicSettings, savePublicSettings, type PublicVisibility } from "@/lib/public-profile";
import { z } from "zod";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({ settings: await getPublicSettings(viewer.sub) });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const parsed = z
    .object({
      username: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,32}$/),
      visibility: z.enum(["public", "unlisted", "private"]),
      contactEmail: z.string().max(200).optional(),
      fieldVisibility: z.record(z.string(), z.boolean()).optional(),
    })
    .safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Choose a username with letters, numbers, or hyphens." }, 400);
  try {
    const settings = await savePublicSettings(viewer.sub, {
      username: parsed.data.username,
      visibility: parsed.data.visibility as PublicVisibility,
      contactEmail: parsed.data.contactEmail ?? "",
      fieldVisibility: parsed.data.fieldVisibility ?? {},
    });
    return privateJson({ settings });
  } catch {
    return privateJson({ error: "That username is already taken." }, 409);
  }
}
