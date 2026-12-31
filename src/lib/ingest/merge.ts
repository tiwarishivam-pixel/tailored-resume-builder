import { normalize } from "../text";
import { newId, type Profile } from "../schema";
import type { ProfileConflict, ProfileFact } from "./types";

function keyFor(fact: ProfileFact): string {
  if (fact.kind === "project") {
    const url = String(fact.payload.url ?? "");
    if (url) return `project:${normalize(url)}`;
    return `project:${normalize(String(fact.payload.name ?? fact.label))}`;
  }
  if (fact.kind === "experience") {
    return `experience:${normalize(String(fact.payload.company ?? ""))}:${normalize(String(fact.payload.start ?? ""))}`;
  }
  if (fact.kind === "education") {
    return `education:${normalize(String(fact.payload.school ?? ""))}:${normalize(String(fact.payload.start ?? ""))}`;
  }
  if (fact.kind === "skill") return `skill:${normalize(String(fact.payload.category ?? fact.label))}`;
  if (fact.kind === "certification") return `cert:${normalize(String(fact.payload.name ?? fact.label))}`;
  if (fact.kind === "achievement") return `ach:${normalize(String(fact.payload.title ?? fact.label))}`;
  if (fact.kind === "contact") return `contact:${normalize(String(fact.payload.field ?? fact.label))}`;
  if (fact.kind === "summary") return "summary";
  return `${fact.kind}:${normalize(fact.label)}`;
}

function mergePayload(left: Record<string, unknown>, right: Record<string, unknown>): Record<string, unknown> {
  const out = { ...left };
  for (const [key, value] of Object.entries(right)) {
    if (value == null || value === "") continue;
    const current = out[key];
    if (Array.isArray(current) && Array.isArray(value)) {
      out[key] = [...new Set([...current.map(String), ...value.map(String)])];
      continue;
    }
    if (current == null || current === "") out[key] = value;
  }
  return out;
}

function conflictDetail(left: ProfileFact, right: ProfileFact): string | null {
  const fields = ["title", "company", "school", "degree", "start", "end", "name", "value"];
  for (const field of fields) {
    const a = String(left.payload[field] ?? "").trim();
    const b = String(right.payload[field] ?? "").trim();
    if (a && b && normalize(a) !== normalize(b)) {
      return `${field} differs: "${a}" vs "${b}"`;
    }
  }
  return null;
}

export function mergeFacts(existing: ProfileFact[], incoming: ProfileFact[]): {
  facts: ProfileFact[];
  conflicts: ProfileConflict[];
} {
  const byKey = new Map<string, ProfileFact>();
  for (const fact of existing) byKey.set(keyFor(fact), fact);
  const conflicts: ProfileConflict[] = [];

  for (const fact of incoming) {
    const key = keyFor(fact);
    const current = byKey.get(key);
    if (!current) {
      byKey.set(key, fact);
      continue;
    }
    const detail = conflictDetail(current, fact);
    if (detail) {
      conflicts.push({
        id: newId("conf"),
        field: key,
        leftFactId: current.id,
        rightFactId: fact.id,
        detail,
        status: "open",
      });
    }
    byKey.set(key, {
      ...current,
      payload: mergePayload(current.payload, fact.payload),
      provenance: [...current.provenance, ...fact.provenance],
      confidence: Math.max(current.confidence, fact.confidence),
      status: current.status === "verified" || fact.status === "verified" ? "verified" : current.status,
    });
  }

  return { facts: [...byKey.values()], conflicts };
}

export function factsFromProfile(profile: Profile, source: ProfileFact["provenance"][number]["source"], sourceRef: string): ProfileFact[] {
  const facts: ProfileFact[] = [];
  const provenance = [{ source, sourceRef, confidence: 1 }];
  for (const [field, value] of Object.entries(profile.contact)) {
    if (!value) continue;
    facts.push({
      id: newId("fact"),
      kind: "contact",
      label: field,
      payload: { field, value },
      provenance,
      confidence: 1,
      status: "verified",
    });
  }
  if (profile.summary) {
    facts.push({
      id: newId("fact"),
      kind: "summary",
      label: "Summary",
      payload: { text: profile.summary },
      provenance,
      confidence: 1,
      status: "verified",
    });
  }
  for (const item of profile.education) {
    facts.push({
      id: newId("fact"),
      kind: "education",
      label: `${item.degree} ${item.school}`.trim(),
      payload: { ...item },
      provenance,
      confidence: 1,
      status: "verified",
    });
  }
  for (const item of profile.experience) {
    facts.push({
      id: newId("fact"),
      kind: "experience",
      label: `${item.title} at ${item.company}`.trim(),
      payload: { ...item },
      provenance,
      confidence: 1,
      status: "verified",
    });
  }
  for (const item of profile.projects) {
    facts.push({
      id: newId("fact"),
      kind: "project",
      label: item.name,
      payload: { ...item },
      provenance,
      confidence: 1,
      status: "verified",
    });
  }
  for (const item of profile.skills) {
    facts.push({
      id: newId("fact"),
      kind: "skill",
      label: item.category,
      payload: { ...item },
      provenance,
      confidence: 1,
      status: "verified",
    });
  }
  for (const item of profile.achievements) {
    facts.push({
      id: newId("fact"),
      kind: "achievement",
      label: item.title,
      payload: { ...item },
      provenance,
      confidence: 1,
      status: "verified",
    });
  }
  for (const item of profile.certifications) {
    facts.push({
      id: newId("fact"),
      kind: "certification",
      label: item.name,
      payload: { ...item },
      provenance,
      confidence: 1,
      status: "verified",
    });
  }
  for (const item of profile.extras) {
    facts.push({
      id: newId("fact"),
      kind: "extra",
      label: item.label,
      payload: { ...item },
      provenance,
      confidence: 1,
      status: "verified",
    });
  }
  return facts;
}

