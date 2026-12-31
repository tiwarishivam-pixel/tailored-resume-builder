create table if not exists users (
  id text primary key,
  name text not null default '',
  email text not null unique,
  email_verified timestamptz,
  image text,
  password_hash text,
  username text unique,
  totp_enabled boolean not null default false,
  totp_secret_cipher text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists accounts (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  type text not null,
  provider text not null,
  provider_account_id text not null,
  refresh_token text,
  access_token text,
  expires_at integer,
  token_type text,
  scope text,
  id_token text,
  session_state text,
  unique (provider, provider_account_id)
);

create table if not exists sessions (
  id text primary key,
  session_token_hash text not null unique,
  user_id text not null references users(id) on delete cascade,
  expires timestamptz not null,
  user_agent text not null default '',
  ip text not null default '',
  device_label text not null default '',
  two_factor_ok boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists sessions_user_idx on sessions (user_id, last_seen_at desc);

create table if not exists verification_tokens (
  identifier text not null,
  token_hash text not null,
  purpose text not null,
  expires timestamptz not null,
  used_at timestamptz,
  primary key (identifier, purpose, token_hash)
);

create table if not exists backup_codes (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  code_hash text not null,
  used_at timestamptz
);

create table if not exists webauthn_credentials (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  public_key text not null,
  counter integer not null default 0,
  transports text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists auth_challenges (
  id text primary key,
  user_id text,
  kind text not null,
  payload text not null,
  expires timestamptz not null
);

create table if not exists auth_rate_limits (
  key text primary key,
  count integer not null default 0,
  window_start timestamptz not null default now(),
  locked_until timestamptz,
  failures integer not null default 0
);

create table if not exists audit_events (
  id text primary key,
  user_id text not null,
  kind text not null,
  detail text not null default '',
  ip text not null default '',
  user_agent text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists audit_events_user_idx on audit_events (user_id, created_at desc);

create table if not exists mailbox (
  id text primary key,
  user_id text,
  email text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists known_devices (
  user_id text not null,
  fingerprint text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, fingerprint)
);

create table if not exists extension_tokens (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  token_hash text not null unique,
  label text not null default 'Browser extension',
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table if not exists applications (
  id text primary key,
  owner_sub text not null,
  job_id text not null default '',
  title text not null,
  company text not null default '',
  location text not null default '',
  url text not null default '',
  description text not null default '',
  status text not null default 'saved',
  notes text not null default '',
  applied_at timestamptz,
  follow_up_at timestamptz,
  resume_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists applications_owner_idx on applications (owner_sub, status, updated_at desc);

create table if not exists saved_searches (
  id text primary key,
  owner_sub text not null,
  name text not null,
  role text not null default '',
  location text not null default '',
  remote boolean not null default false,
  fresher boolean not null default false,
  min_score integer not null default 60,
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id text primary key,
  owner_sub text not null,
  kind text not null,
  title text not null,
  body text not null default '',
  href text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_owner_idx on notifications (owner_sub, created_at desc);

create table if not exists public_profiles (
  owner_sub text primary key,
  username text not null unique,
  visibility text not null default 'private',
  field_visibility jsonb not null default '{}'::jsonb,
  contact_email text not null default '',
  updated_at timestamptz not null default now()
);

alter table resumes add column if not exists job_key text not null default '';
alter table resumes add column if not exists outcome text not null default '';
alter table resumes add column if not exists recruiter_message text not null default '';
alter table resumes add column if not exists hiring_message text not null default '';
