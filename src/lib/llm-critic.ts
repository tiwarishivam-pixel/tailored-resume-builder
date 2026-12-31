import { z } from "zod";
import { completeJson } from "./llm/provider";
import type { JdAnalysis, Profile, TailoredResume } from "./schema";

export async function completeJsonForCritic<T>(
  schema: z.ZodType<T>,
  profile: Profile,
  analysis: JdAnalysis,
  resume: TailoredResume,
): Promise<T> {
  return completeJson({
    schema,
    system:
      "You are a recruiter scoring a resume against a job description. Score relevance, specificity, clarity, professionalism, and humanTone from 1 to 5. Return JSON only.",
    user: JSON.stringify({ analysis, resume }),
    stage: "judge",
    cacheText: JSON.stringify(profile),
    temperature: 0,
  });
}
