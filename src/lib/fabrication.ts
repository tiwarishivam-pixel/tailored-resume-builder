import type { FabricationIssue, FabricationReport, Profile, TailoredResume } from "./schema";
import { hasWord } from "./fit-score";
import { profileSupportsTerm } from "./pipeline/mirror";
import { extractNumbers, normalize } from "./text";

const COMMON_TOOLS = [
  "kubernetes",
  "docker",
  "aws",
  "gcp",
  "azure",
  "react",
  "typescript",
  "javascript",
  "python",
  "java",
  "postgresql",
  "postgres",
  "redis",
  "kafka",
  "graphql",
  "terraform",
  "figma",
  "salesforce",
  "tableau",
  "excel",
  "sql",
  "git",
];

function profileTools(profile: Profile): string[] {
  return [
    ...COMMON_TOOLS,
    ...profile.skills.flatMap((group) => group.items),
    ...profile.projects.flatMap((project) => project.tech),
  ];
}

function sourceTextFor(profile: Profile, sourceIds: string[]): string {
  const chunks = [profile.summary];
  for (const id of sourceIds) {
    const experience = profile.experience.find((item) => item.id === id);
    if (experience) chunks.push(`${experience.title} ${experience.company} ${experience.bullets.join(" ")}`);
    const project = profile.projects.find((item) => item.id === id);
    if (project) chunks.push(`${project.name} ${project.tech.join(" ")} ${project.bullets.join(" ")}`);
    const education = profile.education.find((item) => item.id === id);
    if (education) chunks.push(`${education.degree} ${education.field} ${education.highlights.join(" ")}`);
    const skill = profile.skills.find((item) => item.id === id);
    if (skill) chunks.push(skill.items.join(" "));
    if (id === "summary") chunks.push(profile.summary);
  }
  return chunks.join(" ");
}

function checkTools(issues: FabricationIssue[], path: string, text: string, allowed: string, profile: Profile) {
  for (const tool of profileTools(profile)) {
    if (!hasWord(text, tool)) continue;
    if (hasWord(allowed, tool) || profileSupportsTerm({ ...profile, summary: allowed, experience: [], projects: [], skills: [], education: [], achievements: [], certifications: [], extras: [] }, tool)) {
      continue;
    }
    if (!hasWord(allowed, tool)) {
      issues.push({
        path,
        claim: tool,
        reason: `${tool} is not in the cited profile facts.`,
      });
    }
  }
}

function profileCorpus(profile: Profile): string {
  return JSON.stringify(profile);
}

function allSkills(profile: Profile): Set<string> {
  const skills = new Set<string>();
  for (const group of profile.skills) {
    for (const item of group.items) skills.add(normalize(item));
  }
  for (const project of profile.projects) {
    for (const item of project.tech) skills.add(normalize(item));
  }
  return skills;
}

function knownOrgs(profile: Profile): Set<string> {
  const values = new Set<string>();
  for (const item of profile.experience) values.add(normalize(item.company));
  for (const item of profile.education) values.add(normalize(item.school));
  for (const item of profile.certifications) values.add(normalize(item.issuer));
  return values;
}

function knownDegrees(profile: Profile): string {
  return profile.education.map((item) => `${item.degree} ${item.field} ${item.school}`).join(" ");
}

function sourceById(profile: Profile): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of profile.education) {
    map.set(item.id, JSON.stringify(item));
  }
  for (const item of profile.experience) map.set(item.id, JSON.stringify(item));
  for (const item of profile.projects) map.set(item.id, JSON.stringify(item));
  for (const item of profile.skills) map.set(item.id, JSON.stringify(item));
  for (const item of profile.achievements) map.set(item.id, JSON.stringify(item));
  for (const item of profile.certifications) map.set(item.id, JSON.stringify(item));
  for (const item of profile.extras) map.set(item.id, JSON.stringify(item));
  return map;
}

