import { z } from "zod";
import { llmMode } from "../llm";
import type { JdAnalysis, Profile, TailoredResume } from "../schema";
import { overlapScore } from "../text";
import type { CriticScore, GateResult } from "./types";

const criticSchema = z.object({
  relevance: z.number().min(1).max(5),
  specificity: z.number().min(1).max(5),
  clarity: z.number().min(1).max(5),
  professionalism: z.number().min(1).max(5),
  humanTone: z.number().min(1).max(5),
  notes: z.array(z.string()).max(8),
});

export const CRITIC_THRESHOLD = 3.5;

function average(score: Omit<CriticScore, "average" | "notes">): number {
  return Number(
    ((score.relevance + score.specificity + score.clarity + score.professionalism + score.humanTone) / 5).toFixed(2),
  );
}

export function deterministicCritic(
  profile: Profile,
  analysis: JdAnalysis,
  resume: TailoredResume,
  gates: GateResult[],
): CriticScore {
  const keys = [...analysis.mustHave, ...analysis.keywords];
  const relevance = 2 + Math.min(3, overlapScore(JSON.stringify(resume), keys) * 6);
  const bullets = [
    ...resume.experience.flatMap((item) => item.bullets),
    ...resume.projects.flatMap((item) => item.bullets),
  ];
  const specific = bullets.filter((bullet) => /\d/.test(bullet.text) || overlapScore(bullet.text, keys) > 0).length;
  const specificity = bullets.length ? Math.max(3, 2 + Math.min(3, (specific / bullets.length) * 3)) : 3.2;
  const clarity = bullets.every((bullet) => bullet.text.length <= 220) ? 4.4 : 3.2;
  const professionalism = gates.every((gate) => gate.ok) ? 4.6 : 2.8;
  const humanTone = gates.find((gate) => gate.id === "ai-tell")?.ok ? 4.5 : 2.5;
  const base = {
    relevance: Number(relevance.toFixed(2)),
    specificity: Number(specificity.toFixed(2)),
    clarity,
    professionalism,
    humanTone,
  };
  return {
    ...base,
    average: average(base),
    notes: [`Scored against ${profile.contact.fullName || "the profile"} and the ${analysis.title || "target"} JD.`],
  };
}

export async function judgeResume(
  profile: Profile,
  analysis: JdAnalysis,
  resume: TailoredResume,
  gates: GateResult[],
): Promise<CriticScore> {
  if (llmMode() === "demo") return deterministicCritic(profile, analysis, resume, gates);
  const { completeJsonForCritic } = await import("../llm-critic");
  try {
    const judged = await completeJsonForCritic(criticSchema, profile, analysis, resume);
    const base = {
      relevance: judged.relevance,
      specificity: judged.specificity,
      clarity: judged.clarity,
      professionalism: judged.professionalism,
      humanTone: judged.humanTone,
    };
    return { ...base, average: average(base), notes: judged.notes };
  } catch {
    return deterministicCritic(profile, analysis, resume, gates);
  }
}

export function criticPassed(score: CriticScore): boolean {
  return (
    score.average >= CRITIC_THRESHOLD &&
    score.relevance >= 3 &&
    score.specificity >= 3 &&
    score.clarity >= 3 &&
    score.professionalism >= 3 &&
    score.humanTone >= 3
  );
}
