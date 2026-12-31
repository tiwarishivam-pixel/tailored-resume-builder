import { sql } from "./db";
import { newId } from "./auth/tokens";

export const APPLICATION_STATUSES = ["saved", "applied", "interview", "offer", "rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type ApplicationRecord = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  location: string;
  url: string;
  description: string;
  status: ApplicationStatus;
  notes: string;
  appliedAt: string | null;
  followUpAt: string | null;
  resumeId: string | null;
  outcome: string;
  createdAt: string;
  updatedAt: string;
};

function mapApp(row: Record<string, unknown>): ApplicationRecord {
  return {
    id: String(row.id),
    jobId: String(row.job_id ?? ""),
    title: String(row.title),
    company: String(row.company ?? ""),
    location: String(row.location ?? ""),
    url: String(row.url ?? ""),
    description: String(row.description ?? ""),
    status: row.status as ApplicationStatus,
    notes: String(row.notes ?? ""),
    appliedAt: row.applied_at ? String(row.applied_at) : null,
    followUpAt: row.follow_up_at ? String(row.follow_up_at) : null,
    resumeId: row.resume_id ? String(row.resume_id) : null,
    outcome: String(row.outcome ?? ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listApplications(owner: string): Promise<ApplicationRecord[]> {
  const rows = await sql<Record<string, unknown>>(
    "select * from applications where owner_sub = $1 order by updated_at desc",
    [owner],
  );
  return rows.map(mapApp);
}

export async function upsertApplication(
  owner: string,
  input: Partial<ApplicationRecord> & { title: string },
): Promise<ApplicationRecord> {
  const existing = input.id
    ? (await sql<Record<string, unknown>>("select * from applications where owner_sub = $1 and id = $2", [owner, input.id]))[0]
    : input.url
      ? (
          await sql<Record<string, unknown>>("select * from applications where owner_sub = $1 and url = $2", [
            owner,
            input.url,
          ])
        )[0]
      : null;
  if (existing) {
    await sql(
      `update applications set
        title = $3, company = $4, location = $5, url = $6, description = $7, status = $8, notes = $9,
        applied_at = $10, follow_up_at = $11, resume_id = $12, outcome = $13, updated_at = now()
       where owner_sub = $1 and id = $2`,
      [
        owner,
        existing.id,
        input.title ?? existing.title,
        input.company ?? existing.company,
        input.location ?? existing.location,
        input.url ?? existing.url,
        input.description ?? existing.description,
        input.status ?? existing.status,
        input.notes ?? existing.notes,
        input.appliedAt ?? existing.applied_at,
        input.followUpAt ?? existing.follow_up_at,
        input.resumeId ?? existing.resume_id,
        input.outcome ?? existing.outcome ?? "",
      ],
    );
    const rows = await sql<Record<string, unknown>>("select * from applications where id = $1", [existing.id]);
    return mapApp(rows[0]!);
  }
  const id = input.id || newId("app");
  await sql(
    `insert into applications (
      id, owner_sub, job_id, title, company, location, url, description, status, notes, applied_at, follow_up_at, resume_id, outcome
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      id,
      owner,
      input.jobId ?? "",
      input.title,
      input.company ?? "",
      input.location ?? "",
      input.url ?? "",
      input.description ?? "",
      input.status ?? "saved",
      input.notes ?? "",
      input.appliedAt ?? null,
      input.followUpAt ?? null,
      input.resumeId ?? null,
      input.outcome ?? "",
    ],
  );
  const rows = await sql<Record<string, unknown>>("select * from applications where id = $1", [id]);
  return mapApp(rows[0]!);
}

export async function dueFollowUps(owner: string): Promise<ApplicationRecord[]> {
  const rows = await sql<Record<string, unknown>>(
    `select * from applications
     where owner_sub = $1 and follow_up_at is not null and follow_up_at <= now() and status not in ('offer', 'rejected')
     order by follow_up_at asc`,
    [owner],
  );
  return rows.map(mapApp);
}
