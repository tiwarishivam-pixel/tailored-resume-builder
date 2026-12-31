import type { Profile } from "../schema";
import type { InterviewQuestion, ProfileFact } from "./types";
import { newId } from "../schema";

export function gapQuestions(profile: Profile, facts: ProfileFact[]): InterviewQuestion[] {
  const questions: InterviewQuestion[] = [];
  if (!profile.summary && !facts.some((fact) => fact.kind === "summary" && fact.status !== "rejected")) {
    questions.push({ id: "q_summary", prompt: "Write a two-line summary of the work you want to be hired for.", field: "summary" });
  }
  if (profile.experience.length === 0 && !facts.some((fact) => fact.kind === "experience")) {
    questions.push({
      id: "q_experience",
      prompt: "Name one internship, job, or freelance role, with dates and one result.",
      field: "experience",
    });
  }
  if (profile.projects.length === 0 && !facts.some((fact) => fact.kind === "project")) {
    questions.push({
      id: "q_project",
      prompt: "Name one project, the tools you used, and what it did.",
      field: "project",
    });
  }
  if (profile.skills.length === 0 && !facts.some((fact) => fact.kind === "skill")) {
    questions.push({ id: "q_skills", prompt: "List the skills you can defend in an interview.", field: "skill" });
  }
  if (!profile.contact.email) {
    questions.push({ id: "q_email", prompt: "What email should appear on the resume?", field: "contact.email" });
  }
  return questions.slice(0, 5);
}

export function factFromAnswer(question: InterviewQuestion, answer: string): ProfileFact {
  const text = answer.trim();
  if (question.field === "summary") {
    return {
      id: newId("fact"),
      kind: "summary",
      label: "Summary",
      payload: { text },
      provenance: [{ source: "interview", sourceRef: question.id, confidence: 1 }],
      confidence: 1,
      status: "suggested",
    };
  }
  if (question.field === "experience") {
    return {
      id: newId("fact"),
      kind: "experience",
      label: text.slice(0, 80),
      payload: {
        id: newId("exp"),
        company: "",
        title: text.slice(0, 80),
        location: "",
        start: "",
        end: "",
        bullets: [text],
      },
      provenance: [{ source: "interview", sourceRef: question.id, confidence: 1 }],
      confidence: 1,
      status: "suggested",
    };
  }
  if (question.field === "project") {
    return {
      id: newId("fact"),
      kind: "project",
      label: text.slice(0, 80),
      payload: {
        id: newId("proj"),
        name: text.slice(0, 80),
        role: "",
        start: "",
        end: "",
        url: "",
        tech: [],
        bullets: [text],
      },
      provenance: [{ source: "interview", sourceRef: question.id, confidence: 1 }],
      confidence: 1,
      status: "suggested",
    };
  }
  if (question.field === "skill") {
    return {
      id: newId("fact"),
      kind: "skill",
      label: "Skills",
      payload: {
        id: newId("sk"),
        category: "Skills",
        items: text.split(/,|\n/).map((item) => item.trim()).filter(Boolean),
      },
      provenance: [{ source: "interview", sourceRef: question.id, confidence: 1 }],
      confidence: 1,
      status: "suggested",
    };
  }
  return {
    id: newId("fact"),
    kind: "contact",
    label: "email",
    payload: { field: "email", value: text },
    provenance: [{ source: "interview", sourceRef: question.id, confidence: 1 }],
    confidence: 1,
    status: "suggested",
  };
}
