import type { TailoredResume } from "../schema";
import { normalize } from "../text";

const PAST_VERBS = new Set([
  "built",
  "fixed",
  "cut",
  "shipped",
  "led",
  "wrote",
  "added",
  "owned",
  "grew",
  "ran",
  "made",
  "kept",
  "set",
  "won",
  "taught",
  "sold",
  "drove",
  "held",
  "left",
  "met",
  "paid",
  "sent",
  "spent",
]);

export type GrammarIssue = { path: string; message: string };

function firstVerb(text: string): string {
  return normalize(text).split(" ")[0] ?? "";
}

function looksPast(verb: string): boolean {
  return PAST_VERBS.has(verb) || verb.endsWith("ed");
}

export function checkGrammar(resume: TailoredResume): { ok: boolean; issues: GrammarIssue[] } {
  const issues: GrammarIssue[] = [];
  const seen = new Set<string>();

  const checkBullets = (
    path: string,
    bullets: Array<{ text: string }>,
    requireVerb: boolean,
    currentRole: boolean,
  ) => {
    const verbs: string[] = [];
    bullets.forEach((bullet, index) => {
      const text = bullet.text.trim();
      const itemPath = `${path}[${index}]`;
      if (!text) {
        issues.push({ path: itemPath, message: "Empty bullet." });
        return;
      }
      const key = normalize(text);
      if (seen.has(key)) issues.push({ path: itemPath, message: "Duplicate bullet." });
      seen.add(key);
      if (requireVerb) {
        if (!/^[A-Z]/.test(text)) issues.push({ path: itemPath, message: "Bullet should start with a capital letter." });
        if (!/[.]$/.test(text)) issues.push({ path: itemPath, message: "Bullet should end with a period." });
        const verb = firstVerb(text);
        verbs.push(verb);
        if (!currentRole && verb && !looksPast(verb)) {
          issues.push({ path: itemPath, message: `Bullet should use past tense, found "${verb}".` });
        }
      }
    });
    for (let i = 1; i < verbs.length; i += 1) {
      if (verbs[i] && verbs[i] === verbs[i - 1]) {
        issues.push({ path, message: `Repeated opening verb "${verbs[i]}".` });
      }
    }
  };

  resume.experience.forEach((item, index) => {
    const current = /present|current/i.test(item.dates);
    checkBullets(`experience[${index}]`, item.bullets, true, current);
  });
  resume.projects.forEach((item, index) => {
    checkBullets(`projects[${index}]`, item.bullets, true, false);
  });

  return { ok: issues.length === 0, issues };
}

export function repairGrammar(resume: TailoredResume): TailoredResume {
  const fix = (text: string) => {
    let next = text.trim();
    if (!next) return next;
    next = next.charAt(0).toUpperCase() + next.slice(1);
    if (!/[.]$/.test(next)) next = `${next}.`;
    return next;
  };
  const dedupe = <T extends { text: string }>(bullets: T[]) => {
    const seen = new Set<string>();
    return bullets.filter((bullet) => {
      const key = normalize(bullet.text);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  return {
    ...resume,
    experience: resume.experience.map((item) => ({
      ...item,
      bullets: dedupe(item.bullets.map((bullet) => ({ ...bullet, text: fix(bullet.text) }))),
    })),
    projects: resume.projects.map((item) => ({
      ...item,
      bullets: dedupe(item.bullets.map((bullet) => ({ ...bullet, text: fix(bullet.text) }))),
    })),
  };
}
