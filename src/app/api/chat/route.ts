import { requireViewer, privateJson } from "@/lib/auth";
import { runClaudeAgent } from "@/lib/agent/claude";
import {
  appendMessage,
  createThread,
  getThread,
  listMessages,
  listThreads,
  saveThreadState,
} from "@/lib/agent/store";
import { emptyThreadState, type ChatEvent } from "@/lib/agent/types";
import { getGenerationProfile } from "@/lib/ingest/store";
import { activeProvider, llmMode } from "@/lib/llm";
import { enforceLlmQuota } from "@/lib/llm/quota";

export const maxDuration = 60;

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const threadId = new URL(request.url).searchParams.get("threadId");
  if (!threadId) {
    return privateJson({
      threads: await listThreads(viewer.sub),
      llmMode: llmMode(),
      provider: activeProvider(),
    });
  }
  const thread = await getThread(viewer.sub, threadId);
  if (!thread) return privateJson({ error: "Chat not found." }, 404);
  return privateJson({ thread, messages: await listMessages(viewer.sub, threadId) });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const limited = await enforceLlmQuota(request, viewer.sub);
  if (limited) return limited;
  const body = (await request.json()) as { threadId?: string; message?: string };
  const message = body.message?.trim() ?? "";
  if (!message) return privateJson({ error: "Type a message." }, 400);

  const thread = body.threadId ? await getThread(viewer.sub, body.threadId) : await createThread(viewer.sub, message.slice(0, 60));
  if (!thread) return privateJson({ error: "Chat not found." }, 404);

  const prior = await listMessages(viewer.sub, thread.id);
  await appendMessage(viewer.sub, thread.id, "user", { text: message });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const events: ChatEvent[] = [];
      const emit = (event: ChatEvent) => {
        events.push(event);
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      try {
        const profile = await getGenerationProfile(viewer.sub);
        const session = {
          owner: viewer.sub,
          profile,
          state: thread.state ?? emptyThreadState(),
          persist: true,
          onProgress: (label: string) => emit({ type: "tool", name: "generate_resume", label, status: "start" }),
        };
        const history = prior.flatMap((item) => {
          const content = item.content as { text?: string };
          return content.text ? [{ role: item.role, text: content.text }] : [];
        });
        const reply = await runClaudeAgent(session, history, message, emit);
        await saveThreadState(
          viewer.sub,
          thread.id,
          session.state,
          thread.title === "New chat" ? message.slice(0, 60) : undefined,
        );
        await appendMessage(viewer.sub, thread.id, "assistant", { text: reply, events });
        emit({ type: "done", threadId: thread.id });
      } catch (error) {
        emit({ type: "error", error: error instanceof Error ? error.message : "Chat failed." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "private, no-store",
    },
  });
}
