import type { JdAnalysis, Profile } from "./schema";
import { normalize, unique } from "./text";

export const SHORT_SKILLS = new Set([
  "go",
  "c",
  "r",
  "ai",
  "ml",
  "sql",
  "js",
  "ts",
  "ui",
  "ux",
  "qa",
  "hr",
  "pm",
  "bi",
  "ci",
  "cd",
  "aws",
  "gcp",
]);

const STOP = new Set([
  "and",
  "the",
  "for",
  "with",
  "from",
  "that",
  "this",
  "have",
  "must",
  "role",
  "strong",
  "similar",
  "experience",
  "programming",
  "relational",
  "database",
  "databases",
  "frontend",
  "backend",
  "using",
  "into",
  "or",
  "a",
  "an",
  "of",
  "in",
  "to",
]);

export type FitBreakdown = {
  score: number;
  mustMatched: number;
  mustTotal: number;
  summary: string;
  matched: string[];
  missing: string[];
  niceMatched: string[];
  niceMissing: string[];
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function hasWord(text: string, token: string): boolean {
  const hay = ` ${normalize(text)} `;
  const key = normalize(token);
  if (!key) return false;
  const pattern = new RegExp(`(?:^|[^a-z0-9+#])${escapeRegExp(key)}(?:$|[^a-z0-9+#])`, "i");
  return pattern.test(hay);
}

export function skillMatches(requirement: string, text: string): boolean {
  const alternatives = requirement.split(/\bor\b/i).map((part) => part.trim()).filter(Boolean);
  if (alternatives.length > 1) return alternatives.some((part) => skillMatches(part, text));
  const key = normalize(requirement);
  if (!key) return false;
  if (hasWord(text, key) || normalize(text).includes(` ${key} `) || normalize(text) === key) return true;
  if (SHORT_SKILLS.has(key)) return hasWord(text, key);
  const parts = key.split(" ").filter((part) => (part.length > 2 || SHORT_SKILLS.has(part)) && !STOP.has(part));
  if (parts.length === 0) return hasWord(text, key);
  if (parts.length === 1) return hasWord(text, parts[0]!);
  const hits = parts.filter((part) => hasWord(text, part)).length;
  return hits > parts.length / 2;
}

export function profileCorpus(profile: Profile): string {
  return [
    profile.summary,
    profile.contact.fullName,
    ...profile.skills.flatMap((group) => group.items),
    ...profile.experience.flatMap((item) => [item.title, item.company, ...item.bullets]),
    ...profile.projects.flatMap((item) => [item.name, item.role, ...item.tech, ...item.bullets]),
    ...profile.education.flatMap((item) => [item.degree, item.field, item.school, ...item.highlights]),
    ...profile.certifications.map((item) => item.name),
    ...profile.achievements.flatMap((item) => [item.title, item.description]),
  ].join(" ");
}

export function scoreFit(profile: Profile, analysis: Pick<JdAnalysis, "mustHave" | "niceToHave" | "keywords">): FitBreakdown {
  const corpus = profileCorpus(profile);
  const must = unique(analysis.mustHave.map((item) => item.trim()).filter(Boolean));
  const nice = unique(analysis.niceToHave.map((item) => item.trim()).filter(Boolean));
  const matched = must.filter((item) => skillMatches(item, corpus));
  const missing = must.filter((item) => !skillMatches(item, corpus));
  const niceMatched = nice.filter((item) => skillMatches(item, corpus));
  const niceMissing = nice.filter((item) => !skillMatches(item, corpus));
  const mustRatio = must.length ? matched.length / must.length : 1;
  const niceRatio = nice.length ? niceMatched.length / nice.length : 1;
  const keywordHits = unique(analysis.keywords).filter((item) => skillMatches(item, corpus)).length;
  const keywordRatio = analysis.keywords.length ? keywordHits / analysis.keywords.length : mustRatio;
  const score = Math.round((mustRatio * 0.6 + niceRatio * 0.15 + keywordRatio * 0.25) * 100);
  return {
    score,
    mustMatched: matched.length,
    mustTotal: must.length,
    summary: `${matched.length} of ${must.length || 0} must-have skills matched`,
    matched,
    missing,
    niceMatched,
    niceMissing,
  };
}

export function requirementsFromText(text: string): string[] {
  const tokens = normalize(text).split(" ").filter(Boolean);
  const found: string[] = [];
  for (const token of tokens) {
    if (SHORT_SKILLS.has(token) || token.length > 2) found.push(token);
  }
  return unique(found).slice(0, 24);
}

export function scoreProfileAgainstText(profile: Profile, text: string): FitBreakdown {
  const requirements = requirementsFromText(text);
  return scoreFit(profile, { mustHave: requirements.slice(0, 8), niceToHave: [], keywords: requirements });
}

export function shortJobTitle(text: string): string {
  const first = text
    .split(/\n/)
    .map((line) => line.trim())
    .find(Boolean) || "Role";
  const cleaned = first.replace(/\s+[—–-]\s+.*$/, "").replace(/[—–].*$/, "").trim();
  if (cleaned.length > 0 && cleaned.length <= 80 && cleaned.split(/\s+/).length <= 12) return cleaned;
  const role = text.match(
    /\b((?:senior|junior|staff|lead|principal)?\s*(?:software|backend|frontend|full[- ]stack|data|product|marketing|design)?\s*(?:engineer|developer|designer|manager|analyst|intern|associate)s?)\b/i,
  );
  if (role?.[1]) return role[1].replace(/\s+/g, " ").trim();
  return cleaned.slice(0, 72).trim() || "Role";
}
