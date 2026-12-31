import { Document, Packer, Paragraph, TextRun } from "docx";
import type { SectionId, TailoredResume } from "./schema";

function heading(text: string) {
  return new Paragraph({
    spacing: { before: 240, after: 80 },
    children: [new TextRun({ text: text.toUpperCase(), bold: true, font: "Calibri", size: 22 })],
  });
}

function line(text: string, opts?: { bold?: boolean; italics?: boolean }) {
  return new Paragraph({
    spacing: { after: 40 },
    children: [new TextRun({ text, bold: opts?.bold, italics: opts?.italics, font: "Calibri", size: 21 })],
  });
}

export async function exportDocx(
  resume: TailoredResume,
  sectionOrder: SectionId[],
  hidden: SectionId[],
): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      children: [new TextRun({ text: resume.contact.fullName, bold: true, font: "Calibri", size: 32 })],
    }),
    line(
      [
        resume.contact.location,
        resume.contact.phone,
        resume.contact.email,
        resume.contact.linkedin,
        resume.contact.github,
        resume.contact.portfolio,
      ]
        .filter(Boolean)
        .join(" | "),
    ),
  ];

  const hiddenSet = new Set(hidden);
  for (const section of sectionOrder) {
    if (hiddenSet.has(section)) continue;
    if (section === "summary" && resume.summary) {
      children.push(heading("Summary"), line(resume.summary));
    }
    if (section === "education") {
      if (!resume.education.length) continue;
      children.push(heading("Education"));
      for (const item of resume.education) {
        children.push(line(`${item.heading}    ${item.dates}`, { bold: true }));
        children.push(line([item.subheading, item.location].filter(Boolean).join(" | "), { italics: true }));
        if (item.detail) children.push(line(item.detail));
        for (const bullet of item.highlights) children.push(line(`• ${bullet.text}`));
      }
    }
    if (section === "experience") {
      if (!resume.experience.length) continue;
      children.push(heading("Experience"));
      for (const item of resume.experience) {
        children.push(line(`${item.heading}    ${item.dates}`, { bold: true }));
        children.push(line([item.subheading, item.location].filter(Boolean).join(" | "), { italics: true }));
        for (const bullet of item.bullets) children.push(line(`• ${bullet.text}`));
      }
    }
    if (section === "projects") {
      if (!resume.projects.length) continue;
      children.push(heading("Projects"));
      for (const item of resume.projects) {
        children.push(line(`${item.heading}    ${item.dates}`, { bold: true }));
        if (item.tech.length) children.push(line(item.tech.join(", ")));
        for (const bullet of item.bullets) children.push(line(`• ${bullet.text}`));
      }
    }
    if (section === "skills" && resume.skills.length) {
      children.push(heading("Skills"));
      for (const group of resume.skills) children.push(line(`${group.category}: ${group.items.join(", ")}`));
    }
    if (section === "achievements" && resume.achievements.length) {
      children.push(heading("Achievements"));
      for (const item of resume.achievements) {
        children.push(line(`${item.title}    ${item.date}`, { bold: true }));
        if (item.description) children.push(line(item.description));
      }
    }
    if (section === "certifications" && resume.certifications.length) {
      children.push(heading("Certifications"));
      for (const item of resume.certifications) children.push(line(`${item.name} | ${item.issuer}    ${item.date}`));
    }
    if (section === "extras" && resume.extras.length) {
      children.push(heading("Additional"));
      for (const item of resume.extras) children.push(line(`${item.label}: ${item.items.join(", ")}`));
    }
  }

  const doc = new Document({ sections: [{ children }] });
  return Packer.toBuffer(doc);
}
