import type { JdAnalysis, Profile, TailoredResume } from "./schema";
import { normalize, unique } from "./text";

export type KeywordReport = {
  covered: string[];
  missing: string[];
  score: number;
};

function resumeText(tailored: TailoredResume): string {
  return normalize(JSON.stringify(tailored));
}

export function keywordReport(analysis: JdAnalysis, tailored: TailoredResume): KeywordReport {
  const keys = unique([...analysis.mustHave, ...analysis.keywords]).slice(0, 24);
  const hay = resumeText(tailored);
  const covered: string[] = [];
  const missing: string[] = [];
  for (const key of keys) {
    if (hay.includes(normalize(key))) covered.push(key);
    else missing.push(key);
  }
  const must = unique(analysis.mustHave);
  const mustHits = must.filter((key) => hay.includes(normalize(key))).length;
  const mustScore = must.length ? mustHits / must.length : 1;
  const keyScore = keys.length ? covered.length / keys.length : 1;
  const score = Math.round((mustScore * 0.7 + keyScore * 0.3) * 100);
  return { covered, missing, score };
}

export function profileHasKeyword(profile: Profile, keyword: string): boolean {
  return normalize(JSON.stringify(profile)).includes(normalize(keyword));
}
