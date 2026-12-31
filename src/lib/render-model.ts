import { SECTION_IDS, type SectionId, type TailoredResume } from "./schema";
import type { TemplateStyle } from "./templates/catalog";

const TITLES: Record<SectionId, string> = {
  summary: "Summary",
  education: "Education",
  experience: "Experience",
  projects: "Projects",
  skills: "Skills",
  achievements: "Achievements",
  certifications: "Certifications",
  extras: "Additional",
};

export function formatDates(value: string): string {
  return value
    .replace(/\s*[\u2013\u2014]\s*/g, " - ")
    .replace(/\s+to\s+/gi, " - ")
    .replace(/\s+-\s+/g, " - ")
    .trim();
}

export function defaultSectionOrder(style: TemplateStyle): SectionId[] {
  if (style.layout === "fresher") {
    return ["summary", "education", "projects", "experience", "skills", "achievements", "certifications", "extras"];
  }
  if (style.layout === "technical") {
    return ["summary", "skills", "experience", "projects", "education", "achievements", "certifications", "extras"];
  }
  if (style.layout === "business") {
    return ["summary", "experience", "achievements", "skills", "education", "projects", "certifications", "extras"];
  }
  if (style.layout === "academic") {
    return ["summary", "education", "experience", "projects", "achievements", "skills", "certifications", "extras"];
  }
  return ["summary", "experience", "projects", "education", "skills", "achievements", "certifications", "extras"];
}

export function buildRenderModel(
  resume: TailoredResume,
  sectionOrder: SectionId[],
  hiddenSections: SectionId[],
) {
  const hidden = new Set(hiddenSections);
  const order = (sectionOrder.length ? sectionOrder : [...SECTION_IDS]).filter((id) => !hidden.has(id));
  return {
    contact: resume.contact,
    summary: resume.summary,
    sections: order.map((id) => ({ id, title: TITLES[id], kind: id })),
    education: resume.education.map((item) => ({ ...item, dates: formatDates(item.dates) })),
    experience: resume.experience.map((item) => ({ ...item, dates: formatDates(item.dates) })),
    projects: resume.projects.map((item) => ({ ...item, dates: formatDates(item.dates) })),
    skills: resume.skills,
    achievements: resume.achievements,
    certifications: resume.certifications,
    extras: resume.extras,
  };
}
