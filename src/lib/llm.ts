import { z } from "zod";
import {
  jdAnalysisSchema,
  profileSchema,
  tailoredResumeSchema,
  templateRecommendationSchema,
  type JdAnalysis,
  type Profile,
  type TailoredResume,
  type TemplateRecommendation,
} from "./schema";
import { mockAnalyzeJd, mockCoverLetter, mockParseResume, mockRecommendTemplate, mockTailor } from "./mock-llm";
import { STYLE_PROMPT } from "./ai-tell-config";
import type { AiTellIssue } from "./ai-tell";

export type LlmMode = "live" | "demo";

export function llmMode(): LlmMode {
  return process.env.OPENAI_API_KEY?.trim() || process.env.GROQ_API_KEY?.trim() ? "live" : "demo";
}

function providerConfig(): { apiKey: string; baseUrl: string; model: string } | null {
  const openai = process.env.OPENAI_API_KEY?.trim();
  if (openai) {
    return {
      apiKey: openai,
      baseUrl: (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, ""),
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    };
  }
  const groq = process.env.GROQ_API_KEY?.trim();
  if (groq) {
    return {
      apiKey: groq,
      baseUrl: (process.env.OPENAI_BASE_URL?.trim() || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
      model: process.env.OPENAI_MODEL?.trim() || "llama-3.3-70b-versatile",
    };
  }
  return null;
}

async function completeJson<T>(schema: z.ZodType<T>, system: string, user: string): Promise<T> {
  const config = providerConfig();
  if (!config) throw new Error("No LLM API key configured");
  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${config.apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`LLM request failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLM returned an empty response");
  const parsed = JSON.parse(content) as unknown;
  return schema.parse(parsed);
}

const PARSE_SYSTEM = `You extract a resume into JSON that matches the given schema.
Rules:
- Copy facts only. Do not invent employers, degrees, skills, dates, or numbers.
- Keep original numbers exactly.
- Use empty strings or empty arrays when a field is missing.
- Give every item a short stable id.
Return only JSON.`;

const JD_SYSTEM = `Analyze a job description into JSON.
Extract must-have skills, nice-to-have skills, keywords, seniority, role type, and domain.
Do not invent requirements that are not in the text.
Return only JSON.`;

const TAILOR_SYSTEM = `You tailor a master profile to a job description.
HARD RULES:
- Never add a skill, employer, degree, certification, project, or number that is not in the profile.
- You may select, drop, reorder, and rewrite bullets.
- Rewrite as action verb + impact. Keep a number only if that number is already in the source bullet or profile.
- Every experience, project, education, achievement, certification, skill group, and extra must keep its source id.
- Contact fields must be copied unchanged from the profile.
- summarySource must be the original profile summary.
- Each bullet must include sourceText copied from the original bullet.
${STYLE_PROMPT}
Return only JSON matching the tailored resume schema.`;

const TEMPLATE_SYSTEM = `Recommend a resume template and section order.
Choose from the provided template ids only.
Prefer education and projects first for freshers, experience first for experienced candidates, skills and projects for technical roles, summary and achievements for business roles.
Return only JSON.`;

const COVER_SYSTEM = `Write a short cover letter of 120-160 words using only facts from the profile and job description.
Do not invent skills, employers, or numbers.
${STYLE_PROMPT}
The letter may use first person. Keep it plain and specific.
Return JSON: {"letter": "..."}.`;

export async function parseResumeText(text: string): Promise<Profile> {
  if (llmMode() === "demo") return mockParseResume(text);
  return completeJson(
    profileSchema,
    PARSE_SYSTEM,
    `Schema keys: contact, summary, education, experience, projects, skills, achievements, certifications, extras.\n\nResume text:\n${text.slice(0, 20000)}`,
  );
}

export async function analyzeJobDescription(text: string): Promise<JdAnalysis> {
  if (llmMode() === "demo") return mockAnalyzeJd(text);
  return completeJson(jdAnalysisSchema, JD_SYSTEM, text.slice(0, 20000));
}

export async function tailorResume(profile: Profile, analysis: JdAnalysis, jdText: string): Promise<TailoredResume> {
  if (llmMode() === "demo") return mockTailor(profile, analysis);
  return completeJson(
    tailoredResumeSchema,
    TAILOR_SYSTEM,
    JSON.stringify({ profile, analysis, jdText: jdText.slice(0, 12000) }),
  );
}

export async function recommendTemplate(
  profile: Profile,
  analysis: JdAnalysis,
  templateIds: string[],
): Promise<TemplateRecommendation> {
  if (llmMode() === "demo") return mockRecommendTemplate(profile, analysis, templateIds);
  return completeJson(
    templateRecommendationSchema,
    TEMPLATE_SYSTEM,
    JSON.stringify({ profileSummary: profile.summary, experienceCount: profile.experience.length, analysis, templateIds }),
  );
}

export async function writeCoverLetter(profile: Profile, analysis: JdAnalysis, tailored: TailoredResume): Promise<string> {
  if (llmMode() === "demo") return mockCoverLetter(profile, analysis);
  const result = await completeJson(
    z.object({ letter: z.string().max(2000) }),
    COVER_SYSTEM,
    JSON.stringify({ profile, analysis, tailoredSummary: tailored.summary }),
  );
  return result.letter.trim();
}

export async function rewriteField(text: string, issues: AiTellIssue[], sourceText: string): Promise<string> {
  if (llmMode() === "demo") return text;
  const result = await completeJson(
    z.object({ text: z.string().max(4000) }),
    `Rewrite one resume field so it passes a style check.
Keep every fact and number from the source. Do not add new claims.
${STYLE_PROMPT}
Return JSON: {"text": "..."}.`,
    JSON.stringify({ text, sourceText, issues }),
  );
  return result.text.trim();
}
