import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { sql } from "../db";

const ownerStore = new AsyncLocalStorage<string>();
const memory = new Map<string, unknown>();
const stats = { hits: 0, misses: 0 };

export function contentHash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function runWithCacheOwner<T>(owner: string, fn: () => Promise<T>): Promise<T> {
  return ownerStore.run(owner || "shared", fn);
}

export function cacheStats() {
  return { ...stats };
}

export function resetCacheStats() {
  stats.hits = 0;
  stats.misses = 0;
}

function ownerKey(): string {
  return ownerStore.getStore() || "shared";
}

export function embedText(text: string): number[] {
  const vector = new Array<number>(32).fill(0);
  for (const token of text.toLowerCase().split(/[^a-z0-9+#]+/).filter((part) => part.length > 1)) {
    const slot = Number.parseInt(contentHash(token).slice(0, 8), 16) % vector.length;
    vector[slot] += 1;
  }
  return vector;
}

export async function readCache<T>(kind: string, raw: string): Promise<T | null> {
  const hash = contentHash(raw);
  const key = `${ownerKey()}:${kind}:${hash}`;
  if (memory.has(key)) {
    stats.hits += 1;
    return memory.get(key) as T;
  }
  try {
    const rows = await sql<{ payload: T }>(
      "select payload from pipeline_cache where owner_sub = $1 and kind = $2 and content_hash = $3",
      [ownerKey(), kind, hash],
    );
    if (rows[0]) {
      stats.hits += 1;
      memory.set(key, rows[0].payload);
      return rows[0].payload;
    }
  } catch {
    // Tests and first boot can run before the cache table exists.
  }
  stats.misses += 1;
  return null;
}

export async function writeCache(kind: string, raw: string, payload: unknown): Promise<void> {
  const hash = contentHash(raw);
  const key = `${ownerKey()}:${kind}:${hash}`;
  memory.set(key, payload);
  try {
    await sql(
      `insert into pipeline_cache (owner_sub, kind, content_hash, payload)
       values ($1, $2, $3, $4::jsonb)
       on conflict (owner_sub, kind, content_hash) do update set payload = excluded.payload`,
      [ownerKey(), kind, hash, JSON.stringify(payload)],
    );
  } catch {
    // Memory cache still serves the current process.
  }
}

export async function cachedEmbedding(text: string): Promise<number[]> {
  const cached = await readCache<number[]>("embedding", text);
  if (cached) return cached;
  const vector = embedText(text);
  await writeCache("embedding", text, vector);
  return vector;
}
