import { llmMode, parseResumeText } from "../llm";
import { mockParseResume } from "../mock-llm";
import { newId, type Profile } from "../schema";
import { factsFromProfile } from "./merge";
import type { ConnectorId, ProfileFact, RawDocument } from "./types";

function factsFromParsed(profile: Profile, connector: ConnectorId, sourceRef: string, confidence: number): ProfileFact[] {
  return factsFromProfile(profile, connector, sourceRef).map((fact) => ({
    ...fact,
    status: "suggested" as const,
    confidence,
    provenance: [{ source: connector, sourceRef, confidence }],
  }));
}

export function parseLinkedInCsv(files: Record<string, string>): Profile {
  const profile = mockParseResume("");
  profile.contact.fullName = "";
  const profileCsv = files["Profile.csv"] ?? files["profile.csv"] ?? "";
  const positions = files["Positions.csv"] ?? files["positions.csv"] ?? "";
  const education = files["Education.csv"] ?? files["education.csv"] ?? "";
  const skills = files["Skills.csv"] ?? files["skills.csv"] ?? "";
  const certifications = files["Certifications.csv"] ?? files["certifications.csv"] ?? "";

  const profileRows = csvRows(profileCsv);
  if (profileRows[0]) {
    const row = profileRows[0];
    profile.contact.fullName = [row["First Name"], row["Last Name"]].filter(Boolean).join(" ");
    profile.summary = row["Summary"] ?? row["Headline"] ?? "";
    profile.contact.location = row["Geo Location"] ?? row["Address"] ?? "";
  }

  profile.experience = csvRows(positions).map((row) => ({
    id: newId("exp"),
    company: row["Company Name"] ?? row.Company ?? "",
    title: row.Title ?? "",
    location: row.Location ?? "",
    start: row["Started On"] ?? "",
    end: row["Finished On"] || "Present",
    bullets: (row.Description ?? "")
      .split(/\n|•/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 6),
  }));

  profile.education = csvRows(education).map((row) => ({
    id: newId("edu"),
    school: row["School Name"] ?? row.School ?? "",
    degree: row["Degree Name"] ?? row.Degree ?? "",
    field: row["Field Of Study"] ?? "",
    start: row["Start Date"] ?? "",
    end: row["End Date"] ?? "",
    gpa: "",
    location: "",
    highlights: row.Notes ? [row.Notes] : [],
  }));

  const skillItems = csvRows(skills)
    .map((row) => row.Name ?? row.Skill ?? "")
    .filter(Boolean);
  profile.skills = skillItems.length
    ? [{ id: newId("sk"), category: "Skills", items: skillItems.slice(0, 30) }]
    : [];

  profile.certifications = csvRows(certifications).map((row) => ({
    id: newId("cert"),
    name: row.Name ?? "",
    issuer: row.Authority ?? row.Issuer ?? "",
    date: row["Started On"] ?? row.Date ?? "",
  }));

  return profile;
}

function csvRows(text: string): Array<Record<string, string>> {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = splitCsv(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = splitCsv(line);
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = cells[index] ?? "";
    });
    return row;
  });
}

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === "," && !quoted) {
      out.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  out.push(current.trim());
  return out;
}

export async function extractFacts(doc: RawDocument): Promise<ProfileFact[]> {
  if (doc.structured?.profile) {
    return factsFromParsed(doc.structured.profile as Profile, doc.connector, doc.sourceRef, 0.9);
  }
  if (doc.connector === "linkedin" && doc.structured?.csv) {
    const profile = parseLinkedInCsv(doc.structured.csv as Record<string, string>);
    return factsFromParsed(profile, "linkedin", doc.sourceRef, 0.92);
  }
  const profile = llmMode() === "demo" ? mockParseResume(doc.text) : await parseResumeText(doc.text);
  const confidence = doc.connector === "resume" ? 0.86 : 0.72;
  return factsFromParsed(profile, doc.connector, doc.sourceRef, confidence);
}
