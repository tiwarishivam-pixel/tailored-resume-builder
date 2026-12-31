create table if not exists user_prefs (
  owner_sub text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
