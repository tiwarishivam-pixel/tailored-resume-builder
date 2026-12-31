import type { JdAnalysis, Profile, TailoredResume } from "../schema";
import { normalize } from "../text";

const ALIASES: Record<string, string[]> = {
  postgresql: ["postgres", "psql"],
  javascript: ["js"],
  typescript: ["ts"],
  kubernetes: ["k8s"],
  "node.js": ["node", "nodejs"],
  "react": ["reactjs", "react.js"],
  "amazon web services": ["aws"],
  "google cloud": ["gcp"],
  "ci/cd": ["cicd", "continuous integration"],
};

function aliasGroup(term: string): string[] {
  const key = normalize(term);
  const direct = ALIASES[key] ?? [];
  const reverse = Object.entries(ALIASES)
    .filter(([, aliases]) => aliases.map(normalize).includes(key))
    .flatMap(([canonical, aliases]) => [canonical, ...aliases]);
  return [...new Set([key, ...direct.map(normalize), ...reverse.map(normalize)])];
}

export function profileSupportsTerm(profile: Profile, term: string): boolean {
  const corpus = normalize(JSON.stringify(profile));
  return aliasGroup(term).some((alias) => alias.length > 1 && corpus.includes(alias));
}

function replaceAlias(text: string, from: string, to: string): string {
  if (!from || normalize(from) === normalize(to)) return text;
  const pattern = new RegExp(`\\b${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
  return text.replace(pattern, to);
}

function mirrorText(text: string, profile: Profile, analysis: JdAnalysis): string {
  let next = text;
  const terms = [...analysis.mustHave, ...analysis.niceToHave, ...analysis.keywords, ...analysis.atsKeywords];
  for (const term of terms) {
    if (!profileSupportsTerm(profile, term)) continue;
    for (const alias of aliasGroup(term)) {
      if (alias !== normalize(term)) next = replaceAlias(next, alias, term);
    }
  }
  return next;
}

function jdTerm(term: string, jdText: string): string {
  const pattern = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  return jdText.match(pattern)?.[0] ?? term;
}

function withJdSpelling(analysis: JdAnalysis, jdText: string): JdAnalysis {
  const spell = (term: string) => jdTerm(term, jdText);
  return {
    ...analysis,
    mustHave: analysis.mustHave.map(spell),
    niceToHave: analysis.niceToHave.map(spell),
    keywords: analysis.keywords.map(spell),
    atsKeywords: analysis.atsKeywords.map(spell),
  };
}

export function mirrorJdVocabulary(profile: Profile, analysis: JdAnalysis, resume: TailoredResume, jdText = ""): TailoredResume {
  const spelled = jdText ? withJdSpelling(analysis, jdText) : analysis;
  return {
    ...resume,
    summary: mirrorText(resume.summary, profile, spelled),
    experience: resume.experience.map((item) => ({
      ...item,
      bullets: item.bullets.map((bullet) => ({ ...bullet, text: mirrorText(bullet.text, profile, spelled) })),
    })),
    projects: resume.projects.map((item) => ({
      ...item,
      tech: item.tech.map((tech) => {
        const match = [...spelled.mustHave, ...spelled.keywords].find(
          (term) => profileSupportsTerm(profile, term) && aliasGroup(term).includes(normalize(tech)),
        );
        return match ?? tech;
      }),
      bullets: item.bullets.map((bullet) => ({ ...bullet, text: mirrorText(bullet.text, profile, spelled) })),
    })),
    skills: resume.skills.map((group) => ({
      ...group,
      items: group.items.map((skill) => {
        const match = [...spelled.mustHave, ...spelled.keywords].find(
          (term) => profileSupportsTerm(profile, term) && aliasGroup(term).includes(normalize(skill)),
        );
        return match ?? skill;
      }),
    })),
  };
}
