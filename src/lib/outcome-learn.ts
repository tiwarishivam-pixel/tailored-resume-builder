import { listApplications } from "./applications";
import { isCallbackOutcome } from "./follow-up";
import { getPrefs } from "./prefs";
import { parseRoleTrack, type RoleTrack } from "./role-track";
import type { JdAnalysis, Profile, TailoredResume, TemplateRecommendation } from "./schema";
import { getResume, listResumes } from "./store";
import { getTemplate, templateIds } from "./templates/catalog";
import type { ResumePlan } from "./pipeline/types";

export type BulletStyle = "numbered" | "plain";

export type OutcomeRow = {
  track: string;
  templateId: string;
  bulletStyle: BulletStyle;
  outcome: string;
};

export type OutcomeInsight = {
  track: RoleTrack;
  templateId: string | null;
  templateName: string | null;
  bulletStyle: BulletStyle | null;
  callbacks: number;
  insight: string;
};

export function trackFromRole(analysis: Pick<JdAnalysis, "roleType" | "seniority"> | null, profile?: Profile): RoleTrack {
  if (profile?.roleTrack) return parseRoleTrack(profile.roleTrack);
  if (analysis?.seniority === "intern" || analysis?.seniority === "fresher") return "student";
  if (analysis?.roleType === "design" || analysis?.roleType === "product") return "product";
  if (analysis?.roleType === "marketing" || analysis?.roleType === "sales" || analysis?.roleType === "operations") return "business";
  return "tech";
}

export function bulletStyleOf(resume: TailoredResume | null | undefined): BulletStyle {
  const bullets = [
    ...(resume?.experience ?? []).flatMap((item) => item.bullets),
    ...(resume?.projects ?? []).flatMap((item) => item.bullets),
  ];
  if (!bullets.length) return "plain";
  const numbered = bullets.filter((bullet) => /\d/.test(bullet.text)).length;
  return numbered / bullets.length >= 0.5 ? "numbered" : "plain";
}

function rank<T extends string>(rows: OutcomeRow[], key: (row: OutcomeRow) => T): Array<{ id: T; callbacks: number; total: number; rate: number }> {
  const counts = new Map<T, { callbacks: number; total: number }>();
  for (const row of rows) {
    if (!row.outcome) continue;
    const id = key(row);
    const current = counts.get(id) ?? { callbacks: 0, total: 0 };
    current.total += 1;
    if (isCallbackOutcome(row.outcome)) current.callbacks += 1;
    counts.set(id, current);
  }
  return [...counts.entries()]
    .map(([id, value]) => ({ id, ...value, rate: value.total ? value.callbacks / value.total : 0 }))
    .sort((a, b) => b.rate - a.rate || b.callbacks - a.callbacks);
}

export function rankOutcomeChoices(rows: OutcomeRow[], track: string) {
  const scoped = rows.filter((row) => row.track === track);
  return {
    templates: rank(scoped, (row) => row.templateId),
    styles: rank(scoped, (row) => row.bulletStyle),
  };
}

export function insightFromRanks(track: RoleTrack, ranked: ReturnType<typeof rankOutcomeChoices>): OutcomeInsight {
  const winner = ranked.templates.find((item) => item.callbacks > 0) ?? null;
  const style = ranked.styles.find((item) => item.callbacks > 0) ?? null;
  const templateName = winner ? getTemplate(winner.id).name : null;
  const styleLabel = style?.id === "numbered" ? "bullets with a number" : style?.id === "plain" ? "plain bullets" : null;
  const insight = winner
    ? `For ${track} roles, ${templateName} has earned ${winner.callbacks} callback${winner.callbacks === 1 ? "" : "s"}${styleLabel ? `, and ${styleLabel} did better` : ""}. New resumes will start from that.`
    : "Record outcomes on the tracker. Callbacks will steer the next template and bullet style.";
  return {
    track,
    templateId: winner?.id ?? null,
    templateName,
    bulletStyle: style?.id ?? null,
    callbacks: winner?.callbacks ?? 0,
    insight,
  };
}

export async function outcomeRowsFor(owner: string): Promise<OutcomeRow[]> {
  const [applications, resumes, prefs] = await Promise.all([listApplications(owner), listResumes(owner), getPrefs(owner)]);
  const byId = new Map(resumes.map((resume) => [resume.id, resume]));
  const rows: OutcomeRow[] = [];
  for (const application of applications) {
    if (!application.outcome || !application.resumeId) continue;
    const resume = byId.get(application.resumeId) ?? (await getResume(owner, application.resumeId));
    if (!resume) continue;
    const analysis = resume.analysis as JdAnalysis | null;
    rows.push({
      track: trackFromRole(analysis, { roleTrack: prefs.roleTrack } as Profile),
      templateId: resume.templateId,
      bulletStyle: bulletStyleOf(resume.tailored as TailoredResume),
      outcome: application.outcome,
    });
  }
  return rows;
}

export async function outcomeInsightFor(owner: string, track: RoleTrack): Promise<OutcomeInsight> {
  return insightFromRanks(track, rankOutcomeChoices(await outcomeRowsFor(owner), track));
}

export function applyOutcomeToPlan(plan: ResumePlan, insight: OutcomeInsight): ResumePlan {
  if (!insight.templateId || !templateIds().includes(insight.templateId)) return plan;
  const template: TemplateRecommendation = {
    ...plan.template,
    templateId: insight.templateId,
    reason: insight.insight,
  };
  return { ...plan, template };
}

export function preferBulletStyle(resume: TailoredResume, style: BulletStyle | null): TailoredResume {
  if (style !== "numbered") return resume;
  const boost = <T extends { bullets: Array<{ text: string; relevance: number }> }>(items: T[]) =>
    items.map((item) => ({
      ...item,
      bullets: [...item.bullets].sort((a, b) => Number(/\d/.test(b.text)) - Number(/\d/.test(a.text)) || b.relevance - a.relevance),
    }));
  return {
    ...resume,
    experience: boost(resume.experience),
    projects: boost(resume.projects),
  };
}
