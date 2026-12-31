export type GenerateProgress = { label: string; seconds: number; done: boolean };

export type GenerateStreamResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export async function streamGenerate(
  body: Record<string, unknown>,
  onProgress: (steps: GenerateProgress[]) => void,
): Promise<GenerateStreamResult> {
  const res = await fetch("/api/generate", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "text/event-stream" },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    return { ok: false, error: (data as { error?: string }).error ?? "Could not generate a resume." };
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;
  const steps: GenerateProgress[] = [];
  while (!finished) {
    const chunk = await reader.read();
    finished = chunk.done;
    buffer += decoder.decode(chunk.value ?? new Uint8Array(), { stream: !chunk.done });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) {
      const line = part.replace(/^data:\s*/, "");
      if (!line) continue;
      const event = JSON.parse(line) as { type: string; label?: string; seconds?: number; id?: string; error?: string };
      if (event.type === "progress" && event.label) {
        for (const step of steps) step.done = true;
        steps.push({ label: event.label, seconds: event.seconds ?? 0, done: false });
        onProgress(steps.map((step) => ({ ...step })));
      }
      if (event.type === "error") {
        return { ok: false, error: event.error ?? "Could not generate a resume." };
      }
      if (event.type === "done" && event.id) {
        return { ok: true, id: event.id };
      }
    }
  }
  return { ok: false, error: "Could not generate a resume." };
}
