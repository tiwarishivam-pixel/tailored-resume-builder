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
import { completeJson, llmMode } from "./llm/provider";
import { cachedEmbedding, readCache, writeCache } from "./pipeline/cache";
import { UNTRUSTED_RULES, withUntrustedRules, wrapUntrusted } from "./llm/untrusted";

export { llmMode, activeProvider } from "./llm/provider";

const PARSE_SYSTEM = `You extract a resume into JSON that matches the given schema.
Rules:
- Copy facts only. Do not invent employers, degrees, skills, dates, or numbers.
- Keep original numbers exactly.
- Use empty strings or empty arrays when a field is missing.
- Give every item a short stable id.
Return only JSON.
${UNTRUSTED_RULES}`;

const JD_SYSTEM = `Analyze a job description into JSON.
Extract must-have skills, nice-to-have skills, keywords, ATS keywords, seniority, role type, and domain.
Do not invent requirements that are not in the text.
Return only JSON.
${UNTRUSTED_RULES}`;

const EVIDENCE_SYSTEM = `Map each job requirement to profile item ids.
Use only ids that appear in the profile. If nothing supports a requirement, return an empty evidenceIds list.
Never invent evidence.
Return JSON: {"links":[{"requirement":"...","kind":"must"|"nice","evidenceIds":["..."]}]}`;

const TAILOR_SYSTEM = `You tailor a master profile to a job description.
HARD RULES:
- Never add a skill, employer, degree, certification, project, or number that is not in the profile.
- You may select, drop, reorder, and rewrite bullets.
- Rewrite as action verb + impact. Keep a number only if that number is already in the source bullet or profile.
- Every experience, project, education, achievement, certification, skill group, and extra must keep its source id.
- Contact fields must be copied unchanged from the profile.
- summarySource must be the original profile summary.
- Each bullet must include sourceText copied from the original bullet and sourceIds pointing at the profile item.
- Use only facts relevant to this job description. Do not dump the whole profile.
${STYLE_PROMPT}
Return only JSON matching the tailored resume schema.`;

const TEMPLATE_SYSTEM = `Recommend a resume template and section order.
Choose from the provided template ids only.
Prefer education and projects first for freshers, experience first for experienced candidates, skills and projects for technical roles, summary and achievements for business roles.
Return only JSON.
${UNTRUSTED_RULES}`;

const COVER_SYSTEM = `Write a short cover letter of 120-160 words using only facts from the profile and job description.
Do not invent skills, employers, or numbers.
${STYLE_PROMPT}
The letter may use first person. Keep it plain and specific.
Return JSON: {"letter": "..."}.`;

export async function parseResumeText(text: string): Promise<Profile> {
  const cached = await readCache<Profile>("profile", text);
  if (cached) return cached;
  const profile =
    llmMode() === "demo"
      ? mockParseResume(text)
      : await completeJson({
          schema: profileSchema,
          system: withUntrustedRules(PARSE_SYSTEM),
          user: `Schema keys: contact, summary, education, experience, projects, skills, achievements, certifications, extras.\n\n${wrapUntrusted("Imported resume or connector text:", text.slice(0, 20000))}`,
          stage: "extract",
        });
  await writeCache("profile", text, profile);
  await cachedEmbedding(text);
  return profile;
}

export async function analyzeJobDescription(text: string): Promise<JdAnalysis> {
  const cached = await readCache<JdAnalysis>("jd", text);
  if (cached) return cached;
  const analysis =
    llmMode() === "demo"
      ? mockAnalyzeJd(text)
      : await completeJson({
          schema: jdAnalysisSchema,
          system: withUntrustedRules(JD_SYSTEM),
          user: wrapUntrusted("Job description:", text.slice(0, 20000)),
          stage: "jd",
        });
  await writeCache("jd", text, analysis);
  await cachedEmbedding(text);
  return analysis;
}

export async function mapEvidenceWithLlm(
  profile: Profile,
  analysis: JdAnalysis,
): Promise<Array<{ requirement: string; kind: "must" | "nice"; evidenceIds: string[] }>> {
  const schema = z.object({
    links: z.array(
      z.object({
        requirement: z.string(),
        kind: z.enum(["must", "nice"]),
        evidenceIds: z.array(z.string()),
      }),
    ),
  });
  const result = await completeJson({
    schema,
    system: EVIDENCE_SYSTEM,
    user: JSON.stringify({ analysis, profileIds: profile }),
    stage: "evidence",
    cacheText: JSON.stringify(profile),
  });
  return result.links;
}

export async function tailorResume(profile: Profile, analysis: JdAnalysis, jdText: string): Promise<TailoredResume> {
  if (llmMode() === "demo") return mockTailor(profile, analysis);
  return completeJson({
    schema: tailoredResumeSchema,
    system: withUntrustedRules(TAILOR_SYSTEM),
    user: `${JSON.stringify({ analysis })}\n${wrapUntrusted("Job description:", jdText.slice(0, 12000))}`,
    stage: "write",
    cacheText: JSON.stringify(profile),
  });
}

export async function recommendTemplate(
  profile: Profile,
  analysis: JdAnalysis,
  templateIds: string[],
): Promise<TemplateRecommendation> {
  if (llmMode() === "demo") return mockRecommendTemplate(profile, analysis, templateIds);
  return completeJson({
    schema: templateRecommendationSchema,
    system: TEMPLATE_SYSTEM,
    user: JSON.stringify({
      profileSummary: profile.summary,
      experienceCount: profile.experience.length,
      analysis,
      templateIds,
    }),
    stage: "jd",
    cacheText: JSON.stringify(profile),
  });
}

export async function writeCoverLetter(profile: Profile, analysis: JdAnalysis, tailored: TailoredResume): Promise<string> {
  if (llmMode() === "demo") return mockCoverLetter(profile, analysis);
  const result = await completeJson({
    schema: z.object({ letter: z.string().max(2000) }),
    system: COVER_SYSTEM,
    user: JSON.stringify({ analysis, tailoredSummary: tailored.summary }),
    stage: "write",
    cacheText: JSON.stringify(profile),
  });
  return result.letter.trim();
}

export async function judgeFabrication(
  profile: Profile,
  resume: TailoredResume,
): Promise<{ ok: boolean; issues: string[] }> {
  const result = await completeJson({
    schema: z.object({
      ok: z.boolean(),
      issues: z.array(z.string()).max(12),
    }),
    system: `You judge whether a tailored resume invents facts.
Compare the resume only with the profile. Flag any employer, title, degree, skill, certification, project, or number that is not supported by the profile.
Return JSON: {"ok": boolean, "issues": string[]}.`,
    user: JSON.stringify({ resume }),
    stage: "judge",
    cacheText: JSON.stringify(profile),
    temperature: 0,
  });
  return result;
}

export async function rewriteField(text: string, issues: AiTellIssue[], sourceText: string): Promise<string> {
  if (llmMode() === "demo") return text;
  const result = await completeJson({
    schema: z.object({ text: z.string().max(4000) }),
    system: `Rewrite one resume field so it passes a style check.
Keep every fact and number from the source. Do not add new claims.
${STYLE_PROMPT}
Return JSON: {"text": "..."}.`,
    user: JSON.stringify({ text, sourceText, issues }),
    stage: "repair",
  });
  return result.text.trim();
}
