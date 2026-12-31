import type { JdAnalysis, Profile, TailoredResume } from "../schema";
import { mockRecommendTemplate } from "../mock-llm";
import { recommendTemplate } from "../llm";
import { templateIds } from "../templates/catalog";
import { skillMatches } from "../fit-score";
import { overlapScore } from "../text";
import type { EvidenceMap, PlanChoice, ResumePlan } from "./types";

function itemText(kind: PlanChoice["kind"], profile: Profile, id: string): string {
  if (kind === "experience") {
    const item = profile.experience.find((row) => row.id === id);
    return item ? `${item.title} ${item.company} ${item.bullets.join(" ")}` : "";
  }
  const item = profile.projects.find((row) => row.id === id);
  return item ? `${item.name} ${item.role} ${item.tech.join(" ")} ${item.bullets.join(" ")}` : "";
}

function reasonFor(text: string, analysis: JdAnalysis): string {
  const must = analysis.mustHave.filter((requirement) => skillMatches(requirement, text)).slice(0, 3);
  if (must.length) return `Matches ${must.join(", ")}.`;
  const nice = analysis.niceToHave.filter((requirement) => skillMatches(requirement, text)).slice(0, 2);
  if (nice.length) return `Supports ${nice.join(", ")}.`;
  return "Kept because it is a real role or project on the profile.";
}

function rankChoices(profile: Profile, analysis: JdAnalysis, evidence: EvidenceMap): PlanChoice[] {
  const keys = [...analysis.mustHave, ...analysis.niceToHave, ...analysis.keywords];
  const evidencedIds = new Set(evidence.links.flatMap((link) => link.evidenceIds));
  const choices: PlanChoice[] = [];
  for (const item of profile.experience) {
    const text = `${item.title} ${item.company} ${item.bullets.join(" ")}`;
    choices.push({
      id: item.id,
      kind: "experience",
      label: `${item.title}, ${item.company}`,
      reason: reasonFor(text, analysis),
      score: overlapScore(text, keys) + (evidencedIds.has(item.id) ? 0.3 : 0),
    });
  }
  for (const item of profile.projects) {
    const text = `${item.name} ${item.tech.join(" ")} ${item.bullets.join(" ")}`;
    choices.push({
      id: item.id,
      kind: "project",
      label: item.name,
      reason: reasonFor(text, analysis),
      score: overlapScore(text, keys) + (evidencedIds.has(item.id) ? 0.3 : 0),
    });
  }
  return choices.sort((a, b) => b.score - a.score);
}

function pickChoices(ranked: PlanChoice[], fresher: boolean): PlanChoice[] {
  const target = ranked.length <= 3 ? ranked.length : fresher ? 4 : 3;
  const picked: PlanChoice[] = [];
  const take = (kind: PlanChoice["kind"]) => {
    const next = ranked.find((item) => item.kind === kind && !picked.some((row) => row.id === item.id));
    if (next) picked.push(next);
  };
  if (fresher) {
    take("project");
    take("experience");
  } else {
    take("experience");
    take("project");
  }
  for (const item of ranked) {
    if (picked.length >= target) break;
    if (!picked.some((row) => row.id === item.id)) picked.push(item);
  }
  return picked;
}

export function applySelection(plan: ResumePlan, selectedIds: string[], profile: Profile): ResumePlan {
  const allowed = new Map([...plan.choices, ...plan.alternates].map((item) => [item.id, item]));
  const unique = [...new Set(selectedIds)].filter((id) => allowed.has(id)).slice(0, 4);
  const choices = (unique.length ? unique : plan.choices.map((item) => item.id)).map((id) => allowed.get(id)!);
  const selected = new Set(choices.map((item) => item.id));
  return {
    ...plan,
    choices,
    alternates: [...plan.choices, ...plan.alternates].filter((item) => !selected.has(item.id)),
    selectedExperienceIds: choices.filter((item) => item.kind === "experience").map((item) => item.id),
    selectedProjectIds: choices.filter((item) => item.kind === "project").map((item) => item.id),
    selectedBulletBudget: profile.experience.length <= 1 ? 10 : 12,
  };
}

export async function planResume(
  profile: Profile,
  analysis: JdAnalysis,
  evidence: EvidenceMap,
): Promise<ResumePlan> {
  const template = await recommendTemplate(profile, analysis, templateIds());
  const fresher = analysis.seniority === "intern" || analysis.seniority === "fresher" || profile.experience.length <= 1;
  const ranked = rankChoices(profile, analysis, evidence);
  const choices = pickChoices(ranked, fresher);
  const selected = new Set(choices.map((item) => item.id));

  return {
    template: template.templateId ? template : mockRecommendTemplate(profile, analysis, templateIds()),
    selectedExperienceIds: choices.filter((item) => item.kind === "experience").map((item) => item.id),
    selectedProjectIds: choices.filter((item) => item.kind === "project").map((item) => item.id),
    selectedBulletBudget: fresher ? 10 : 12,
    choices,
    alternates: ranked.filter((item) => !selected.has(item.id)),
  };
}

export function applyPlan(resume: TailoredResume, plan: ResumePlan): TailoredResume {
  let remaining = plan.selectedBulletBudget;
  const take = <T extends { bullets?: { relevance: number }[]; highlights?: { relevance: number }[] }>(
    items: T[],
    key: "bullets" | "highlights",
  ) =>
    items.map((item) => {
      const list = [...((item[key] as { relevance: number }[]) ?? [])].sort((a, b) => b.relevance - a.relevance);
      const kept = list.slice(0, Math.max(1, Math.min(3, remaining)));
      remaining -= kept.length;
      return { ...item, [key]: kept };
    });

  return {
    ...resume,
    experience: take(
      resume.experience.filter((item) => plan.selectedExperienceIds.includes(item.sourceId)),
      "bullets",
    ),
    projects: take(
      resume.projects.filter((item) => plan.selectedProjectIds.includes(item.sourceId)),
      "bullets",
    ),
  };
}

export function planItemText(profile: Profile, choice: PlanChoice): string {
  return itemText(choice.kind, profile, choice.id);
}
