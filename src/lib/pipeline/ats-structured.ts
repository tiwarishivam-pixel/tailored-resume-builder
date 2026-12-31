import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extractText } from "unpdf";
import type { TailoredResume } from "../schema";
import { normalize } from "../text";

export async function extractPdfText(pdf: Buffer): Promise<string> {
  const result = await extractText(new Uint8Array(pdf), { mergePages: true });
  return Array.isArray(result.text) ? result.text.join("\n") : String(result.text ?? "");
}

export type StructuredResume = {
  name: string;
  email: string;
  phone: string;
  titles: string[];
  dates: string[];
  skills: string[];
  text: string;
  extractor: "pdftotext" | "unpdf";
};

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

function pdftotextAvailable(): boolean {
  const probe = spawnSync("pdftotext", ["-v"], { encoding: "utf8" });
  return probe.status === 0 || Boolean(probe.stderr || probe.stdout);
}

export async function extractResumePdfText(pdf: Buffer): Promise<{ text: string; extractor: "pdftotext" | "unpdf" }> {
  if (pdftotextAvailable()) {
    const dir = await mkdtemp(join(tmpdir(), "onesheet-ats-"));
    const file = join(dir, "resume.pdf");
    try {
      await writeFile(file, pdf);
      const result = spawnSync("pdftotext", ["-layout", file, "-"], { encoding: "utf8", maxBuffer: 2_000_000 });
      if (result.status === 0 && result.stdout.trim()) {
        return { text: result.stdout, extractor: "pdftotext" };
      }
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
  return { text: await extractPdfText(pdf), extractor: "unpdf" };
}

export function parseStructuredResume(text: string): Omit<StructuredResume, "extractor"> {
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
  const phone = text.match(/(\+?\d[\d\s().-]{8,}\d)/)?.[0] ?? "";
  const lines = text
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const name =
    lines.find((line) => line.length > 2 && line.length < 60 && !line.includes("@") && !/\d{3}/.test(line) && !/summary|experience|education|skills/i.test(line)) ??
    "";
  const titles = lines.filter((line) => /^[A-Z][A-Za-z0-9 ,/&+-]{2,60}$/.test(line) && !/^(SUMMARY|EXPERIENCE|EDUCATION|SKILLS|PROJECTS)$/i.test(line));
  const dates = [...text.matchAll(/\b(?:19|20)\d{2}(?:\s*[-/]\s*(?:(?:19|20)\d{2}|Present|Current))?\b/gi)].map((match) => match[0]);
  const skillsBlock = text.split(/skills/i)[1] ?? text;
  const skills = skillsBlock
    .split(/[\n,|]/)
    .map((item) => item.replace(/^[^:]+:\s*/, "").trim())
    .filter((item) => item.length > 1 && item.length < 40)
    .slice(0, 40);
  return { name, email, phone, titles, dates, skills, text };
}

export async function parseResumePdf(pdf: Buffer): Promise<StructuredResume> {
  const extracted = await extractResumePdfText(pdf);
  return { ...parseStructuredResume(extracted.text), extractor: extracted.extractor };
}

export function structuredAtsIssues(parsed: StructuredResume, resume: TailoredResume): string[] {
  const hay = normalize(parsed.text);
  const missing: string[] = [];
  if (resume.contact.fullName && !hay.includes(normalize(resume.contact.fullName))) missing.push("name");
  if (resume.contact.email && !hay.includes(normalize(resume.contact.email))) missing.push("email");
  if (resume.contact.phone) {
    const want = digits(resume.contact.phone);
    const got = digits(parsed.phone) || digits(parsed.text);
    if (want && !got.includes(want) && !want.endsWith(got) && !got.endsWith(want.slice(-10))) missing.push("phone");
  }
  for (const item of resume.experience) {
    if (item.heading && !hay.includes(normalize(item.heading))) missing.push(`title ${item.heading}`);
  }
  const years = [
    ...resume.experience.map((item) => item.dates),
    ...resume.education.map((item) => item.dates),
  ]
    .join(" ")
    .match(/\b(?:19|20)\d{2}\b/g) ?? [];
  if (years.length && !years.some((year) => parsed.text.includes(year))) missing.push("dates");
  const skills = resume.skills.flatMap((group) => group.items);
  const missingSkills = skills.filter((skill) => !hay.includes(normalize(skill)));
  if (skills.length && missingSkills.length === skills.length) missing.push("skills");
  else if (missingSkills.length) missing.push(`skills ${missingSkills.slice(0, 3).join(", ")}`);
  return missing;
}