export function profileFromFacts(facts: ProfileFact[]): Profile {
  const verified = facts.filter((fact) => fact.status === "verified");
  const contact = {
    fullName: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    portfolio: "",
    website: "",
  };
  for (const fact of verified.filter((item) => item.kind === "contact")) {
    const field = String(fact.payload.field ?? fact.label) as keyof typeof contact;
    if (field in contact) contact[field] = String(fact.payload.value ?? "");
  }
  const summary = verified.find((fact) => fact.kind === "summary");
  return {
    contact,
    summary: String(summary?.payload.text ?? ""),
    education: verified
      .filter((fact) => fact.kind === "education")
      .map((fact) => ({
        id: String(fact.payload.id ?? fact.id),
        school: String(fact.payload.school ?? ""),
        degree: String(fact.payload.degree ?? ""),
        field: String(fact.payload.field ?? ""),
        start: String(fact.payload.start ?? ""),
        end: String(fact.payload.end ?? ""),
        gpa: String(fact.payload.gpa ?? ""),
        location: String(fact.payload.location ?? ""),
        highlights: Array.isArray(fact.payload.highlights) ? fact.payload.highlights.map(String) : [],
      })),
    experience: verified
      .filter((fact) => fact.kind === "experience")
      .map((fact) => ({
        id: String(fact.payload.id ?? fact.id),
        company: String(fact.payload.company ?? ""),
        title: String(fact.payload.title ?? ""),
        location: String(fact.payload.location ?? ""),
        start: String(fact.payload.start ?? ""),
        end: String(fact.payload.end ?? ""),
        bullets: Array.isArray(fact.payload.bullets) ? fact.payload.bullets.map(String) : [],
      })),
    projects: verified
      .filter((fact) => fact.kind === "project")
      .map((fact) => ({
        id: String(fact.payload.id ?? fact.id),
        name: String(fact.payload.name ?? fact.label),
        role: String(fact.payload.role ?? ""),
        start: String(fact.payload.start ?? ""),
        end: String(fact.payload.end ?? ""),
        url: String(fact.payload.url ?? ""),
        tech: Array.isArray(fact.payload.tech) ? fact.payload.tech.map(String) : [],
        bullets: Array.isArray(fact.payload.bullets) ? fact.payload.bullets.map(String) : [],
      })),
    skills: verified
      .filter((fact) => fact.kind === "skill")
      .map((fact) => ({
        id: String(fact.payload.id ?? fact.id),
        category: String(fact.payload.category ?? fact.label),
        items: Array.isArray(fact.payload.items) ? fact.payload.items.map(String) : [],
      })),
    achievements: verified
      .filter((fact) => fact.kind === "achievement")
      .map((fact) => ({
        id: String(fact.payload.id ?? fact.id),
        title: String(fact.payload.title ?? fact.label),
        date: String(fact.payload.date ?? ""),
        description: String(fact.payload.description ?? ""),
      })),
    certifications: verified
      .filter((fact) => fact.kind === "certification")
      .map((fact) => ({
        id: String(fact.payload.id ?? fact.id),
        name: String(fact.payload.name ?? fact.label),
        issuer: String(fact.payload.issuer ?? ""),
        date: String(fact.payload.date ?? ""),
      })),
    extras: verified
      .filter((fact) => fact.kind === "extra")
      .map((fact) => ({
        id: String(fact.payload.id ?? fact.id),
        label: String(fact.payload.label ?? fact.label),
        items: Array.isArray(fact.payload.items) ? fact.payload.items.map(String) : [],
      })),
  };
}
