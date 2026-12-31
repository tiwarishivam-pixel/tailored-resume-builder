import { requireViewer, privateJson } from "@/lib/auth";
import { TEMPLATES } from "@/lib/templates/catalog";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({
    count: TEMPLATES.length,
    templates: TEMPLATES.map((item) => ({
      id: item.id,
      name: item.name,
      blurb: item.blurb,
      domain: item.domain,
      experience: item.experience,
      polished: item.polished,
      accent: item.style.accent,
      layout: item.style.layout,
    })),
  });
}
