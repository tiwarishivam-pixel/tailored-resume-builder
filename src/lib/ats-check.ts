import { normalize } from "./text";

export type AtsField = { name: string; value: string; found: boolean };

export type AtsCheckResult = {
  text: string;
  fields: AtsField[];
  sections: string[];
  score: number;
  fixes: string[];
};

const SECTION_NAMES = ["summary", "experience", "education", "projects", "skills", "certifications", "achievements"];

export function checkAtsText(text: string): AtsCheckResult {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const hay = normalize(text);
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
  const phone = text.match(/(\+?\d[\d\s().-]{8,}\d)/)?.[0] ?? "";
  const name = lines[0] && !lines[0].includes("@") ? lines[0] : "";
  const sections = SECTION_NAMES.filter((section) => hay.includes(section));
  const fields: AtsField[] = [
    { name: "Name", value: name, found: Boolean(name) },
    { name: "Email", value: email, found: Boolean(email) },
    { name: "Phone", value: phone, found: Boolean(phone) },
    { name: "Experience", value: sections.includes("experience") ? "Experience heading found" : "", found: sections.includes("experience") },
    { name: "Education", value: sections.includes("education") ? "Education heading found" : "", found: sections.includes("education") },
    { name: "Skills", value: sections.includes("skills") ? "Skills heading found" : "", found: sections.includes("skills") },
  ];
  const fixes: string[] = [];
  if (!name) fixes.push("Put your full name on the first line as plain text.");
  if (!email) fixes.push("Add a plain email address. Avoid icons or images for contact details.");
  if (!phone) fixes.push("Add a phone number in plain text.");
  if (!sections.includes("experience")) fixes.push("Use a standard Experience heading.");
  if (!sections.includes("education")) fixes.push("Use a standard Education heading.");
  if (!sections.includes("skills")) fixes.push("Use a standard Skills heading.");
  if (text.length < 400) fixes.push("The extracted text is short. The file may be image-based or heavily designed.");
  if (/[|]{2,}|_{5,}/.test(text)) fixes.push("Remove tables, text boxes, and decorative lines that scramble reading order.");
  const foundCount = fields.filter((field) => field.found).length;
  const score = Math.max(0, Math.min(100, Math.round((foundCount / fields.length) * 70 + (sections.length / 4) * 30) - fixes.length * 2));
  return { text, fields, sections, score, fixes };
}
