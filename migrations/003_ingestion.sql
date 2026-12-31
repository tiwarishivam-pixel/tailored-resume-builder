create table if not exists profile_facts (
  id text primary key,
  owner_sub text not null,
  kind text not null,
  label text not null,
  payload jsonb not null,
  provenance jsonb not null,
  confidence real not null default 0.7,
  status text not null default 'suggested',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profile_facts_owner_idx
  on profile_facts (owner_sub, status);

create table if not exists profile_conflicts (
  id text primary key,
  owner_sub text not null,
  field text not null,
  left_fact_id text not null,
  right_fact_id text not null,
  detail text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists connector_accounts (
  owner_sub text not null,
  connector text not null,
  status text not null default 'disconnected',
  consent_at timestamptz,
  last_sync_at timestamptz,
  token_cipher text,
  meta jsonb not null default '{}'::jsonb,
  primary key (owner_sub, connector)
);

create table if not exists app_secrets (
  name text primary key,
  value text not null
);