function checkNumbers(
  issues: FabricationIssue[],
  path: string,
  text: string,
  allowedSource: string,
) {
  const allowed = new Set(extractNumbers(allowedSource));
  for (const number of extractNumbers(text)) {
    if (!allowed.has(number)) {
      issues.push({
        path,
        claim: text,
        reason: `Number ${number} does not appear in the source profile.`,
      });
    }
  }
}

export function checkFabrication(profile: Profile, tailored: TailoredResume): FabricationReport {
  const issues: FabricationIssue[] = [];
  const corpus = profileCorpus(profile);
  const skills = allSkills(profile);
  const orgs = knownOrgs(profile);
  const sources = sourceById(profile);

  const contactFields: Array<keyof Profile["contact"]> = [
    "fullName",
    "email",
    "phone",
    "location",
    "linkedin",
    "github",
    "portfolio",
    "website",
  ];
  for (const field of contactFields) {
    const value = tailored.contact[field].trim();
    if (value && normalize(value) !== normalize(profile.contact[field])) {
      issues.push({
        path: `contact.${field}`,
        claim: value,
        reason: "Contact details must match the master profile.",
      });
    }
  }

  if (tailored.summary.trim()) {
    const summaryIds = tailored.summarySourceIds?.length ? tailored.summarySourceIds : ["summary"];
    checkNumbers(issues, "summary", tailored.summary, `${profile.summary} ${corpus}`);
    checkTools(issues, "summary", tailored.summary, sourceTextFor(profile, summaryIds), profile);
  }

  for (const [index, item] of tailored.experience.entries()) {
    const source = sources.get(item.sourceId);
    if (!source) {
      issues.push({
        path: `experience[${index}]`,
        claim: item.subheading,
        reason: "Experience item is not in the master profile.",
      });
      continue;
    }
    if (item.subheading && !orgs.has(normalize(item.subheading)) && !normalize(source).includes(normalize(item.subheading))) {
      issues.push({
        path: `experience[${index}].subheading`,
        claim: item.subheading,
        reason: "Employer is not in the master profile.",
      });
    }
    for (const [bIndex, bullet] of item.bullets.entries()) {
      checkNumbers(issues, `experience[${index}].bullets[${bIndex}]`, bullet.text, `${bullet.sourceText} ${source}`);
      checkTools(
        issues,
        `experience[${index}].bullets[${bIndex}]`,
        bullet.text,
        `${bullet.sourceText} ${sourceTextFor(profile, bullet.sourceIds)}`,
        profile,
      );
    }
  }

  for (const [index, item] of tailored.projects.entries()) {
    const source = sources.get(item.sourceId);
    if (!source) {
      issues.push({
        path: `projects[${index}]`,
        claim: item.heading,
        reason: "Project is not in the master profile.",
      });
      continue;
    }
    for (const tech of item.tech) {
      if (!skills.has(normalize(tech)) && !normalize(source).includes(normalize(tech)) && !profileSupportsTerm(profile, tech)) {
        issues.push({
          path: `projects[${index}].tech`,
          claim: tech,
          reason: "Project technology is not in the master profile.",
        });
      }
    }
    for (const [bIndex, bullet] of item.bullets.entries()) {
      checkNumbers(issues, `projects[${index}].bullets[${bIndex}]`, bullet.text, `${bullet.sourceText} ${source}`);
      checkTools(
        issues,
        `projects[${index}].bullets[${bIndex}]`,
        bullet.text,
        `${bullet.sourceText} ${sourceTextFor(profile, bullet.sourceIds)}`,
        profile,
      );
    }
  }

  for (const [index, item] of tailored.education.entries()) {
    const source = sources.get(item.sourceId);
    if (!source) {
      issues.push({
        path: `education[${index}]`,
        claim: item.heading,
        reason: "Education item is not in the master profile.",
      });
      continue;
    }
    const degrees = knownDegrees(profile);
    if (item.heading && !normalize(degrees).includes(normalize(item.heading.split(",")[0] ?? item.heading))) {
      const headingNorm = normalize(item.heading);
      if (!normalize(source).includes(headingNorm) && !normalize(degrees).includes(headingNorm)) {
        issues.push({
          path: `education[${index}].heading`,
          claim: item.heading,
          reason: "Degree or school is not in the master profile.",
        });
      }
    }
    checkNumbers(issues, `education[${index}]`, `${item.detail} ${item.highlights.map((h) => h.text).join(" ")}`, source);
  }

  for (const [index, group] of tailored.skills.entries()) {
    for (const skill of group.items) {
      if (!skills.has(normalize(skill)) && !profileSupportsTerm(profile, skill)) {
        issues.push({
          path: `skills[${index}]`,
          claim: skill,
          reason: "Skill is not in the master profile.",
        });
      }
    }
  }

  for (const [index, item] of tailored.achievements.entries()) {
    const source = sources.get(item.sourceId);
    if (!source) {
      issues.push({
        path: `achievements[${index}]`,
        claim: item.title,
        reason: "Achievement is not in the master profile.",
      });
      continue;
    }
    checkNumbers(issues, `achievements[${index}]`, `${item.title} ${item.description}`, source);
  }

  for (const [index, item] of tailored.certifications.entries()) {
    if (!sources.has(item.sourceId)) {
      issues.push({
        path: `certifications[${index}]`,
        claim: item.name,
        reason: "Certification is not in the master profile.",
      });
    }
  }

  return { ok: issues.length === 0, issues };
}

