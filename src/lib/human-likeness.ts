import type { TailoredBullet, TailoredResume } from "./schema";
import { normalize } from "./text";

export const OVERUSED_VERBS = [
  "spearheaded",
  "leveraged",
  "utilized",
  "orchestrated",
  "facilitated",
  "enabled",
  "drove",
] as const;

const VERB_REPLACEMENTS: Record<string, string> = {
  spearheaded: "Led",
  leveraged: "Used",
  utilized: "Used",
  orchestrated: "Ran",
  facilitated: "Helped",
  enabled: "Let",
  drove: "Raised",
};

const BUZZWORDS = [
  "synergy",
  "cutting-edge",
  "cutting edge",
  "robust",
  "seamless",
  "passionate",
  "innovative",
  "scalable",
  "results-driven",
  "world-class",
  "best-in-class",
  "leverage",
  "utilize",
  "disrupt",
  "game-changer",
];

export type HumanLikenessIssue = {
  kind: "structure" | "verb" | "opener" | "buzzword" | "length";
  message: string;
};

export type HumanLikenessReport = {
  ok: boolean;
  issues: HumanLikenessIssue[];
};

function allBullets(resume: TailoredResume): TailoredBullet[] {
  return [
    ...resume.experience.flatMap((item) => item.bullets),
    ...resume.projects.flatMap((item) => item.bullets),
  ];
}

function firstWord(text: string): string {
  return normalize(text).split(" ")[0] ?? "";
}

function structureKey(text: string): string {
  return normalize(text).split(" ").slice(0, 3).join(" ");
}

export function checkHumanLikeness(resume: TailoredResume): HumanLikenessReport {
  const bullets = allBullets(resume);
  const issues: HumanLikenessIssue[] = [];
  const text = [resume.summary, ...bullets.map((bullet) => bullet.text)].join(" ");
  const lower = text.toLowerCase();

  for (const verb of OVERUSED_VERBS) {
    if (new RegExp(`\\b${verb}\\b`, "i").test(text)) {
      issues.push({ kind: "verb", message: `Overused verb "${verb}".` });
    }
  }

  const openers = new Map<string, number>();
  const structures = new Map<string, number>();
  for (const bullet of bullets) {
    const opener = firstWord(bullet.text);
    if (opener) openers.set(opener, (openers.get(opener) ?? 0) + 1);
    const key = structureKey(bullet.text);
    if (key) structures.set(key, (structures.get(key) ?? 0) + 1);
  }
  for (const [opener, count] of openers) {
    if (count >= 3) issues.push({ kind: "opener", message: `${count} bullets start with "${opener}".` });
  }
  for (const [key, count] of structures) {
    if (count >= 3) issues.push({ kind: "structure", message: `${count} bullets repeat the structure "${key}".` });
  }

  const words = normalize(text).split(" ").filter(Boolean);
  const buzz = BUZZWORDS.filter((word) => lower.includes(word));
  if (buzz.length >= 2 || (words.length > 0 && buzz.length / words.length > 0.03)) {
    issues.push({ kind: "buzzword", message: `Buzzword density is high: ${buzz.join(", ")}.` });
  }

  if (bullets.length >= 4) {
    const lengths = bullets.map((bullet) => bullet.text.length);
    const mean = lengths.reduce((sum, value) => sum + value, 0) / lengths.length;
    const variance = lengths.reduce((sum, value) => sum + (value - mean) ** 2, 0) / lengths.length;
    const stdev = Math.sqrt(variance);
    if (mean > 0 && stdev / mean < 0.08) {
      issues.push({ kind: "length", message: "Bullet lengths are too uniform." });
    }
  }

  return { ok: issues.length === 0, issues };
}

function replaceVerbs(text: string): string {
  let next = text;
  for (const [verb, replacement] of Object.entries(VERB_REPLACEMENTS)) {
    next = next.replace(new RegExp(`\\b${verb}\\b`, "gi"), replacement);
  }
  for (const word of BUZZWORDS) {
    next = next.replace(new RegExp(`\\b${word}\\b`, "gi"), "");
  }
  return next.replace(/\s{2,}/g, " ").replace(/\s+\./g, ".").trim();
}

function repairBullet(bullet: TailoredBullet, openerCounts: Map<string, number>, seenOpeners: Set<string>): TailoredBullet {
  let text = replaceVerbs(bullet.text);
  const opener = firstWord(text);
  if ((openerCounts.get(opener) ?? 0) >= 3 && seenOpeners.has(opener) && bullet.sourceText) {
    text = bullet.sourceText.endsWith(".") ? bullet.sourceText : `${bullet.sourceText}.`;
  }
  if (opener) seenOpeners.add(opener);
  return { ...bullet, text };
}

export function repairHumanLikeness(resume: TailoredResume): TailoredResume {
  const bullets = allBullets(resume);
  const openerCounts = new Map<string, number>();
  for (const bullet of bullets) {
    const opener = firstWord(replaceVerbs(bullet.text));
    if (opener) openerCounts.set(opener, (openerCounts.get(opener) ?? 0) + 1);
  }
  const seen = new Set<string>();
  const lengths = bullets.map((bullet) => bullet.text.length);
  const mean = lengths.length ? lengths.reduce((sum, value) => sum + value, 0) / lengths.length : 0;
  const variance = lengths.length ? lengths.reduce((sum, value) => sum + (value - mean) ** 2, 0) / lengths.length : 0;
  const uniform = bullets.length >= 4 && mean > 0 && Math.sqrt(variance) / mean < 0.08;

  const fix = (bullet: TailoredBullet) => {
    const next = repairBullet(bullet, openerCounts, seen);
    if (uniform && bullet.sourceText) {
      return { ...next, text: bullet.sourceText.endsWith(".") ? bullet.sourceText : `${bullet.sourceText}.` };
    }
    return next;
  };

  return {
    ...resume,
    summary: replaceVerbs(resume.summary),
    experience: resume.experience.map((item) => ({ ...item, bullets: item.bullets.map(fix) })),
    projects: resume.projects.map((item) => ({ ...item, bullets: item.bullets.map(fix) })),
  };
}
