import { analyzeJobDescription } from "./llm";
import { mapEvidence } from "./pipeline/evidence";
import type { JdAnalysis, Profile } from "./schema";
import { normalize } from "./text";
import { scoreFit, skillMatches } from "./fit-score";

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
  breakdown: string;
  mustMatched: number;
  mustTotal: number;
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

function hits(keyword: string, text: string): boolean {
  return skillMatches(keyword, text);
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

  const scored = scoreFit(profile, analysis);
  return {
    score: scored.score,
    analysis,
    covered: items.filter((item) => item.status === "mapped").map((item) => item.keyword),
    missing: items.filter((item) => item.status === "gap").map((item) => item.keyword),
    items,
    breakdown: scored.summary,
    mustMatched: scored.mustMatched,
    mustTotal: scored.mustTotal,
  };
}
