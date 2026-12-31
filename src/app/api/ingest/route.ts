import { requireViewer, privateJson } from "@/lib/auth";
import {
  collectGithub,
  collectLinkedIn,
  collectPublicProfile,
  collectResume,
  collectWebsite,
  githubConfigured,
} from "@/lib/ingest/connectors";
import { factFromAnswer } from "@/lib/ingest/interview";
import { mergeFacts } from "@/lib/ingest/merge";
import { ingestDocument, reviewState } from "@/lib/ingest/pipeline";
import { listFacts, readConnectorToken, replaceFacts, saveConnector } from "@/lib/ingest/store";
import type { ConnectorId } from "@/lib/ingest/types";
import { llmMode } from "@/lib/llm";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({
    review: await reviewState(viewer.sub),
    demo: llmMode() === "demo",
    githubConfigured: githubConfigured(),
  });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const connector = String(form.get("connector") ?? "");
      const file = form.get("file");
      if (!(file instanceof File)) return privateJson({ error: "Upload a file." }, 400);
      if (connector === "resume") return privateJson({ review: await ingestDocument(viewer.sub, await collectResume(file)) });
      if (connector === "linkedin") return privateJson({ review: await ingestDocument(viewer.sub, await collectLinkedIn(file)) });
      return privateJson({ error: "That upload type is not supported." }, 400);
    }

    const body = (await request.json()) as {
      connector?: string;
      url?: string;
      kind?: string;
      handle?: string;
      questionId?: string;
      field?: string;
      answer?: string;
    };
    const connector = (body.connector ?? "") as ConnectorId;
    if (connector === "github") {
      const token = await readConnectorToken(viewer.sub, "github");
      return privateJson({ review: await ingestDocument(viewer.sub, await collectGithub(token ?? undefined)) });
    }
    if (connector === "website") {
      return privateJson({ review: await ingestDocument(viewer.sub, await collectWebsite(body.url ?? "")) });
    }
    if (connector === "public") {
      return privateJson({
        review: await ingestDocument(viewer.sub, await collectPublicProfile(body.kind ?? "leetcode", body.handle ?? "")),
      });
    }
    if (connector === "interview") {
      const facts = await listFacts(viewer.sub);
      const fact = factFromAnswer(
        { id: body.questionId ?? "q", prompt: "", field: body.field ?? "summary" },
        body.answer ?? "",
      );
      const merged = mergeFacts(facts, [fact]);
      await replaceFacts(viewer.sub, merged.facts);
      await saveConnector(viewer.sub, "interview", { status: "connected" });
      return privateJson({ review: await reviewState(viewer.sub) });
    }
    if (connector === "notion") return privateJson({ error: "Select Notion pages after connecting." }, 400);
    if (connector === "drive") return privateJson({ error: "Select Drive files after connecting." }, 400);
    if (connector === "slack") return privateJson({ error: "Slack is off until you consent and select channels." }, 400);
    return privateJson({ error: "Choose a source to import." }, 400);
  } catch (error) {
    return privateJson({ error: error instanceof Error ? error.message : "Import failed." }, 400);
  }
}
