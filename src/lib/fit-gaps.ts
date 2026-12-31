import { analyzeJobDescription } from "./llm";
import { mapEvidence } from "./pipeline/evidence";
import type { JdAnalysis, Profile } from "./schema";
import { normalize } from "./text";

export type GapItem = {
  keyword: string;
  kind: "must" | "nice" | "keyword";
  status: "mapped" | "gap";
  evidence: Array<{ id: string; label: string; kind: "project" | "experience" | "skill" | "education" | "other" }>;
};

export type FitReport = {
  score: number;
  analysis: JdAnalysis;
  covered: string[];
  missing: string[];
  items: GapItem[];
};

function catalog(profile: Profile) {
  return [
    ...profile.projects.map((item) => ({
      id: item.id,
      label: item.name,
      kind: "project" as const,
      text: `${item.name} ${item.role} ${item.tech.join(" ")} ${item.bullets.join(" ")}`,
    })),
    ...profile.experience.map((item) => ({
      id: item.id,
      label: `${item.title} at ${item.company}`,
      kind: "experience" as const,
      text: `${item.title} ${item.company} ${item.bullets.join(" ")}`,
    })),
    ...profile.skills.map((item) => ({
      id: item.id,
      label: item.category,
      kind: "skill" as const,
      text: `${item.category} ${item.items.join(" ")}`,
    })),
    ...profile.education.map((item) => ({
      id: item.id,
      label: `${item.degree} ${item.field}`.trim() || item.school,
      kind: "education" as const,
      text: `${item.degree} ${item.field} ${item.school} ${item.highlights.join(" ")}`,
    })),
  ];
}

const FIT_STOP = new Set([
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
  "frontend",
  "relational",
  "databases",
  "written",
  "communication",
  "clear",
  "using",
  "into",
]);

function hits(keyword: string, text: string): boolean {
  const key = normalize(keyword);
  const hay = normalize(text);
  if (!key) return false;
  if (hay.includes(key)) return true;
  const parts = key.split(" ").filter((part) => part.length > 2 && !FIT_STOP.has(part));
  if (parts.length === 0) return false;
  if (parts.every((part) => hay.includes(part))) return true;
  return parts.some((part) => part.length > 2 && hay.includes(part));
}

export async function buildFitReport(profile: Profile, jdText: string): Promise<FitReport> {
  const analysis = await analyzeJobDescription(jdText);
  const evidence = await mapEvidence(profile, analysis);
  const itemsCatalog = catalog(profile);
  const seen = new Set<string>();
  const keys: Array<{ keyword: string; kind: GapItem["kind"] }> = [];
  for (const item of [
    ...analysis.mustHave.map((keyword) => ({ keyword, kind: "must" as const })),
    ...analysis.niceToHave.map((keyword) => ({ keyword, kind: "nice" as const })),
    ...analysis.keywords.map((keyword) => ({ keyword, kind: "keyword" as const })),
  ]) {
    const key = item.keyword.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    keys.push(item);
  }

  const items: GapItem[] = keys.map(({ keyword, kind }) => {
    const mapped = itemsCatalog.filter((item) => hits(keyword, item.text));
    const evidenceLink = evidence.links.find((link) => normalize(link.requirement) === normalize(keyword));
    const fromEvidence = (evidenceLink?.evidenceIds ?? [])
      .map((id) => itemsCatalog.find((item) => item.id === id))
      .filter((item): item is (typeof itemsCatalog)[number] => Boolean(item));
    const evidenceItems = (fromEvidence.length ? fromEvidence : mapped).map((item) => ({
      id: item.id,
      label: item.label,
      kind: item.kind,
    }));
    return {
      keyword,
      kind,
      status: evidenceItems.length ? "mapped" : "gap",
      evidence: evidenceItems,
    };
  });

  const must = items.filter((item) => item.kind === "must");
  const nice = items.filter((item) => item.kind === "nice");
  const keywords = items.filter((item) => item.kind === "keyword");
  const ratio = (list: GapItem[]) => (list.length ? list.filter((item) => item.status === "mapped").length / list.length : 1);
  const score = Math.round((ratio(must) * 0.6 + ratio(nice) * 0.15 + ratio(keywords) * 0.25) * 100);
  return {
    score,
    analysis,
    covered: items.filter((item) => item.status === "mapped").map((item) => item.keyword),
    missing: items.filter((item) => item.status === "gap").map((item) => item.keyword),
    items,
  };
}
