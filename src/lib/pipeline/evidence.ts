import { llmMode, mapEvidenceWithLlm } from "../llm";
import type { JdAnalysis, Profile } from "../schema";
import { normalize } from "../text";
import type { EvidenceMap } from "./types";

type EvidenceItem = { id: string; text: string };

function items(profile: Profile): EvidenceItem[] {
  const out: EvidenceItem[] = [];
  if (profile.summary) out.push({ id: "summary", text: profile.summary });
  for (const item of profile.experience) {
    out.push({ id: item.id, text: `${item.title} ${item.company} ${item.bullets.join(" ")}` });
  }
  for (const item of profile.projects) {
    out.push({ id: item.id, text: `${item.name} ${item.role} ${item.tech.join(" ")} ${item.bullets.join(" ")}` });
  }
  for (const item of profile.education) {
    out.push({ id: item.id, text: `${item.degree} ${item.field} ${item.school} ${item.highlights.join(" ")}` });
  }
  for (const item of profile.skills) {
    out.push({ id: item.id, text: `${item.category} ${item.items.join(" ")}` });
  }
  for (const item of profile.achievements) {
    out.push({ id: item.id, text: `${item.title} ${item.description}` });
  }
  for (const item of profile.certifications) {
    out.push({ id: item.id, text: `${item.name} ${item.issuer}` });
  }
  return out;
}

function matches(requirement: string, text: string): boolean {
  const req = normalize(requirement);
  const hay = normalize(text);
  if (!req) return false;
  if (hay.includes(req)) return true;
  const parts = req.split(" ").filter((part) => part.length > 2);
  return parts.length > 0 && parts.every((part) => hay.includes(part));
}

export async function mapEvidence(profile: Profile, analysis: JdAnalysis): Promise<EvidenceMap> {
  const deterministic = mapEvidenceDeterministic(profile, analysis);
  if (llmMode() === "demo") return deterministic;
  try {
    const links = await mapEvidenceWithLlm(profile, analysis);
    const allowed = new Set(deterministic.links.flatMap((link) => link.evidenceIds));
    const merged = deterministic.links.map((base) => {
      const judged = links.find(
        (link) => link.requirement === base.requirement && link.kind === base.kind,
      );
      const evidenceIds = (judged?.evidenceIds ?? base.evidenceIds).filter((id) => allowed.has(id) || base.evidenceIds.includes(id));
      const safeIds = evidenceIds.filter((id) => base.evidenceIds.includes(id));
      return { ...base, evidenceIds: safeIds, gap: safeIds.length === 0 };
    });
    return {
      links: merged,
      gaps: merged.filter((link) => link.gap).map((link) => link.requirement),
      coveredMust: merged.filter((link) => link.kind === "must" && !link.gap).map((link) => link.requirement),
    };
  } catch {
    return deterministic;
  }
}

function mapEvidenceDeterministic(profile: Profile, analysis: JdAnalysis): EvidenceMap {
  const catalog = items(profile);
  const links = [
    ...analysis.mustHave.map((requirement) => ({ requirement, kind: "must" as const })),
    ...analysis.niceToHave.map((requirement) => ({ requirement, kind: "nice" as const })),
  ].map(({ requirement, kind }) => {
    const evidenceIds = catalog.filter((item) => matches(requirement, item.text)).map((item) => item.id);
    return { requirement, kind, evidenceIds, gap: evidenceIds.length === 0 };
  });
  return {
    links,
    gaps: links.filter((link) => link.gap).map((link) => link.requirement),
    coveredMust: links.filter((link) => link.kind === "must" && !link.gap).map((link) => link.requirement),
  };
}
