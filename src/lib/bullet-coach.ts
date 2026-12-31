import { inspectText } from "./ai-tell";
import { checkFabrication } from "./fabrication";
import type { Profile, TailoredResume } from "./schema";
import { extractNumbers } from "./text";
import { skillMatches } from "./fit-score";

export type CoachAction = "metric" | "tighten" | "align" | "rephrase";

export type CoachSuggestion = {
  ok: boolean;
  suggestion: string;
  reason: string;
};

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/[.]+$/, "") + ".";
}

function tighten(text: string): string {
  const cleaned = text
    .replace(/\b(successfully|various|several|very|really|just|that|in order to)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned.split(" ");
  return oneLine(words.slice(0, 22).join(" "));
}

function profileText(profile: Profile): string {
  return JSON.stringify(profile);
}

export function suggestBullet(input: {
  action: CoachAction;
  bullet: string;
  sourceText: string;
  profile: Profile;
  jdText: string;
  resume: TailoredResume;
  path: string;
}): CoachSuggestion {
  const source = `${input.sourceText} ${input.bullet}`;
  const facts = `${source} ${profileText(input.profile)}`;
  let suggestion = input.bullet;
  if (input.action === "tighten") suggestion = tighten(input.bullet);
  if (input.action === "rephrase") {
    suggestion = oneLine(input.bullet.replace(/^Built/i, "Shipped").replace(/^Wrote/i, "Created"));
    if (suggestion === oneLine(input.bullet)) suggestion = oneLine(`Delivered ${input.bullet.replace(/^[A-Z]/, (c) => c.toLowerCase())}`);
  }
  if (input.action === "metric") {
    const numbers = extractNumbers(source);
    if (!numbers.length) {
      return { ok: false, suggestion: input.bullet, reason: "No metric is in your verified facts for this bullet." };
    }
    if (!extractNumbers(input.bullet).length) {
      suggestion = oneLine(`${input.bullet.replace(/[.]+$/, "")}, including ${numbers[0]}`);
    } else {
      suggestion = tighten(input.bullet);
    }
  }
  if (input.action === "align") {
    const words = input.jdText.split(/\W+/).filter((word) => word.length > 3);
    const hit = words.find((word) => skillMatches(word, facts) && !skillMatches(word, input.bullet));
    suggestion = hit ? oneLine(`${input.bullet.replace(/[.]+$/, "")} using ${hit}`) : tighten(input.bullet);
  }

  const invented = extractNumbers(suggestion).filter((num) => !extractNumbers(source).includes(num));
  if (invented.length) {
    return { ok: false, suggestion: input.bullet, reason: "That suggestion adds a number that is not in your facts." };
  }

  const next = structuredClone(input.resume);
  const apply = (bullets: Array<{ text: string }>) => {
    const found = bullets.find((item) => item.text === input.bullet);
    if (found) found.text = suggestion;
  };
  for (const role of next.experience) apply(role.bullets);
  for (const project of next.projects) apply(project.bullets);
  const fabrication = checkFabrication(input.profile, next);
  if (!fabrication.ok) {
    return { ok: false, suggestion: input.bullet, reason: fabrication.issues[0]?.reason ?? "That suggestion is not backed by your facts." };
  }
  const lint = inspectText(suggestion, input.path, "bullet");
  if (lint.length) {
    return { ok: false, suggestion: input.bullet, reason: lint[0]?.message ?? "That suggestion failed the style check." };
  }
  return { ok: true, suggestion, reason: "Checked against your facts and the style rules." };
}

export function replaceBullet(resume: TailoredResume, original: string, nextText: string): TailoredResume {
  const copy = structuredClone(resume);
  const apply = (bullets: Array<{ text: string }>) => {
    const found = bullets.find((item) => item.text === original);
    if (found) found.text = nextText;
  };
  for (const role of copy.experience) apply(role.bullets);
  for (const project of copy.projects) apply(project.bullets);
  return copy;
}
