import { sql } from "./db";
import { emptyProfile, profileSchema, type Profile } from "./schema";
import type { PipelineResult } from "./pipeline/types";

export type ResumeRecord = {
  id: string;
  title: string;
  company: string;
  jobUrl: string;
  jdText: string;
  analysis: unknown;
  tailored: unknown;
  templateId: string;
  sectionOrder: unknown;
  hiddenSections: unknown;
  matchScore: number;
  keywords: unknown;
  fabrication: unknown;
  coverLetter: string;
  recruiterMessage: string;
  hiringMessage: string;
  jobKey: string;
  outcome: string;
  fitLog: unknown;
  pipeline: unknown;
  usedFallback: boolean;
  fallbackNotes: unknown;
  createdAt: string;
  updatedAt: string;
};

export async function getProfile(owner: string): Promise<Profile> {
  const rows = await sql<{ data: Profile }>("select data from profiles where owner_sub = $1", [owner]);
  if (!rows[0]) return emptyProfile();
  return profileSchema.parse(rows[0].data);
}

export async function saveProfile(owner: string, profile: Profile): Promise<Profile> {
  const current = await getProfile(owner);
  const data = profileSchema.parse({
    ...profile,
    roleTrack: profile.roleTrack ?? current.roleTrack,
  });
  await sql(
    `insert into profiles (owner_sub, data, updated_at)
     values ($1, $2::jsonb, now())
     on conflict (owner_sub) do update set data = excluded.data, updated_at = now()`,
    [owner, JSON.stringify(data)],
  );
  return data;
}

export async function listResumes(owner: string): Promise<ResumeRecord[]> {
  const rows = await sql<Record<string, unknown>>(
    `select id, title, company, job_url, jd_text, analysis, tailored, template_id, section_order,
            hidden_sections, match_score, keywords, fabrication, cover_letter, recruiter_message, hiring_message,
            job_key, outcome, fit_log, pipeline, used_fallback, fallback_notes, created_at, updated_at
     from resumes where owner_sub = $1 order by created_at desc`,
    [owner],
  );
  return rows.map(mapResume);
}

export async function getResume(owner: string, id: string): Promise<ResumeRecord | null> {
  const rows = await sql<Record<string, unknown>>(
    `select id, title, company, job_url, jd_text, analysis, tailored, template_id, section_order,
            hidden_sections, match_score, keywords, fabrication, cover_letter, recruiter_message, hiring_message,
            job_key, outcome, fit_log, pipeline, used_fallback, fallback_notes, created_at, updated_at
     from resumes where owner_sub = $1 and id = $2`,
    [owner, id],
  );
  return rows[0] ? mapResume(rows[0]) : null;
}

export async function insertResume(
  owner: string,
  input: {
    id: string;
    title: string;
    company: string;
    jobUrl: string;
    jdText: string;
    result: PipelineResult;
    coverLetter: string;
    recruiterMessage?: string;
    hiringMessage?: string;
    jobKey?: string;
  },
): Promise<void> {
  const { result } = input;
  await sql(
    `insert into resumes (
      id, owner_sub, title, company, job_url, jd_text, analysis, tailored, template_id, section_order,
      hidden_sections, match_score, keywords, fabrication, cover_letter, recruiter_message, hiring_message, job_key,
      fit_log, pipeline, used_fallback, fallback_notes
    ) values (
      $1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10::jsonb,$11::jsonb,$12,$13::jsonb,$14::jsonb,$15,$16,$17,$18,$19::jsonb,$20::jsonb,$21,$22::jsonb
    )`,
    [
      input.id,
      owner,
      input.title,
      input.company,
      input.jobUrl,
      input.jdText,
      JSON.stringify(result.analysis),
      JSON.stringify(result.resume),
      result.templateId,
      JSON.stringify(result.sectionOrder),
      JSON.stringify(result.hiddenSections),
      result.matchScore,
      JSON.stringify({ covered: result.coveredKeywords, missing: result.missingKeywords }),
      JSON.stringify(result.fabrication),
      input.coverLetter,
      input.recruiterMessage ?? "",
      input.hiringMessage ?? "",
      input.jobKey ?? (input.jobUrl || `${input.company}|${input.title}`),
      JSON.stringify({ pageCount: result.pageCount }),
      JSON.stringify({
        gates: result.gates,
        evidence: result.evidence,
        critic: result.critic,
        aiTell: result.aiTell,
        templateReason: result.templateReason,
        paperSize: (result as { paperSize?: string }).paperSize ?? "a4",
        recruiterScan: result.recruiterScan,
      }),
      result.usedFallback,
      JSON.stringify(result.fallbackNotes),
    ],
  );
}

export async function updateResume(
  owner: string,
  id: string,
  patch: Partial<{
    tailored: unknown;
    templateId: string;
    sectionOrder: unknown;
    hiddenSections: unknown;
    coverLetter: string;
    recruiterMessage: string;
    hiringMessage: string;
    outcome: string;
    pipeline: unknown;
  }>,
): Promise<void> {
  const current = await getResume(owner, id);
  if (!current) throw new Error("Resume not found");
  await sql(
    `update resumes set
      tailored = $3::jsonb,
      template_id = $4,
      section_order = $5::jsonb,
      hidden_sections = $6::jsonb,
      cover_letter = $7,
      recruiter_message = $8,
      hiring_message = $9,
      outcome = $10,
      pipeline = $11::jsonb,
      updated_at = now()
     where owner_sub = $1 and id = $2`,
    [
      owner,
      id,
      JSON.stringify(patch.tailored ?? current.tailored),
      patch.templateId ?? current.templateId,
      JSON.stringify(patch.sectionOrder ?? current.sectionOrder),
      JSON.stringify(patch.hiddenSections ?? current.hiddenSections),
      patch.coverLetter ?? current.coverLetter,
      patch.recruiterMessage ?? current.recruiterMessage,
      patch.hiringMessage ?? current.hiringMessage,
      patch.outcome ?? current.outcome,
      JSON.stringify(patch.pipeline ?? current.pipeline),
    ],
  );
}

function mapResume(row: Record<string, unknown>): ResumeRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    company: String(row.company ?? ""),
    jobUrl: String(row.job_url ?? ""),
    jdText: String(row.jd_text ?? ""),
    analysis: row.analysis,
    tailored: row.tailored,
    templateId: String(row.template_id),
    sectionOrder: row.section_order,
    hiddenSections: row.hidden_sections,
    matchScore: Number(row.match_score ?? 0),
    keywords: row.keywords,
    fabrication: row.fabrication,
    coverLetter: String(row.cover_letter ?? ""),
    recruiterMessage: String(row.recruiter_message ?? ""),
    hiringMessage: String(row.hiring_message ?? ""),
    jobKey: String(row.job_key ?? ""),
    outcome: String(row.outcome ?? ""),
    fitLog: row.fit_log,
    pipeline: row.pipeline,
    usedFallback: Boolean(row.used_fallback),
    fallbackNotes: row.fallback_notes,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}
