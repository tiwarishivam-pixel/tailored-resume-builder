create table if not exists chat_threads (
  id text primary key,
  owner_sub text not null,
  title text not null default 'New chat',
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists chat_threads_owner_idx
  on chat_threads (owner_sub, updated_at desc);

create table if not exists chat_messages (
  id text primary key,
  thread_id text not null references chat_threads(id) on delete cascade,
  owner_sub text not null,
  role text not null,
  content jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_thread_idx
  on chat_messages (thread_id, created_at asc);
