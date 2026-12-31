import { lintResume, type AiTellReport } from "../ai-tell";
import { checkFabrication } from "../fabrication";
import { judgeFabrication, llmMode } from "../llm";
import { keywordReport } from "../keywords";
import { tailoredResumeSchema, type JdAnalysis, type Profile, type SectionId, type TailoredResume } from "../schema";
import { checkAtsParse } from "./ats";
import { checkGrammar } from "./grammar";
import { checkHumanLikeness } from "../human-likeness";
import type { EvidenceMap, GateResult } from "./types";
import type { RenderResult } from "../typst-render";
import { formatDates } from "../render-model";

export async function runGates(options: {
  profile: Profile;
  analysis: JdAnalysis;
  evidence: EvidenceMap;
  resume: TailoredResume;
  render: RenderResult;
  sectionOrder: SectionId[];
  hiddenSections: SectionId[];
}): Promise<{ gates: GateResult[]; aiTell: AiTellReport; fabricationOk: boolean }> {
  const gates: GateResult[] = [];

  const schema = tailoredResumeSchema.safeParse(options.resume);
  gates.push({
    id: "schema",
    label: "Schema validity",
    ok: schema.success,
    detail: schema.success ? "Resume JSON matches the schema." : schema.error.issues[0]?.message ?? "Invalid resume JSON.",
  });

  const fabrication = checkFabrication(options.profile, options.resume);
  const sourceIdIssues = collectSourceIdIssues(options.profile, options.resume);
  let judgeIssues: string[] = [];
  if (llmMode() === "live") {
    try {
      const judged = await judgeFabrication(options.profile, options.resume);
      if (!judged.ok) judgeIssues = judged.issues;
    } catch {
      judgeIssues = [];
    }
  }
  const fabricationOk = fabrication.ok && sourceIdIssues.length === 0 && judgeIssues.length === 0;
  gates.push({
    id: "fabrication",
    label: "No fabrication",
    ok: fabricationOk,
    detail: fabricationOk
      ? "Every skill, number, employer, title, date, and degree traces to the profile."
      : [...fabrication.issues.map((issue) => issue.reason), ...sourceIdIssues, ...judgeIssues][0] ?? "Unsupported claim found.",
  });

  const keywords = keywordReport(options.analysis, options.resume);
  const resumeText = JSON.stringify(options.resume).toLowerCase();
  const profileText = JSON.stringify(options.profile).toLowerCase();
  const missingEvidenced = options.evidence.coveredMust.filter(
    (keyword) => !requirementPresent(keyword, resumeText, profileText),
  );
  const alignmentOk = missingEvidenced.length === 0;
  gates.push({
    id: "jd-alignment",
    label: "JD alignment",
    ok: alignmentOk,
    detail: alignmentOk
      ? `Must-have coverage ${keywords.score}%. Evidenced requirements are present.`
      : `Evidenced must-have keywords missing: ${missingEvidenced.join(", ")}.`,
  });

  const ai = lintResume(options.resume);
  gates.push({
    id: "ai-tell",
    label: "AI-tell check",
    ok: ai.report.ok,
    detail: ai.report.ok ? "Clean pass. No AI-tell phrasing left." : ai.report.remaining[0]?.message ?? "Style issues remain.",
  });

  const grammar = checkGrammar(ai.resume);
  gates.push({
    id: "grammar",
    label: "Grammar and tense",
    ok: grammar.ok,
    detail: grammar.ok ? "Bullets are consistent, unique, and in the right tense." : grammar.issues[0]?.message ?? "Grammar issue.",
  });

  const human = checkHumanLikeness(ai.resume);
  gates.push({
    id: "human",
    label: "Human likeness",
    ok: human.ok,
    detail: human.ok ? "Openers, verbs, and bullet lengths look varied." : human.issues[0]?.message ?? "The draft sounds templated.",
  });

  const datesOk = datesConsistent(options.resume);
  const orphan = orphanHeading(options.render.svg);
  const renderOk = options.render.pageCount === 1 && datesOk && !orphan && options.render.style.bodySize >= 9.5;
  gates.push({
    id: "render",
    label: "One-page render",
    ok: renderOk,
    detail: renderOk
      ? "Exactly one page, readable type, consistent dates."
      : options.render.pageCount !== 1
        ? `Rendered ${options.render.pageCount} pages.`
        : !datesOk
          ? "Dates are not in a consistent format."
          : orphan
            ? "A section heading was left without content."
            : "Type size fell below the readable minimum.",
  });

  const ats = await checkAtsParse({
    pdf: options.render.pdf,
    resume: options.resume,
    sectionOrder: options.sectionOrder,
    hiddenSections: options.hiddenSections,
    keywords: options.evidence.coveredMust,
  });
  gates.push({
    id: "ats",
    label: "ATS parse check",
    ok: ats.ok,
    detail: ats.detail,
  });

  return { gates, aiTell: ai.report, fabricationOk };
}

