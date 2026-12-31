create table if not exists llm_daily_usage (
  user_id text not null,
  day date not null,
  count integer not null default 0,
  primary key (user_id, day)
);
