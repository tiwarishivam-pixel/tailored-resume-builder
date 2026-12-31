export const APPLICATION_OUTCOMES = ["callback", "interview", "offer", "rejected", "no_reply"] as const;
export type ApplicationOutcome = (typeof APPLICATION_OUTCOMES)[number];

export function isCallbackOutcome(outcome: string): boolean {
  return outcome === "callback" || outcome === "interview" || outcome === "offer";
}

export function followUpDraft(input: {
  title: string;
  company: string;
  name?: string;
}): string {
  const company = input.company || "your team";
  const name = input.name?.trim() || "Candidate";
  return [
    "Hi,",
    "",
    `I applied for the ${input.title} role at ${company} a week ago and wanted to follow up.`,
    "I am still interested and happy to share any extra detail that would help.",
    "",
    "Thank you,",
    name,
  ].join("\n");
}

export function dueForFollowUp(appliedAt: string | null, outcome: string, now = Date.now()): boolean {
  if (!appliedAt) return false;
  if (outcome && outcome !== "no_reply") return false;
  const applied = Date.parse(appliedAt);
  if (Number.isNaN(applied)) return false;
  return now - applied >= 7 * 24 * 60 * 60 * 1000;
}

export function callbackStats(
  rows: Array<{ templateId: string; resumeId: string; resumeTitle: string; outcome: string }>,
) {
  const templates = new Map<string, { callbacks: number; total: number }>();
  const versions = new Map<string, { title: string; callbacks: number; total: number }>();
  for (const row of rows) {
    if (!row.outcome) continue;
    const hit = isCallbackOutcome(row.outcome) ? 1 : 0;
    const template = templates.get(row.templateId) ?? { callbacks: 0, total: 0 };
    template.callbacks += hit;
    template.total += 1;
    templates.set(row.templateId, template);
    const versionKey = row.resumeId || row.resumeTitle;
    const version = versions.get(versionKey) ?? { title: row.resumeTitle || "Untitled resume", callbacks: 0, total: 0 };
    version.callbacks += hit;
    version.total += 1;
    versions.set(versionKey, version);
  }
  const rank = (callbacks: number, total: number) => (total ? Math.round((callbacks / total) * 100) : 0);
  return {
    templates: [...templates.entries()]
      .map(([templateId, counts]) => ({ templateId, ...counts, rate: rank(counts.callbacks, counts.total) }))
      .sort((a, b) => b.rate - a.rate),
    versions: [...versions.entries()]
      .map(([resumeId, counts]) => ({ resumeId, ...counts, rate: rank(counts.callbacks, counts.total) }))
      .sort((a, b) => b.rate - a.rate),
  };
}
