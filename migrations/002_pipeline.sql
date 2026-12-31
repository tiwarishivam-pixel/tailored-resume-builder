alter table resumes add column if not exists pipeline jsonb;
alter table resumes add column if not exists used_fallback boolean not null default false;
alter table resumes add column if not exists fallback_notes jsonb not null default '[]'::jsonb;
