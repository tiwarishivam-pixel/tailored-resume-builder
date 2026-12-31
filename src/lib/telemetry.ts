import { sql } from "./db";
import { newId } from "./auth/tokens";

export type GenerationMetric = {
  id: string;
  ownerSub: string;
  createdAt: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: Record<string, number>;
  repairCount: number;
  gateFailures: string[];
  scores: Record<string, number>;
};

export function isAdminEmail(email: string): boolean {
  const allowed = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

export async function recordGenerationMetric(input: {
  ownerSub: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: Record<string, number>;
  repairCount: number;
  gateFailures: string[];
  scores: Record<string, number>;
}): Promise<void> {
  await sql(
    `insert into generation_metrics (
      id, owner_sub, tokens_in, tokens_out, latency_ms, repair_count, gate_failures, scores
    ) values ($1,$2,$3,$4,$5::jsonb,$6,$7::jsonb,$8::jsonb)`,
    [
      newId("met"),
      input.ownerSub,
      input.tokensIn,
      input.tokensOut,
      JSON.stringify(input.latencyMs),
      input.repairCount,
      JSON.stringify(input.gateFailures),
      JSON.stringify(input.scores),
    ],
  );
}

export async function listGenerationMetrics(limit = 50): Promise<GenerationMetric[]> {
  const rows = await sql<Record<string, unknown>>(
    `select id, owner_sub, created_at, tokens_in, tokens_out, latency_ms, repair_count, gate_failures, scores
     from generation_metrics order by created_at desc limit $1`,
    [limit],
  );
  return rows.map((row) => ({
    id: String(row.id),
    ownerSub: String(row.owner_sub),
    createdAt: String(row.created_at),
    tokensIn: Number(row.tokens_in ?? 0),
    tokensOut: Number(row.tokens_out ?? 0),
    latencyMs: (row.latency_ms ?? {}) as Record<string, number>,
    repairCount: Number(row.repair_count ?? 0),
    gateFailures: (row.gate_failures ?? []) as string[],
    scores: (row.scores ?? {}) as Record<string, number>,
  }));
}
