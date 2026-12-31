create table if not exists generation_metrics (
  id text primary key,
  owner_sub text not null,
  created_at timestamptz not null default now(),
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  latency_ms jsonb not null default '{}'::jsonb,
  repair_count integer not null default 0,
  gate_failures jsonb not null default '[]'::jsonb,
  scores jsonb not null default '{}'::jsonb
);

create index if not exists generation_metrics_created_idx on generation_metrics (created_at desc);
