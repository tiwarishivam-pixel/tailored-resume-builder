export function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokens(value: string): string[] {
  return normalize(value)
    .split(" ")
    .filter((token) => token.length > 1);
}

export function extractNumbers(value: string): string[] {
  const matches = value.match(/\d+(?:\.\d+)?%?/g) ?? [];
  return matches.map((item) => item.replace(/%$/, ""));
}

export function includesNormalized(haystack: string, needle: string): boolean {
  const n = normalize(needle);
  if (!n) return true;
  return normalize(haystack).includes(n);
}

export function overlapScore(text: string, keywords: string[]): number {
  if (keywords.length === 0) return 0;
  const hay = normalize(text);
  let hits = 0;
  for (const keyword of keywords) {
    const key = normalize(keyword);
    if (key && hay.includes(key)) hits += 1;
  }
  return hits / keywords.length;
}

export function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const key = normalize(value);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(value.trim());
  }
  return out;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
