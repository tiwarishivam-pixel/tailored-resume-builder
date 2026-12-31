import type { SectionId, TailoredResume } from "../schema";
import { normalize } from "../text";
import { extractPdfText, extractResumePdfText, parseStructuredResume, structuredAtsIssues } from "./ats-structured";

export { extractPdfText };

const HEADINGS: Record<SectionId, string> = {
  summary: "summary",
  education: "education",
  experience: "experience",
  projects: "projects",
  skills: "skills",
  achievements: "achievements",
  certifications: "certifications",
  extras: "additional",
};

export async function checkAtsParse(options: {
  pdf: Buffer;
  resume: TailoredResume;
  sectionOrder: SectionId[];
  hiddenSections: SectionId[];
  keywords: string[];
}): Promise<{ ok: boolean; detail: string; text: string }> {
  const extracted = await extractResumePdfText(options.pdf);
  const text = extracted.text || (await extractPdfText(options.pdf));
  const hay = normalize(text);
  if (!hay) return { ok: false, detail: "PDF text could not be extracted.", text };

  const missing: string[] = [];
  if (options.resume.contact.fullName && !hay.includes(normalize(options.resume.contact.fullName))) {
    missing.push("name");
  }
  if (options.resume.contact.email && !hay.includes(normalize(options.resume.contact.email))) {
    missing.push("email");
  }

  const visible = options.sectionOrder.filter((id) => !options.hiddenSections.includes(id));
  const positions: number[] = [];
  for (const id of visible) {
    const hasContent =
      id === "summary"
        ? Boolean(options.resume.summary)
        : id === "education"
          ? options.resume.education.length > 0
          : id === "experience"
            ? options.resume.experience.length > 0
            : id === "projects"
              ? options.resume.projects.length > 0
              : id === "skills"
                ? options.resume.skills.length > 0
                : id === "achievements"
                  ? options.resume.achievements.length > 0
                  : id === "certifications"
                    ? options.resume.certifications.length > 0
                    : options.resume.extras.length > 0;
    if (!hasContent) continue;
    const heading = HEADINGS[id];
    const index = hay.indexOf(heading);
    if (index < 0) missing.push(heading);
    else positions.push(index);
  }
  for (let i = 1; i < positions.length; i += 1) {
    if (positions[i] < positions[i - 1]) missing.push("section order");
  }

  const readableKeywords = options.keywords.filter((keyword) => {
    const normalized = normalize(keyword);
    if (hay.includes(normalized)) return true;
    return normalized
      .split(" ")
      .filter((token) => token.length > 3)
      .some((token) => hay.includes(token));
  });
  if (options.keywords.length > 0 && readableKeywords.length === 0) {
    missing.push("keywords");
  }

  const structured = { ...parseStructuredResume(text), extractor: extracted.extractor };
  missing.push(...structuredAtsIssues(structured, options.resume));

  return {
    ok: missing.length === 0,
    detail: missing.length
      ? `ATS parse missed: ${missing.join(", ")}.`
      : `PDF text is readable in section order via ${extracted.extractor}.`,
    text,
  };
}
