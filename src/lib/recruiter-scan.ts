import { skillMatches } from "./fit-score";
import type { JdAnalysis, SectionId, TailoredResume } from "./schema";

export type RecruiterScan = {
  score: number;
  roleVisible: boolean;
  skillsVisible: boolean;
  proofVisible: boolean;
  fixes: string[];
  topThird: string;
};

const STOP = new Set(["and", "the", "for", "with", "a", "an", "of", "to", "in", "or", "new", "grad"]);

function roleTokens(title: string): string[] {
  return title
    .toLowerCase()
    .split(/[^a-z0-9+]+/)
    .filter((token) => token.length > 2 && !STOP.has(token));
}

export function topThirdText(
  resume: TailoredResume,
  sectionOrder: SectionId[] = ["summary", "skills", "experience", "projects", "education"],
  hiddenSections: SectionId[] = [],
): string {
  const hidden = new Set(hiddenSections);
  const parts = [resume.contact.fullName, resume.summary];
  let blocks = 0;
  for (const section of sectionOrder) {
    if (hidden.has(section) || section === "summary") continue;
    if (section === "skills") {
      parts.push(resume.skills.flatMap((group) => group.items).join(" "));
    } else if (section === "experience") {
      const first = resume.experience[0];
      if (first) parts.push(first.heading, first.subheading, ...first.bullets.slice(0, 2).map((bullet) => bullet.text));
    } else if (section === "projects") {
      const first = resume.projects[0];
      if (first) parts.push(first.heading, first.subheading, ...first.bullets.slice(0, 2).map((bullet) => bullet.text));
    } else if (section === "education") {
      const first = resume.education[0];
      if (first) parts.push(first.heading, first.subheading);
    }
    blocks += 1;
    if (blocks >= 2) break;
  }
  return parts.filter(Boolean).join("\n");
}

export function scanResume(
  resume: TailoredResume,
  analysis: Pick<JdAnalysis, "title" | "mustHave" | "keywords"> | null,
  sectionOrder?: SectionId[],
  hiddenSections?: SectionId[],
): RecruiterScan {
  const topThird = topThirdText(resume, sectionOrder, hiddenSections);
  const hay = topThird.toLowerCase();
  const title = analysis?.title ?? "";
  const tokens = roleTokens(title);
  const roleVisible = tokens.length === 0 ? hay.length > 20 : tokens.some((token) => hay.includes(token));

  const must = (analysis?.mustHave?.length ? analysis.mustHave : analysis?.keywords ?? []).slice(0, 4);
  const matched = must.filter((skill) => skillMatches(skill, topThird));
  const skillsVisible = must.length === 0 ? resume.skills.some((group) => group.items.length > 0) : matched.length >= Math.min(2, must.length);

  const proofVisible = /\d/.test(
    [...resume.experience, ...resume.projects]
      .slice(0, 2)
      .flatMap((item) => item.bullets.slice(0, 2).map((bullet) => bullet.text))
      .join(" "),
  ) && /\d/.test(topThird);

  const fixes: string[] = [];
  if (!roleVisible) fixes.push("Name the target role in the summary so it is obvious in the first glance.");
  if (!skillsVisible) fixes.push("Put the strongest matching skills near the top of page 1.");
  if (!proofVisible) fixes.push("Add one concrete result with a number from your profile in the first bullets.");

  const score = Math.round(((roleVisible ? 1 : 0) + (skillsVisible ? 1 : 0) + (proofVisible ? 1 : 0)) * (100 / 3));
  return { score, roleVisible, skillsVisible, proofVisible, fixes, topThird };
}