export function repairProvenance(profile: Profile, tailored: TailoredResume): TailoredResume {
  const repaired = stripUnsupportedClaims(profile, tailored);
  const summaryIds = repaired.summarySourceIds?.length ? repaired.summarySourceIds : ["summary"];
  const summaryIssues: FabricationIssue[] = [];
  checkTools(summaryIssues, "summary", repaired.summary, sourceTextFor(profile, summaryIds), profile);
  const cleanBullet = (bullet: TailoredResume["experience"][number]["bullets"][number], source: string) => {
    const issues: FabricationIssue[] = [];
    checkTools(issues, "bullet", bullet.text, `${bullet.sourceText} ${source}`, profile);
    checkNumbers(issues, "bullet", bullet.text, `${bullet.sourceText} ${source}`);
    return issues.length ? { ...bullet, text: bullet.sourceText } : bullet;
  };
  return {
    ...repaired,
    summary: summaryIssues.length ? profile.summary : repaired.summary,
    summarySource: profile.summary,
    summarySourceIds: summaryIds,
    experience: repaired.experience.map((item) => ({
      ...item,
      bullets: item.bullets.map((bullet) => cleanBullet(bullet, sourceTextFor(profile, bullet.sourceIds))),
    })),
    projects: repaired.projects.map((item) => ({
      ...item,
      bullets: item.bullets.map((bullet) => cleanBullet(bullet, sourceTextFor(profile, bullet.sourceIds))),
    })),
  };
}

export function stripUnsupportedClaims(profile: Profile, tailored: TailoredResume): TailoredResume {
  const report = checkFabrication(profile, tailored);
  if (report.ok) return tailored;
  const skills = allSkills(profile);
  return {
    ...tailored,
    contact: { ...profile.contact },
    skills: tailored.skills
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => skills.has(normalize(item))),
      }))
      .filter((group) => group.items.length > 0),
    experience: tailored.experience.filter((item) => profile.experience.some((src) => src.id === item.sourceId)),
    projects: tailored.projects.filter((item) => profile.projects.some((src) => src.id === item.sourceId)),
    education: tailored.education.filter((item) => profile.education.some((src) => src.id === item.sourceId)),
    achievements: tailored.achievements.filter((item) =>
      profile.achievements.some((src) => src.id === item.sourceId),
    ),
    certifications: tailored.certifications.filter((item) =>
      profile.certifications.some((src) => src.id === item.sourceId),
    ),
  };
}
