import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { addUsage, estimateTokens } from "./usage";

export type LlmMode = "live" | "demo";
export type LlmStage =
  | "extract"
  | "jd"
  | "evidence"
  | "write"
  | "judge"
  | "repair"
  | "interview";

export function llmMode(): LlmMode {
  return process.env.ANTHROPIC_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    process.env.GROQ_API_KEY?.trim()
    ? "live"
    : "demo";
}

export function activeProvider(): "anthropic" | "openai" | "groq" | "demo" {
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  if (process.env.OPENAI_API_KEY?.trim()) return "openai";
  if (process.env.GROQ_API_KEY?.trim()) return "groq";
  return "demo";
}

export const DEFAULT_ANTHROPIC_STRONG = "claude-sonnet-5-6";
export const DEFAULT_ANTHROPIC_FAST = "claude-haiku-5-5";

export function anthropicStrongModel(): string {
  return process.env.ANTHROPIC_MODEL_STRONG?.trim() || DEFAULT_ANTHROPIC_STRONG;
}

export function anthropicFastModel(): string {
  return process.env.ANTHROPIC_MODEL_FAST?.trim() || DEFAULT_ANTHROPIC_FAST;
}

function anthropicModel(stage: LlmStage): string {
  if (stage === "write" || stage === "judge") return anthropicStrongModel();
  return anthropicFastModel();
}

const FAIL_FAST = new Set([400, 401, 403, 404]);
let modelsChecked = false;

export async function validateAnthropicModels(fetchImpl: typeof fetch = fetch): Promise<void> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return;
  if (modelsChecked && fetchImpl === fetch) return;
  const models = [anthropicStrongModel(), anthropicFastModel()];
  for (const model of models) {
    const response = await fetchImpl(`https://api.anthropic.com/v1/models/${encodeURIComponent(model)}`, {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
    });
    if (FAIL_FAST.has(response.status)) {
      throw new Error(`Anthropic model ${model} failed validation (${response.status}).`);
    }
    if (!response.ok) {
      throw new Error(`Anthropic model ${model} could not be validated (${response.status}).`);
    }
  }
  if (fetchImpl === fetch) modelsChecked = true;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function llmErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const status = (error as { status?: unknown }).status;
  if (typeof status === "number") return status;
  const message = error instanceof Error ? error.message : "";
  const match = message.match(/\((\d{3})\)/);
  return match ? Number(match[1]) : undefined;
}

export function isRetryableLlmError(error: unknown): boolean {
  const status = llmErrorStatus(error);
  return status === 429 || (status !== undefined && status >= 500);
}

export async function withLlmRetries<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= 2; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isRetryableLlmError(error) || attempt === 2) throw error;
      await sleep(400 * 2 ** attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("LLM request failed");
}

function jsonSchemaFromZod(schema: z.ZodType): Record<string, unknown> {
  const format = zodOutputFormat(schema);
  return format.schema as Record<string, unknown>;
}

async function completeAnthropic<T>(
  schema: z.ZodType<T>,
  system: string,
  user: string,
  stage: LlmStage,
  cacheText?: string,
): Promise<T> {
  await validateAnthropicModels();
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 25000, maxRetries: 0 });
  const model = anthropicModel(stage);
  const inputSchema = jsonSchemaFromZod(schema);

  return withLlmRetries(async () => {
    try {
      const message = await client.messages.create({
        model,
        max_tokens: stage === "write" ? 4000 : 2500,
        system: [
          {
            type: "text",
            text: system,
            cache_control: { type: "ephemeral" },
          },
        ],
        tools: [
          {
            name: "emit_json",
            description: "Return the structured result for this pipeline stage.",
            input_schema: inputSchema as Anthropic.Tool.InputSchema,
            strict: true,
            cache_control: { type: "ephemeral" },
          },
        ],
        tool_choice: { type: "tool", name: "emit_json" },
        messages: [
          {
            role: "user",
            content: [
              ...(cacheText
                ? [
                    {
                      type: "text" as const,
                      text: cacheText,
                      cache_control: { type: "ephemeral" as const },
                    },
                  ]
                : []),
              { type: "text" as const, text: user },
            ],
          },
        ],
      });
      addUsage(
        message.usage?.input_tokens ?? estimateTokens(`${system}\n${user}`),
        message.usage?.output_tokens ?? estimateTokens(JSON.stringify(message.content)),
      );
      const tool = message.content.find((block) => block.type === "tool_use");
      if (tool && tool.type === "tool_use") {
        return schema.parse(tool.input);
      }
      const text = message.content.find((block) => block.type === "text");
      if (text && text.type === "text") {
        return schema.parse(JSON.parse(text.text));
      }
      throw new Error("Claude returned no structured output");
    } catch (error) {
      if (!isRetryableLlmError(error) && llmErrorStatus(error) !== undefined) throw error;
      try {
        const parsed = await client.messages.parse({
          model,
          max_tokens: stage === "write" ? 4000 : 2500,
          system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
          messages: [
            {
              role: "user",
              content: [
                ...(cacheText
                  ? [{ type: "text" as const, text: cacheText, cache_control: { type: "ephemeral" as const } }]
                  : []),
                { type: "text" as const, text: user },
              ],
            },
          ],
          output_config: { format: zodOutputFormat(schema) },
        });
        if (parsed.parsed_output) return schema.parse(parsed.parsed_output);
      } catch (fallbackError) {
        throw fallbackError;
      }
      throw error;
    }
  });
}

async function completeOpenAiCompatible<T>(
  schema: z.ZodType<T>,
  system: string,
  user: string,
  temperature: number,
): Promise<T> {
  const openai = process.env.OPENAI_API_KEY?.trim();
  const groq = process.env.GROQ_API_KEY?.trim();
  const apiKey = openai || groq;
  if (!apiKey) throw new Error("No OpenAI-compatible API key configured");
  const baseUrl = (
    process.env.OPENAI_BASE_URL?.trim() ||
    (openai ? "https://api.openai.com/v1" : "https://api.groq.com/openai/v1")
  ).replace(/\/$/, "");
  const model =
    process.env.OPENAI_MODEL?.trim() || (openai ? "gpt-4o-mini" : "llama-3.3-70b-versatile");

  return withLlmRetries(async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
      });
      if (!response.ok) {
        const error = new Error(`LLM request failed (${response.status})`) as Error & { status: number };
        error.status = response.status;
        throw error;
      }
      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const content = payload.choices?.[0]?.message?.content;
      addUsage(
        payload.usage?.prompt_tokens ?? estimateTokens(`${system}\n${user}`),
        payload.usage?.completion_tokens ?? estimateTokens(content ?? ""),
      );
      if (!content) throw new Error("LLM returned an empty response");
      return schema.parse(JSON.parse(content));
    } finally {
      clearTimeout(timer);
    }
  });
}

export async function completeJson<T>(options: {
  schema: z.ZodType<T>;
  system: string;
  user: string;
  stage: LlmStage;
  cacheText?: string;
  temperature?: number;
}): Promise<T> {
  if (activeProvider() === "anthropic") {
    return completeAnthropic(options.schema, options.system, options.user, options.stage, options.cacheText);
  }
  return completeOpenAiCompatible(
    options.schema,
    options.system,
    options.cacheText ? `${options.cacheText}\n\n${options.user}` : options.user,
    options.temperature ?? (options.stage === "judge" ? 0 : 0.2),
  );
}
