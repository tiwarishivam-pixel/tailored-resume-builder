import { requireViewer, privateJson } from "@/lib/auth";
import { fetchJobDescription } from "@/lib/fetch-jd";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as { url?: string };
  if (!body.url) return privateJson({ error: "Enter a job URL." }, 400);
  try {
    return privateJson(await fetchJobDescription(body.url));
  } catch (error) {
    return privateJson(
      { error: error instanceof Error ? error.message : "Could not fetch that page. Paste the description instead." },
      400,
    );
  }
}
