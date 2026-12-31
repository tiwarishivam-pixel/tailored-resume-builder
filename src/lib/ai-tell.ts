import {
  AI_CLICHE_PHRASES,
  CLICHE_REPLACEMENTS,
  PADDING_ADJECTIVES,
} from "./ai-tell-config";
import type { TailoredResume } from "./schema";

export type AiTellKind =
  | "dash"
  | "symbol"
  | "cliche"
  | "first-person"
  | "semicolon"
  | "colon-header"
  | "triplet"
  | "not-only"
  | "length"
  | "bold";

export type AiTellIssue = {
  path: string;
  kind: AiTellKind;
  excerpt: string;
  message: string;
  autoFixed: boolean;
};

export type AiTellReport = {
  ok: boolean;
  issues: AiTellIssue[];
  remaining: AiTellIssue[];
};

export type TextFieldKind = "bullet" | "summary" | "cover" | "other";

const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const FANCY_BULLET_RE = /[•●○▪▫►▸◆◇★☆✓✔➢]/g;
const ARROW_RE = /[→⇒➜➔➡⟶⇒]/g;
const SMART_QUOTE_RE = /[“”„‟«»]/g;
const SMART_APOS_RE = /[‘’‚‛]/g;
const FIRST_PERSON_RE = /\b(I|I'm|I've|I'd|me|my|mine|we|we're|we've|our|ours)\b/;
const NOT_ONLY_RE = /\bnot only\b[\s\S]{0,80}\bbut also\b/i;
const TRIPLET_RE =
  /\b([A-Za-z][A-Za-z-]{2,}),\s+([A-Za-z][A-Za-z-]{2,}),\s+and\s+([A-Za-z][A-Za-z-]{2,})\b/g;

function excerpt(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 140);
}

function pushIssue(
  issues: AiTellIssue[],
  path: string,
  kind: AiTellKind,
  text: string,
  message: string,
  autoFixed: boolean,
) {
  issues.push({ path, kind, excerpt: excerpt(text), message, autoFixed });
}

function replaceDashes(text: string): string {
  return text
    .replace(/\s*[\u2014\u2015]\s*/g, ", ")
    .replace(/(\d)\s*[\u2013]\s*(\d)/g, "$1-$2")
    .replace(/\s*[\u2013]\s*/g, " to ");
}

function stripDecorations(text: string): string {
  return text
    .replace(EMOJI_RE, "")
    .replace(FANCY_BULLET_RE, "")
    .replace(ARROW_RE, " to ")
    .replace(SMART_QUOTE_RE, '"')
    .replace(SMART_APOS_RE, "'")
    .replace(/\u2026/g, "...")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1");
}

function replaceCliches(text: string): string {
  let next = text;
  const phrases = [...AI_CLICHE_PHRASES].sort((a, b) => b.length - a.length);
  for (const phrase of phrases) {
    const replacement = CLICHE_REPLACEMENTS[phrase] ?? "";
    const pattern = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
    next = next.replace(pattern, replacement);
  }
  return next;
}

function collapsePaddingTriplets(text: string): string {
  return text.replace(TRIPLET_RE, (match, a: string, b: string, c: string) => {
    const items = [a, b, c].map((item) => item.toLowerCase());
    const padding = items.filter((item) => PADDING_ADJECTIVES.includes(item));
    if (padding.length >= 2) return a;
    return match;
  });
}

function tidy(text: string): string {
  return text
    .replace(/\s+,/g, ",")
    .replace(/,\s*,+/g, ",")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+\./g, ".")
    .replace(/\(\s*\)/g, "")
    .replace(/^[,.\s]+/, "")
    .replace(/\s+,/g, ",")
    .trim();
}

function findCliches(text: string): string[] {
  const lower = text.toLowerCase();
  return AI_CLICHE_PHRASES.filter((phrase) => lower.includes(phrase));
}

function findTriplets(text: string): string[] {
  return [...text.matchAll(TRIPLET_RE)].map((match) => match[0]);
}

