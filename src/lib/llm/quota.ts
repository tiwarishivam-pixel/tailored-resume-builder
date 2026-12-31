import { privateJson } from "../auth";
import { consumeRateLimit } from "../auth/rate-limit";
import { clientIp } from "../auth/request";
import { sql } from "../db";

export const LLM_LIMIT_MESSAGE =
  "You've reached the generation limit. Wait a few minutes, or try again tomorrow if you've used today's allowance.";

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export function llmDailyCap(): number {
  return positiveInt(process.env.LLM_DAILY_CAP, 20);
}

export function llmUserLimit(): number {
  return positiveInt(process.env.LLM_USER_LIMIT, 30);
}

export function llmIpLimit(): number {
  return positiveInt(process.env.LLM_IP_LIMIT, 60);
}

async function consumeDailyCap(userId: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const rows = await sql<{ count: number }>(
    `insert into llm_daily_usage (user_id, day, count)
     values ($1, $2, 1)
     on conflict (user_id, day) do update set count = llm_daily_usage.count + 1
     returning count`,
    [userId, day],
  );
  return Number(rows[0]?.count ?? 0) <= llmDailyCap();
}

export async function enforceLlmQuota(request: Request, userId: string): Promise<Response | null> {
  const ip = clientIp(request) || "unknown";
  const userLimit = await consumeRateLimit(`llm:user:${userId}`, llmUserLimit());
  if (!userLimit.ok) return privateJson({ error: LLM_LIMIT_MESSAGE }, 429);
  const ipLimit = await consumeRateLimit(`llm:ip:${ip}`, llmIpLimit());
  if (!ipLimit.ok) return privateJson({ error: LLM_LIMIT_MESSAGE }, 429);
  if (!(await consumeDailyCap(userId))) return privateJson({ error: LLM_LIMIT_MESSAGE }, 429);
  return null;
}
