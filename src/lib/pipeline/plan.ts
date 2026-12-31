import type { JdAnalysis, Profile, TailoredResume } from "../schema";
import { mockRecommendTemplate } from "../mock-llm";
import { recommendTemplate } from "../llm";
import { templateIds } from "../templates/catalog";
import { overlapScore } from "../text";
import type { EvidenceMap, ResumePlan } from "./types";

export async function planResume(
  profile: Profile,
  analysis: JdAnalysis,
  evidence: EvidenceMap,
): Promise<ResumePlan> {
  const template = await recommendTemplate(profile, analysis, templateIds());
  const keys = [...analysis.mustHave, ...analysis.niceToHave, ...analysis.keywords];
  const evidencedIds = new Set(evidence.links.flatMap((link) => link.evidenceIds));
  const fresher = analysis.seniority === "intern" || analysis.seniority === "fresher" || profile.experience.length <= 1;

  const selectedExperienceIds = [...profile.experience]
    .sort((a, b) => {
      const aScore = overlapScore(`${a.title} ${a.company} ${a.bullets.join(" ")}`, keys) + (evidencedIds.has(a.id) ? 0.3 : 0);
      const bScore = overlapScore(`${b.title} ${b.company} ${b.bullets.join(" ")}`, keys) + (evidencedIds.has(b.id) ? 0.3 : 0);
      return bScore - aScore;
    })
    .slice(0, fresher ? 2 : 3)
    .map((item) => item.id);

  const selectedProjectIds = [...profile.projects]
    .sort((a, b) => {
      const aScore = overlapScore(`${a.name} ${a.tech.join(" ")} ${a.bullets.join(" ")}`, keys) + (evidencedIds.has(a.id) ? 0.3 : 0);
      const bScore = overlapScore(`${b.name} ${b.tech.join(" ")} ${b.bullets.join(" ")}`, keys) + (evidencedIds.has(b.id) ? 0.3 : 0);
      return bScore - aScore;
    })
    .slice(0, fresher ? 3 : 2)
    .map((item) => item.id);

  return {
    template: template.templateId ? template : mockRecommendTemplate(profile, analysis, templateIds()),
    selectedExperienceIds,
    selectedProjectIds,
    selectedBulletBudget: fresher ? 10 : 12,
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