export function inspectText(text: string, path: string, kind: TextFieldKind = "other"): AiTellIssue[] {
  const issues: AiTellIssue[] = [];
  if (!text.trim()) return issues;
  if (/[\u2013\u2014\u2015]/.test(text)) {
    pushIssue(issues, path, "dash", text, "Em dash or en dash used as punctuation.", false);
  }
  if (new RegExp(EMOJI_RE.source, "u").test(text) || /[•●○▪▫►▸◆◇★☆✓✔➢→⇒➜➔➡⟶…]/.test(text)) {
    pushIssue(issues, path, "symbol", text, "Decorative symbol, arrow, emoji, or unicode ellipsis.", false);
  }
  if (/[“”„‟«»‘’‚‛]/.test(text)) {
    pushIssue(issues, path, "symbol", text, "Curly quotes in generated text.", false);
  }
  if (/\*\*|__/.test(text)) {
    pushIssue(issues, path, "bold", text, "Bold markup in generated text.", false);
  }
  if (kind === "bullet" && /^[A-Z][A-Za-z0-9 /&+-]{1,28}:\s+\S/.test(text.trim())) {
    pushIssue(issues, path, "colon-header", text, "Colon used as a header inside a bullet.", false);
  }
  if ((text.match(/;/g) ?? []).length >= 1 && kind !== "cover") {
    pushIssue(issues, path, "semicolon", text, "Semicolon chain in generated text.", false);
  }
  if ((text.match(/;/g) ?? []).length >= 2) {
    pushIssue(issues, path, "semicolon", text, "Semicolon chain in generated text.", false);
  }
  for (const phrase of findCliches(text)) {
    pushIssue(issues, path, "cliche", text, `AI cliche: ${phrase}.`, false);
  }
  if (kind !== "cover" && FIRST_PERSON_RE.test(text)) {
    pushIssue(issues, path, "first-person", text, "First person in resume text.", false);
  }
  if (NOT_ONLY_RE.test(text)) {
    pushIssue(issues, path, "not-only", text, '"Not only X but also Y" phrasing.', false);
  }
  for (const triplet of findTriplets(text)) {
    const parts = triplet.toLowerCase().split(/,\s+| and /);
    if (parts.filter((part) => PADDING_ADJECTIVES.includes(part)).length >= 2) {
      pushIssue(issues, path, "triplet", text, `Triplet padding: ${triplet}.`, false);
    }
  }
  if (kind === "bullet" && text.length > 220) {
    pushIssue(issues, path, "length", text, "Bullet is longer than about two lines.", false);
  }
  return issues;
}

export function autoFixText(text: string, kind: TextFieldKind = "other"): string {
  let next = text;
  next = replaceDashes(next);
  next = stripDecorations(next);
  next = replaceCliches(next);
  next = next.replace(NOT_ONLY_RE, (match) =>
    match.replace(/\bnot only\b/i, "").replace(/\bbut also\b/i, "and"),
  );
  next = collapsePaddingTriplets(next);
  if (kind !== "cover") {
    next = next.replace(/;\s*/g, ". ");
  } else {
    next = next.replace(/;\s*/g, ". ");
  }
  if (kind === "bullet") {
    next = next.replace(/^[A-Z][A-Za-z0-9 /&+-]{1,28}:\s+/, "");
  }
  if (kind !== "cover") {
    next = next.replace(/\b(I|we)\s+(built|fixed|cut|shipped|led|wrote|added|owned)\b/gi, "$2");
    next = next.replace(/\b(my|our)\b/gi, "the");
  }
  return tidy(next);
}

export function lintText(
  text: string,
  path: string,
  kind: TextFieldKind = "other",
): { text: string; issues: AiTellIssue[]; remaining: AiTellIssue[] } {
  const before = inspectText(text, path, kind);
  const fixed = autoFixText(text, kind);
  const remaining = inspectText(fixed, path, kind);
  const issues = before.map((issue) => ({
    ...issue,
    autoFixed: remaining.every((left) => left.kind !== issue.kind || left.message !== issue.message),
  }));
  return { text: fixed, issues, remaining };
}

function lintField(
  text: string,
  path: string,
  kind: TextFieldKind,
  issues: AiTellIssue[],
  remaining: AiTellIssue[],
): string {
  const result = lintText(text, path, kind);
  issues.push(...result.issues);
  remaining.push(...result.remaining);
  return result.text;
}

export function lintResume(resume: TailoredResume): { resume: TailoredResume; report: AiTellReport } {
  const issues: AiTellIssue[] = [];
  const remaining: AiTellIssue[] = [];
  const next: TailoredResume = {
    ...resume,
    summary: lintField(resume.summary, "summary", "summary", issues, remaining),
    education: resume.education.map((item, index) => ({
      ...item,
      highlights: item.highlights.map((bullet, bIndex) => ({
        ...bullet,
        text: lintField(bullet.text, `education[${index}].highlights[${bIndex}]`, "bullet", issues, remaining),
      })),
    })),
    experience: resume.experience.map((item, index) => ({
      ...item,
      bullets: item.bullets.map((bullet, bIndex) => ({
        ...bullet,
        text: lintField(bullet.text, `experience[${index}].bullets[${bIndex}]`, "bullet", issues, remaining),
      })),
    })),
    projects: resume.projects.map((item, index) => ({
      ...item,
      bullets: item.bullets.map((bullet, bIndex) => ({
        ...bullet,
        text: lintField(bullet.text, `projects[${index}].bullets[${bIndex}]`, "bullet", issues, remaining),
      })),
    })),
    achievements: resume.achievements.map((item, index) => ({
      ...item,
      description: lintField(item.description, `achievements[${index}].description`, "bullet", issues, remaining),
    })),
  };
  return {
    resume: next,
    report: { ok: remaining.length === 0, issues, remaining },
  };
}

export function lintCoverLetter(letter: string): { text: string; report: AiTellReport } {
  const result = lintText(letter, "coverLetter", "cover");
  return {
    text: result.text,
    report: { ok: result.remaining.length === 0, issues: result.issues, remaining: result.remaining },
  };
}

export function mergeReports(...reports: AiTellReport[]): AiTellReport {
  const issues = reports.flatMap((report) => report.issues);
  const remaining = reports.flatMap((report) => report.remaining);
  return { ok: remaining.length === 0, issues, remaining };
}
