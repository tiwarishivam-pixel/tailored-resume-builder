import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { checkFabrication } from "../fabrication";
import { lintResume } from "../ai-tell";
import {
  activeProvider,
  anthropicFastModel,
  anthropicStrongModel,
  llmMode,
} from "../llm/provider";
import type { JdAnalysis, Profile, TailoredResume } from "../schema";
import { overlapScore } from "../text";

const judgeSchema = z.object({
  relevance: z.number().min(1).max(5),
  grounding: z.number().min(1).max(5),
  specificity: z.number().min(1).max(5),
  jdFit: z.number().min(1).max(5),
  humanTone: z.number().min(1).max(5),
  notes: z.array(z.string()).max(6),
});

export type CrossJudgeScore = z.infer<typeof judgeSchema> & {
  average: number;
  provider: string;
  model: string;
  writerProvider: string;
  writerModel: string;
};

export type JudgeChoice = {
  provider: "demo" | "openai" | "groq" | "anthropic";
  model: string;
};

const RUBRIC = `Grade this resume against the job description.
Use a strict 1 to 5 score for relevance, grounding, specificity, jdFit, and humanTone.
Grounding is 1 if any skill, employer, number, or tool is missing from the profile.
Do not reward invented claims.
Return only JSON.`;

export function writerModel(): string {
  const provider = activeProvider();
  if (provider === "anthropic") return anthropicStrongModel();
  if (provider === "openai") return process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  if (provider === "groq") return process.env.OPENAI_MODEL?.trim() || "llama-3.3-70b-versatile";
  return "demo-writer";
}

export function chooseJudge(): JudgeChoice {
  const writer = activeProvider();
  if (llmMode() === "demo") return { provider: "demo", model: "rubric" };
  if (writer !== "openai" && process.env.OPENAI_API_KEY?.trim()) {
    return { provider: "openai", model: process.env.OPENAI_JUDGE_MODEL?.trim() || "gpt-4o-mini" };
  }
  if (writer !== "groq" && process.env.GROQ_API_KEY?.trim()) {
    return { provider: "groq", model: process.env.GROQ_JUDGE_MODEL?.trim() || "llama-3.3-70b-versatile" };
  }
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    const other = writerModel() === anthropicFastModel() ? anthropicStrongModel() : anthropicFastModel();
    return { provider: "anthropic", model: other };
  }
  return { provider: "demo", model: "rubric" };
}

function average(score: z.infer<typeof judgeSchema>): number {
  return Number(((score.relevance + score.grounding + score.specificity + score.jdFit + score.humanTone) / 5).toFixed(2));
}

export function rubricJudge(profile: Profile, analysis: JdAnalysis, resume: TailoredResume): z.infer<typeof judgeSchema> {
  const keys = [...analysis.mustHave, ...analysis.keywords];
  const text = JSON.stringify(resume);
  const relevance = Math.max(1, Math.min(5, 2 + overlapScore(text, keys) * 4));
  const grounding = checkFabrication(profile, resume).ok ? 5 : 1;
  const bullets = [...resume.experience, ...resume.projects].flatMap((item) => item.bullets);
  const specific = bullets.filter((bullet) => /\d/.test(bullet.text)).length;
  const specificity = bullets.length ? Math.max(1, Math.min(5, 2 + (specific / bullets.length) * 3)) : 2;
  const jdFit = Math.max(1, Math.min(5, 2 + overlapScore(text, analysis.mustHave) * 4));
  const humanTone = lintResume(resume).report.ok ? 4.5 : 2;
  return {
    relevance: Number(relevance.toFixed(2)),
    grounding,
    specificity: Number(specificity.toFixed(2)),
    jdFit: Number(jdFit.toFixed(2)),
    humanTone,
    notes: grounding < 5 ? ["A claim does not trace to the profile."] : ["Rubric grade from the profile and job description."],
  };
}

async function judgeWithOpenAiCompatible(
  choice: JudgeChoice,
  profile: Profile,
  analysis: JdAnalysis,
  resume: TailoredResume,
): Promise<z.infer<typeof judgeSchema>> {
  const apiKey = choice.provider === "openai" ? process.env.OPENAI_API_KEY?.trim() : process.env.GROQ_API_KEY?.trim();
  if (!apiKey) throw new Error("Judge key is missing.");
  const baseUrl = (choice.provider === "openai" ? "https://api.openai.com/v1" : "https://api.groq.com/openai/v1").replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: choice.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: RUBRIC },
        { role: "user", content: JSON.stringify({ profile, analysis, resume }) },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Judge request failed (${response.status}).`);
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return judgeSchema.parse(JSON.parse(payload.choices?.[0]?.message?.content ?? "{}"));
}

async function judgeWithAnthropic(
  model: string,
  profile: Profile,
  analysis: JdAnalysis,
  resume: TailoredResume,
): Promise<z.infer<typeof judgeSchema>> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 25000, maxRetries: 0 });
  const message = await client.messages.create({
    model,
    max_tokens: 800,
    system: [{ type: "text", text: RUBRIC, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: JSON.stringify({ profile, analysis, resume }) }],
  });
  const text = message.content.find((block) => block.type === "text");
  if (!text || text.type !== "text") throw new Error("Judge returned no text.");
  return judgeSchema.parse(JSON.parse(text.text));
}

export async function crossJudge(profile: Profile, analysis: JdAnalysis, resume: TailoredResume): Promise<CrossJudgeScore> {
  const choice = chooseJudge();
  let graded = rubricJudge(profile, analysis, resume);
  if (choice.provider === "openai" || choice.provider === "groq") {
    graded = await judgeWithOpenAiCompatible(choice, profile, analysis, resume).catch(() => graded);
  } else if (choice.provider === "anthropic") {
    graded = await judgeWithAnthropic(choice.model, profile, analysis, resume).catch(() => graded);
  }
  return {
    ...graded,
    average: average(graded),
    provider: choice.provider,
    model: choice.model,
    writerProvider: activeProvider(),
    writerModel: writerModel(),
  };
}
