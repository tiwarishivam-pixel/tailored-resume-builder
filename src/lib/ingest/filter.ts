import type { JdAnalysis, Profile } from "../schema";
import { overlapScore } from "../text";

export function filterProfileForJd(profile: Profile, analysis: JdAnalysis): Profile {
  const keys = [...analysis.mustHave, ...analysis.niceToHave, ...analysis.keywords, ...analysis.atsKeywords];
  const keep = <T,>(items: T[], text: (item: T) => string, min: number) => {
    if (items.length <= min) return items;
    return [...items]
      .sort((a, b) => overlapScore(text(b), keys) - overlapScore(text(a), keys))
      .slice(0, Math.max(min, Math.ceil(items.length * 0.7)));
  };
  return {
    ...profile,
    experience: keep(profile.experience, (item) => `${item.title} ${item.company} ${item.bullets.join(" ")}`, 2),
    projects: keep(profile.projects, (item) => `${item.name} ${item.tech.join(" ")} ${item.bullets.join(" ")}`, 2),
    achievements: keep(profile.achievements, (item) => `${item.title} ${item.description}`, 2),
  };
}
