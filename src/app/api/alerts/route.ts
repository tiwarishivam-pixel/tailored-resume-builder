import { requireViewer, privateJson } from "@/lib/auth";
import { deleteSearch, listNotifications, listSearches, saveSearch } from "@/lib/alerts";
import { z } from "zod";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({ searches: await listSearches(viewer.sub), notifications: await listNotifications(viewer.sub) });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = await request.json().catch(() => ({}));
  if (body.action === "delete" && body.id) {
    await deleteSearch(viewer.sub, String(body.id));
    return privateJson({ ok: true });
  }
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(80),
      role: z.string().max(80).optional(),
      location: z.string().max(80).optional(),
      remote: z.boolean().optional(),
      fresher: z.boolean().optional(),
      minScore: z.number().int().min(0).max(100),
    })
    .safeParse(body);
  if (!parsed.success) return privateJson({ error: "Enter a search name and a minimum match score." }, 400);
  const id = await saveSearch(viewer.sub, {
    name: parsed.data.name,
    role: parsed.data.role ?? "",
    location: parsed.data.location ?? "",
    remote: parsed.data.remote === true,
    fresher: parsed.data.fresher === true,
    minScore: parsed.data.minScore,
  });
  return privateJson({ id });
}
