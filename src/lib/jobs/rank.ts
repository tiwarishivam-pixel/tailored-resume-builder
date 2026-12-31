import type { Profile } from "../schema";
import type { JobFilters, JobPosting, RankedJob } from "./types";

function profileText(profile: Profile): string {
  return [
    profile.summary,
    ...profile.skills.flatMap((group) => group.items),
    ...profile.experience.flatMap((item) => [item.title, item.company, ...item.bullets]),
    ...profile.projects.flatMap((item) => [item.name, item.role, ...item.tech, ...item.bullets]),
    ...profile.education.flatMap((item) => [item.degree, item.field, item.school]),
  ]
    .join(" ")
    .toLowerCase();
}

const STOPWORDS = new Set([
  "and",
  "the",
  "for",
  "with",
  "you",
  "your",
  "our",
  "are",
  "this",
  "that",
  "from",
  "will",
  "have",
  "has",
  "job",
  "role",
  "team",
  "work",
  "using",
  "into",
  "able",
  "must",
  "nice",
  "have",
  "hiring",
  "looking",
  "experience",
  "similar",
  "clear",
  "written",
  "communication",
]);

function tokens(text: string): string[] {
  return [...new Set(text.toLowerCase().match(/[a-z][a-z0-9+#.]{2,}/g) ?? [])].filter(
    (token) => !STOPWORDS.has(token),
  );
}

export function rankJobs(profile: Profile, jobs: JobPosting[], filters: JobFilters = {}): RankedJob[] {
  const text = profileText(profile);
  const profileTokens = new Set(tokens(text));
  const fresherProfile = profile.experience.every((item) => /intern/i.test(item.title)) || profile.experience.length <= 1;

  return jobs
    .map((job) => {
      const jobTokens = tokens(`${job.title} ${job.description}`);
      const overlap = jobTokens.filter((token) => profileTokens.has(token));
      let score = Math.min(92, Math.round((overlap.length / Math.max(8, jobTokens.length)) * 140));
      const reasons: string[] = [];
      if (overlap.length) {
        reasons.push(`Matches ${overlap.slice(0, 4).join(", ")}`);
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
