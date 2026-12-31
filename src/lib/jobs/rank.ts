import { scoreFit } from "../fit-score";
import { mockAnalyzeJd } from "../mock-llm";
import type { Profile } from "../schema";
import type { JobFilters, JobPosting, RankedJob } from "./types";

export function rankJobs(profile: Profile, jobs: JobPosting[], filters: JobFilters = {}): RankedJob[] {
  const fresherProfile = profile.experience.every((item) => /intern/i.test(item.title)) || profile.experience.length <= 1;

  return jobs
    .map((job) => {
      const analysis = mockAnalyzeJd(`${job.title}\n${job.description}`);
      const scored = scoreFit(profile, analysis);
      let score = scored.score;
      const reasons: string[] = [scored.summary];
      if (scored.matched.length) {
        reasons.push(`Matches ${scored.matched.slice(0, 4).map((item) => item.replace(/\s+and\s+/gi, ", ")).join(", ")}`);
      } else {
        reasons.push("Few shared skills with the stored profile");
      }
      if (fresherProfile && job.fresher) {
        score += 8;
        reasons.push("Fits a fresher or intern search");
      }
      if (!fresherProfile && !job.fresher) score += 4;
      if (filters.location && job.location.toLowerCase().includes(filters.location.toLowerCase())) {
        score += 4;
        reasons.push(`Location matches ${filters.location}`);
      }
      if (filters.remote && job.remote) {
        score += 3;
        reasons.push("Remote role");
      }
      if (profile.contact.location && job.location.toLowerCase().includes(profile.contact.location.split(",")[0]!.toLowerCase())) {
        score += 3;
        reasons.push("Near the profile location");
      }
      return {
        ...job,
        matchScore: Math.max(1, Math.min(99, score)),
        why: reasons.join(". ") + ".",
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}
