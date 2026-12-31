import { requireViewer, privateJson } from "@/lib/auth";
import { activeProvider, llmMode } from "@/lib/llm";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({ viewer, llmMode: llmMode(), provider: activeProvider() });
}
