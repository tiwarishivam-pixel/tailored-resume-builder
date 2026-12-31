import { lintCoverLetter } from "./ai-tell";
import { llmMode } from "./llm";
import { completeJson } from "./llm/provider";
import type { JdAnalysis, Profile } from "./schema";
import { z } from "zod";

export type LetterKind = "cover" | "recruiter" | "hiring_manager";

function facts(profile: Profile): string {
  const project = profile.projects[0];
  const role = profile.experience[0];
  return [
    profile.contact.fullName,
    role ? `${role.title} at ${role.company}` : "",
    project ? `${project.name}: ${project.bullets[0] ?? ""}` : "",
    profile.skills[0]?.items.slice(0, 4).join(", ") ?? "",
  ]
    .filter(Boolean)
    .join(". ");
}

function demoLetter(kind: LetterKind, profile: Profile, analysis: JdAnalysis): string {
  const name = profile.contact.fullName || "Candidate";
  const role = analysis.title || "this role";
  const company = analysis.company || "your team";
  const detail = facts(profile);
  if (kind === "recruiter") {
    return `Hi,\n\nI am interested in the ${role} opening at ${company}. My background includes ${detail}. I can share a one-page resume tailored to this role.\n\nThank you,\n${name}`;
  }
  if (kind === "hiring_manager") {
    return `Hi,\n\nI am writing about the ${role} role at ${company}. The work on my profile includes ${detail}. I would like to talk through how that experience maps to the job description.\n\nThank you,\n${name}`;
  }
  return `Dear Hiring Team,\n\nI am applying for ${role} at ${company}. My profile includes ${detail}. Every point in the attached resume comes from that record.\n\nThank you,\n${name}`;
}

export async function writeLetter(kind: LetterKind, profile: Profile, analysis: JdAnalysis): Promise<string> {
  let raw = demoLetter(kind, profile, analysis);
  if (llmMode() === "live") {
    const result = await completeJson({
      schema: z.object({ letter: z.string().max(2000) }),
      system: `Write a short ${kind.replace("_", " ")} note of 90-150 words.
Use only facts from the profile and job description. Do not invent skills, employers, or numbers.
Write in plain sentences. Do not use em dashes, emoji, or stock phrases such as passionate or leverage.
Return JSON: {"letter":"..."}.`,
      user: JSON.stringify({ kind, profile, analysis }),
      stage: "write",
    });
    raw = result.letter;
  }
  return lintCoverLetter(raw).text;
}