function collectSourceIdIssues(profile: Profile, resume: TailoredResume): string[] {
  const ids = new Set<string>([
    "summary",
    ...profile.education.map((item) => item.id),
    ...profile.experience.map((item) => item.id),
    ...profile.projects.map((item) => item.id),
    ...profile.skills.map((item) => item.id),
    ...profile.achievements.map((item) => item.id),
    ...profile.certifications.map((item) => item.id),
    ...profile.extras.map((item) => item.id),
  ]);
  const issues: string[] = [];
  const check = (sourceIds: string[], path: string) => {
    if (sourceIds.length === 0 || sourceIds.some((id) => !ids.has(id))) {
      issues.push(`${path} is missing a valid source evidence ID.`);
    }
  };
  if (resume.summary && !(resume.summarySourceIds ?? []).some((id) => ids.has(id))) {
    issues.push("summary is missing a valid source evidence ID.");
  }
  resume.skills.forEach((group, index) => {
    if (!ids.has(group.sourceId)) issues.push(`skills[${index}] is missing a valid source evidence ID.`);
  });
  resume.experience.forEach((item, index) => {
    if (!ids.has(item.sourceId)) issues.push(`experience[${index}] has an unknown source ID.`);
    item.bullets.forEach((bullet, b) => check(bullet.sourceIds, `experience[${index}].bullets[${b}]`));
    const source = profile.experience.find((row) => row.id === item.sourceId);
    if (source && item.heading && item.heading !== source.title) {
      issues.push(`experience[${index}] title does not match the profile.`);
    }
  });
  resume.projects.forEach((item, index) => {
    item.bullets.forEach((bullet, b) => check(bullet.sourceIds, `projects[${index}].bullets[${b}]`));
  });
  resume.education.forEach((item, index) => {
    const source = profile.education.find((row) => row.id === item.sourceId);
    if (!source) issues.push(`education[${index}] has an unknown source ID.`);
    else if (item.subheading && item.subheading !== source.school) {
      issues.push(`education[${index}] school does not match the profile.`);
    }
    item.highlights.forEach((bullet, b) => check(bullet.sourceIds, `education[${index}].highlights[${b}]`));
  });
  return issues;
}

function datesConsistent(resume: TailoredResume): boolean {
  const values = [
    ...resume.education.map((item) => item.dates),
    ...resume.experience.map((item) => item.dates),
    ...resume.projects.map((item) => item.dates),
  ].filter(Boolean);
  return values.every((value) => !/[\u2013\u2014]/.test(value) && formatDates(value) === value);
}

function requirementPresent(requirement: string, resumeText: string, profileText: string): boolean {
  const stop = new Set(["with", "and", "the", "for", "from", "that", "this", "have", "must", "role", "strong"]);
  const tokens = requirement
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 3 && !stop.has(token));
  const evidenced = tokens.filter((token) => profileText.includes(token));
  if (evidenced.length === 0) return true;
  return evidenced.some((token) => resumeText.includes(token));
}

function orphanHeading(svg: string): boolean {
  const text = svg.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return /(SUMMARY|EDUCATION|EXPERIENCE|PROJECTS|SKILLS|ACHIEVEMENTS|CERTIFICATIONS|ADDITIONAL)\s*$/.test(text);
}
