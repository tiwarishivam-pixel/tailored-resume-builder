import type { JdAnalysis, Profile, TailoredResume } from "../schema";
import { overlapScore } from "../text";

function dates(start: string, end: string): string {
  return [start, end].filter(Boolean).join(" - ");
}

export function conservativeResume(profile: Profile, analysis: JdAnalysis): TailoredResume {
  const keys = [...analysis.mustHave, ...analysis.niceToHave, ...analysis.keywords];
  const score = (value: string) => overlapScore(value, keys);

  return {
    contact: { ...profile.contact },
    summary: profile.summary,
    summarySource: profile.summary,
    summarySourceIds: ["summary"],
    education: profile.education.map((item) => ({
      sourceId: item.id,
      heading: [item.degree, item.field].filter(Boolean).join(", "),
      subheading: item.school,
      location: item.location,
      dates: dates(item.start, item.end),
      detail: item.gpa,
      highlights: item.highlights.map((highlight) => ({
        text: highlight,
        sourceText: highlight,
        sourceIds: [item.id],
        relevance: score(highlight),
      })),
      relevance: 0.5,
    })),
    experience: [...profile.experience]
      .map((item) => ({
        sourceId: item.id,
        heading: item.title,
        subheading: item.company,
        location: item.location,
        dates: dates(item.start, item.end),
        bullets: item.bullets.map((bullet) => ({
          text: bullet.endsWith(".") ? bullet : `${bullet}.`,
          sourceText: bullet,
          sourceIds: [item.id],
          relevance: score(bullet),
        })),
        relevance: score(`${item.title} ${item.company} ${item.bullets.join(" ")}`),
      }))
      .sort((a, b) => b.relevance - a.relevance),
    projects: [...profile.projects]
      .map((item) => ({
        sourceId: item.id,
        heading: item.name,
        subheading: item.role,
        location: "",
        dates: dates(item.start, item.end),
        url: item.url,
        tech: item.tech,
        bullets: item.bullets.map((bullet) => ({
          text: bullet.endsWith(".") ? bullet : `${bullet}.`,
          sourceText: bullet,
          sourceIds: [item.id],
          relevance: score(bullet),
        })),
        relevance: score(`${item.name} ${item.tech.join(" ")} ${item.bullets.join(" ")}`),
      }))
      .sort((a, b) => b.relevance - a.relevance),
    skills: profile.skills.map((group) => ({
      sourceId: group.id,
      category: group.category,
      items: [...group.items].sort((a, b) => score(b) - score(a)),
    })),
    achievements: profile.achievements.map((item) => ({
      sourceId: item.id,
      title: item.title,
      date: item.date,
      description: item.description,
      relevance: score(`${item.title} ${item.description}`),
    })),
    certifications: profile.certifications.map((item) => ({
      sourceId: item.id,
      name: item.name,
      issuer: item.issuer,
      date: item.date,
    })),
    extras: profile.extras.map((item) => ({
      sourceId: item.id,
      label: item.label,
      items: item.items,
    })),
  };
}
