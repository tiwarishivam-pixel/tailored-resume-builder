import type { JdAnalysis, Profile, TailoredResume } from "./schema";
import { normalize, unique } from "./text";
import { scoreFit, skillMatches } from "./fit-score";

export type KeywordReport = {
  covered: string[];
  missing: string[];
  score: number;
};

function resumeText(tailored: TailoredResume): string {
  return normalize(JSON.stringify(tailored));
}

function keywordHit(hay: string, key: string): boolean {
  return skillMatches(key, hay);
}

export function keywordReport(analysis: JdAnalysis, tailored: TailoredResume): KeywordReport {
  const keys = unique([...analysis.mustHave, ...analysis.keywords]).slice(0, 24);
  const hay = resumeText(tailored);
  const covered: string[] = [];
  const missing: string[] = [];
  for (const key of keys) {
    if (keywordHit(hay, key)) covered.push(key);
    else missing.push(key);
  }
  const scored = scoreFit(
    {
      contact: {
        fullName: "",
        email: "",
        phone: "",
        location: "",
        linkedin: "",
        github: "",
        portfolio: "",
        website: "",
      },
      summary: hay,
      education: [],
      experience: [],
      projects: [],
      skills: [],
      achievements: [],
      certifications: [],
      extras: [],
    },
    analysis,
  );
  return { covered, missing, score: scored.score };
}

export function profileHasKeyword(profile: Profile, keyword: string): boolean {
  return normalize(JSON.stringify(profile)).includes(normalize(keyword));
}
