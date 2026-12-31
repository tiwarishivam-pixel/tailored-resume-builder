create table if not exists profiles (
  owner_sub text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists resumes (
  id text primary key,
  owner_sub text not null,
  title text not null,
  company text not null default '',
  job_url text not null default '',
  jd_text text not null,
  analysis jsonb,
  tailored jsonb not null,
  template_id text not null,
  section_order jsonb not null,
  hidden_sections jsonb not null default '[]'::jsonb,
  match_score integer not null default 0,
  keywords jsonb,
  fabrication jsonb,
  cover_letter text not null default '',
  fit_log jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists resumes_owner_created_idx
  on resumes (owner_sub, created_at desc);
