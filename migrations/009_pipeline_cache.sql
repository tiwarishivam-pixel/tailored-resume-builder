create table if not exists pipeline_cache (
  owner_sub text not null,
  kind text not null,
  content_hash text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (owner_sub, kind, content_hash)
);
