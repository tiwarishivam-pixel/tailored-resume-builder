import { lintResume } from "../src/lib/ai-tell";
import { checkFabrication } from "../src/lib/fabrication";
import { keywordReport } from "../src/lib/keywords";
import { checkAtsParse } from "../src/lib/pipeline/ats";
import { scanResume } from "../src/lib/recruiter-scan";
import type { JdAnalysis, Profile, SectionId, TailoredResume } from "../src/lib/schema";
import { skillMatches } from "../src/lib/fit-score";

export type ScoreCheck = {
  id: string;
  label: string;
  score: number;
  ok: boolean;
  detail: string;
};

export type Scorecard = {
  checks: ScoreCheck[];
  average: number;
  ok: boolean;
};

export type ScoreThresholds = Record<string, number>;

function bulletsOf(resume: TailoredResume) {
  return [
    ...resume.experience.flatMap((item) => item.bullets),
    ...resume.projects.flatMap((item) => item.bullets),
    ...resume.education.flatMap((item) => item.highlights),
  ];
}

function sourceIdsPresent(profile: Profile, resume: TailoredResume): boolean {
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
  if ((resume.summarySourceIds ?? []).some((id) => !ids.has(id))) return false;
  if (resume.skills.some((group) => !ids.has(group.sourceId))) return false;
  return bulletsOf(resume).every((bullet) => bullet.sourceIds.length > 0 && bullet.sourceIds.every((id) => ids.has(id)));
}

function check(id: string, label: string, score: number, min: number, detail: string): ScoreCheck {
  const rounded = Math.max(0, Math.min(100, Math.round(score)));
  return { id, label, score: rounded, ok: rounded >= min, detail };
}

export async function scoreResume(options: {
  profile: Profile;
  analysis: JdAnalysis;
  resume: TailoredResume;
  pageCount: number;
  pdf?: Buffer;
  sectionOrder?: SectionId[];
  hiddenSections?: SectionId[];
  thresholds?: ScoreThresholds;
}): Promise<Scorecard> {
  const min = options.thresholds ?? {};
  const fabrication = checkFabrication(options.profile, options.resume);
  const grounded = fabrication.ok && sourceIdsPresent(options.profile, options.resume);
  const resumeText = JSON.stringify(options.resume);
  const must = options.analysis.mustHave;
  const mustHits = must.filter((item) => skillMatches(item, resumeText)).length;
  const mustScore = must.length ? (mustHits / must.length) * 100 : 100;
  const keywords = keywordReport(options.analysis, options.resume);
  const bullets = bulletsOf(options.resume);
  const measured = bullets.filter((bullet) => /\d/.test(bullet.text)).length;
  const measurableScore = bullets.length ? (measured / bullets.length) * 100 : 0;
  const readable = bullets.filter((bullet) => bullet.text.length >= 24 && bullet.text.length <= 220).length;
  const readabilityScore = bullets.length ? (readable / bullets.length) * 100 : 0;
  const lint = lintResume(options.resume);
  let atsScore = 0;
  let atsDetail = "PDF was not provided.";
  if (options.pdf) {
    const ats = await checkAtsParse({
      pdf: options.pdf,
      resume: options.resume,
      sectionOrder: options.sectionOrder ?? ["summary", "experience", "projects", "education", "skills"],
      hiddenSections: options.hiddenSections ?? [],
      keywords: options.analysis.mustHave,
    });
    atsScore = ats.ok ? 100 : 0;
    atsDetail = ats.detail;
  }
  const scan = scanResume(options.resume, options.analysis, options.sectionOrder, options.hiddenSections);

  const checks = [
    check("grounding", "Factual grounding", grounded ? 100 : 0, min.grounding ?? 100, grounded ? "Every claim traces to the profile." : fabrication.issues[0]?.reason ?? "A claim is not traceable."),
    check("mustHave", "JD must-have coverage", mustScore, min.mustHave ?? 70, `${mustHits} of ${must.length} must-have skills appear.`),
    check("keywords", "Keyword coverage", keywords.score, min.keywords ?? 60, `${keywords.covered.length} keywords covered.`),
    check("measurable", "Measurable results", measurableScore, min.measurable ?? 40, `${measured} of ${bullets.length} bullets include a number.`),
    check("readability", "Readability", readabilityScore, min.readability ?? 70, `${readable} of ${bullets.length} bullets are a readable length.`),
    check("onePage", "One-page pass", options.pageCount === 1 ? 100 : 0, min.onePage ?? 100, `Rendered ${options.pageCount} page${options.pageCount === 1 ? "" : "s"}.`),
    check("aiLint", "AI-style lint pass", lint.report.ok ? 100 : 0, min.aiLint ?? 100, lint.report.ok ? "No AI-style phrasing left." : lint.report.remaining[0]?.message ?? "Style issues remain."),
    check("ats", "ATS parse pass", atsScore, min.ats ?? 100, atsDetail),
    check("recruiterScan", "Recruiter 6-second scan", scan.score, min.recruiterScan ?? 66, scan.fixes[0] ?? "Role, skills, and proof are visible."),
  ];
  const average = Math.round(checks.reduce((sum, item) => sum + item.score, 0) / checks.length);
  const averageOk = average >= (min.average ?? 80);
  return { checks, average, ok: checks.every((item) => item.ok) && averageOk };
}

export function scorecardHtml(report: {
  mode: string;
  generatedAt: string;
  total: number;
  passed: number;
  average: number;
  results: Array<{ id: string; label: string; ok: boolean; average: number; checks: ScoreCheck[] }>;
}): string {
  const rows = report.results
    .map((item) => {
      const cells = item.checks.map((entry) => `<td>${entry.score}</td>`).join("");
      return `<tr><td>${item.id}</td><td>${item.label}</td><td>${item.ok ? "pass" : "fail"}</td><td>${item.average}</td>${cells}</tr>`;
    })
    .join("\n");
  const headers = report.results[0]?.checks.map((entry) => `<th>${entry.label}</th>`).join("") ?? "";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>OneSheet eval scorecard</title>
  <style>
    body { font-family: sans-serif; margin: 24px; color: #1c1917; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #d6d3d1; padding: 6px 8px; text-align: left; font-size: 13px; }
    th { background: #f5f5f4; }
  </style>
</head>
<body>
  <h1>OneSheet eval scorecard</h1>
  <p>Mode ${report.mode}. ${report.passed} of ${report.total} pairs passed. Average ${report.average}. Generated ${report.generatedAt}.</p>
  <table>
    <thead><tr><th>ID</th><th>Pair</th><th>Result</th><th>Average</th>${headers}</tr></thead>
    <tbody>
      ${rows}
    </tbody>
  </table>
</body>
</html>
`;
}
