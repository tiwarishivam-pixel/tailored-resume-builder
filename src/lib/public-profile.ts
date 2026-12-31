import { sql } from "./db";
import { getGenerationProfile } from "./ingest/store";
import { listResumes } from "./store";
import type { Profile, TailoredResume } from "./schema";

export type PublicVisibility = "public" | "unlisted" | "private";

export type PublicSettings = {
  username: string;
  visibility: PublicVisibility;
  fieldVisibility: Record<string, boolean>;
  contactEmail: string;
};

const DEFAULT_FIELDS: Record<string, boolean> = {
  summary: true,
  experience: true,
  projects: true,
  education: true,
  skills: true,
  email: false,
  phone: false,
  resume: true,
};

export async function getPublicSettings(owner: string): Promise<PublicSettings | null> {
  const rows = await sql<Record<string, unknown>>(
    "select username, visibility, field_visibility, contact_email from public_profiles where owner_sub = $1",
    [owner],
  );
  if (!rows[0]) return null;
  return {
    username: String(rows[0].username),
    visibility: rows[0].visibility as PublicVisibility,
    fieldVisibility: { ...DEFAULT_FIELDS, ...((rows[0].field_visibility as Record<string, boolean>) ?? {}) },
    contactEmail: String(rows[0].contact_email ?? ""),
  };
}

export async function savePublicSettings(owner: string, settings: PublicSettings): Promise<PublicSettings> {
  await sql(
    `insert into public_profiles (owner_sub, username, visibility, field_visibility, contact_email, updated_at)
     values ($1, $2, $3, $4::jsonb, $5, now())
     on conflict (owner_sub) do update set
       username = excluded.username,
       visibility = excluded.visibility,
       field_visibility = excluded.field_visibility,
       contact_email = excluded.contact_email,
       updated_at = now()`,
    [owner, settings.username, settings.visibility, JSON.stringify(settings.fieldVisibility), settings.contactEmail],
  );
  await sql("update users set username = $2 where id = $1", [owner, settings.username]);
  return settings;
}

export function filterProfile(profile: Profile, fields: Record<string, boolean>): Partial<Profile> {
  return {
    contact: {
      ...profile.contact,
      email: fields.email ? profile.contact.email : "",
      phone: fields.phone ? profile.contact.phone : "",
    },
    summary: fields.summary ? profile.summary : "",
    experience: fields.experience ? profile.experience : [],
    projects: fields.projects ? profile.projects : [],
    education: fields.education ? profile.education : [],
    skills: fields.skills ? profile.skills : [],
    achievements: fields.achievements === false ? [] : profile.achievements,
    certifications: fields.certifications === false ? [] : profile.certifications,
    extras: fields.extras === false ? [] : profile.extras,
  };
}

function redactContact<T extends { email?: string; phone?: string }>(contact: T, fields: Record<string, boolean>): T {
  return {
    ...contact,
    email: fields.email ? contact.email : "",
    phone: fields.phone ? contact.phone : "",
  };
}

export function filterTailored(resume: TailoredResume, fields: Record<string, boolean>): TailoredResume {
  return {
    ...resume,
    contact: redactContact(resume.contact, fields),
    summary: fields.summary ? resume.summary : "",
    summarySource: fields.summary ? resume.summarySource : "",
    experience: fields.experience ? resume.experience : [],
    projects: fields.projects ? resume.projects : [],
    education: fields.education ? resume.education : [],
    skills: fields.skills ? resume.skills : [],
    achievements: fields.achievements === false ? [] : resume.achievements,
    certifications: fields.certifications === false ? [] : resume.certifications,
    extras: fields.extras === false ? [] : resume.extras,
  };
}

function stripHiddenValues(value: unknown, hidden: string[], hideEmail: boolean, hidePhone: boolean): unknown {
  if (Array.isArray(value)) return value.map((item) => stripHiddenValues(item, hidden, hideEmail, hidePhone));
  if (!value || typeof value !== "object") {
    if (typeof value === "string" && hidden.some((secret) => secret && value.includes(secret))) return "";
    return value;
  }
  const next: Record<string, unknown> = {};
  for (const [nestedKey, nested] of Object.entries(value)) {
    if (nestedKey === "email" && hideEmail) {
      next[nestedKey] = "";
      continue;
    }
    if (nestedKey === "phone" && hidePhone) {
      next[nestedKey] = "";
      continue;
    }
    next[nestedKey] = stripHiddenValues(nested, hidden, hideEmail, hidePhone);
  }
  return next;
}

export async function loadPublicProfile(username: string, viewerSub?: string) {
  const rows = await sql<{ owner_sub: string; visibility: PublicVisibility; field_visibility: Record<string, boolean>; contact_email: string }>(
    "select owner_sub, visibility, field_visibility, contact_email from public_profiles where username = $1",
    [username.toLowerCase()],
  );
  const row = rows[0];
  if (!row) return null;
  if (row.visibility === "private" && row.owner_sub !== viewerSub) return null;
  const fields = { ...DEFAULT_FIELDS, ...(row.field_visibility ?? {}) };
  const profile = await getGenerationProfile(row.owner_sub);
  const resumes = fields.resume ? await listResumes(row.owner_sub) : [];
  const original = resumes[0]?.tailored as TailoredResume | undefined;
  const hidden = [
    fields.email ? "" : profile.contact.email,
    fields.phone ? "" : profile.contact.phone,
    fields.email ? "" : original?.contact?.email ?? "",
    fields.phone ? "" : original?.contact?.phone ?? "",
  ].filter(Boolean);
  const payload = {
    username,
    visibility: row.visibility,
    contactEmail: row.contact_email || (fields.email ? profile.contact.email : ""),
    profile: filterProfile(profile, fields),
    resume: resumes[0]
      ? {
          id: resumes[0].id,
          title: resumes[0].title,
          company: resumes[0].company,
          tailored: original ? filterTailored(original, fields) : null,
        }
      : null,
  };
  return stripHiddenValues(payload, hidden, !fields.email, !fields.phone);
}
