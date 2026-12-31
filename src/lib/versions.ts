export type DiffLine = { kind: "same" | "add" | "remove"; text: string };

export function resumePlainText(tailored: unknown): string {
  if (!tailored || typeof tailored !== "object") return "";
  const resume = tailored as {
    contact?: { fullName?: string };
    summary?: string;
    experience?: Array<{ heading?: string; bullets?: Array<{ text?: string }> }>;
    projects?: Array<{ heading?: string; bullets?: Array<{ text?: string }> }>;
    skills?: Array<{ category?: string; items?: string[] }>;
  };
  const lines = [
    resume.contact?.fullName ?? "",
    resume.summary ?? "",
    ...(resume.experience ?? []).flatMap((item) => [item.heading ?? "", ...(item.bullets ?? []).map((bullet) => bullet.text ?? "")]),
    ...(resume.projects ?? []).flatMap((item) => [item.heading ?? "", ...(item.bullets ?? []).map((bullet) => bullet.text ?? "")]),
    ...(resume.skills ?? []).map((item) => `${item.category ?? ""}: ${(item.items ?? []).join(", ")}`),
  ];
  return lines.filter(Boolean).join("\n");
}

export function diffLines(left: string, right: string): DiffLine[] {
  const a = left.split("\n");
  const b = right.split("\n");
  const rows = a.length;
  const cols = b.length;
  const dp: number[][] = Array.from({ length: rows + 1 }, () => Array(cols + 1).fill(0));
  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = cols - 1; j >= 0; j -= 1) {
      dp[i]![j] = a[i] === b[j] ? (dp[i + 1]![j + 1] ?? 0) + 1 : Math.max(dp[i + 1]![j] ?? 0, dp[i]![j + 1] ?? 0);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    if (a[i] === b[j]) {
      out.push({ kind: "same", text: a[i]! });
      i += 1;
      j += 1;
    } else if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) {
      out.push({ kind: "remove", text: a[i]! });
      i += 1;
    } else {
      out.push({ kind: "add", text: b[j]! });
      j += 1;
    }
  }
  while (i < rows) {
    out.push({ kind: "remove", text: a[i]! });
    i += 1;
  }
  while (j < cols) {
    out.push({ kind: "add", text: b[j]! });
    j += 1;
  }
  return out;
}

export function jobVersionKey(row: { id: string; jobKey?: string; company?: string; title?: string }): string {
  const named = `${row.company ?? ""}|${row.title ?? ""}`;
  if (named !== "|") return named;
  return row.jobKey?.trim() || row.id;
}

export function savedVersionPerJob<T extends { id: string; jobKey: string; createdAt: string; company?: string; title?: string }>(
  rows: T[],
): T[] {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const key = jobVersionKey(row);
    const current = latest.get(key);
    if (!current || row.createdAt > current.createdAt) latest.set(key, row);
  }
  return [...latest.values()];
}

export function outcomeStats(rows: Array<{ templateId: string; outcome: string }>) {
  const groups = new Map<string, { callback: number; none: number }>();
  for (const row of rows) {
    const current = groups.get(row.templateId) ?? { callback: 0, none: 0 };
    if (row.outcome === "callback") current.callback += 1;
    if (row.outcome === "no_callback") current.none += 1;
    groups.set(row.templateId, current);
  }
  return [...groups.entries()]
    .map(([templateId, counts]) => {
      const total = counts.callback + counts.none;
      return {
        templateId,
        callback: counts.callback,
        none: counts.none,
        rate: total ? Math.round((counts.callback / total) * 100) : 0,
      };
    })
    .sort((a, b) => b.rate - a.rate);
}
