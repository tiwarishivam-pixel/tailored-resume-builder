import { sql } from "../db";

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSec: number; error: string };

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

export async function consumeRateLimit(key: string, limit = MAX_ATTEMPTS): Promise<RateLimitResult> {
  const now = Date.now();
  const rows = await sql<{
    count: number;
    window_start: string;
    locked_until: string | null;
    failures: number;
  }>("select count, window_start, locked_until, failures from auth_rate_limits where key = $1", [key]);
  const row = rows[0];
  if (row?.locked_until && new Date(row.locked_until).getTime() > now) {
    const retryAfterSec = Math.ceil((new Date(row.locked_until).getTime() - now) / 1000);
    return { ok: false, retryAfterSec, error: "Too many attempts. Try again later." };
  }
  const windowStart = row ? new Date(row.window_start).getTime() : now;
  const expired = !row || now - windowStart > WINDOW_MS;
  const count = expired ? 1 : Number(row.count) + 1;
  if (count > limit) {
    const failures = (row?.failures ?? 0) + 1;
    const lockMs = Math.min(24 * 60 * 60 * 1000, 15 * 60 * 1000 * 2 ** Math.min(failures - 1, 6));
    const lockedUntil = new Date(now + lockMs).toISOString();
    await sql(
      `insert into auth_rate_limits (key, count, window_start, locked_until, failures)
       values ($1, $2, now(), $3, $4)
       on conflict (key) do update set count = excluded.count, locked_until = excluded.locked_until, failures = excluded.failures`,
      [key, count, lockedUntil, failures],
    );
    return { ok: false, retryAfterSec: Math.ceil(lockMs / 1000), error: "Too many attempts. Try again later." };
  }
  await sql(
    `insert into auth_rate_limits (key, count, window_start, locked_until, failures)
     values ($1, $2, now(), null, $3)
     on conflict (key) do update set
       count = excluded.count,
       window_start = case when $4 then now() else auth_rate_limits.window_start end,
       locked_until = null`,
    [key, count, row?.failures ?? 0, expired],
  );
  return { ok: true };
}

export async function recordAuthFailure(key: string): Promise<void> {
  await sql(
    `insert into auth_rate_limits (key, count, window_start, failures)
     values ($1, 1, now(), 1)
     on conflict (key) do update set failures = auth_rate_limits.failures + 1`,
    [key],
  );
}

export async function clearAuthFailures(key: string): Promise<void> {
  await sql("delete from auth_rate_limits where key = $1", [key]);
}
