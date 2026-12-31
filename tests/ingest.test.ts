import { describe, expect, it } from "vitest";
import { parseLinkedInCsv, extractFacts } from "../src/lib/ingest/extract";
import { factsFromProfile, mergeFacts, profileFromFacts } from "../src/lib/ingest/merge";
import { gapQuestions } from "../src/lib/ingest/interview";
import { SAMPLE_PROFILES } from "../src/lib/samples";
import { emptyProfile } from "../src/lib/schema";
import { llmMode, activeProvider } from "../src/lib/llm";
import { TEMPLATES } from "../src/lib/templates/catalog";

describe("ingestion merge and provenance", () => {
  it("dedupes the same project from two sources and keeps both provenance records", () => {
    const left = factsFromProfile(SAMPLE_PROFILES.fresher.profile, "resume", "resume.pdf");
    const right = factsFromProfile(SAMPLE_PROFILES.fresher.profile, "github", "github.com/ananyasharma");
    const merged = mergeFacts(left, right);
    const projects = merged.facts.filter((fact) => fact.kind === "project");
    expect(projects.length).toBe(SAMPLE_PROFILES.fresher.profile.projects.length);
    expect(projects[0]?.provenance.length).toBeGreaterThan(1);
  });

  it("flags a conflict when the same role has different titles", () => {
    const base = factsFromProfile(SAMPLE_PROFILES.fresher.profile, "resume", "resume.pdf");
    const changed = base.map((fact) =>
      fact.kind === "experience"
        ? { ...fact, id: `${fact.id}_b`, payload: { ...fact.payload, title: "Different title" } }
        : { ...fact, id: `${fact.id}_b` },
    );
    const merged = mergeFacts(base, changed);
    expect(merged.conflicts.length).toBeGreaterThan(0);
  });

  it("builds a profile from verified facts only", () => {
    const facts = factsFromProfile(SAMPLE_PROFILES.fresher.profile, "form", "profile-form").map((fact, index) =>
      index === 0 ? { ...fact, status: "rejected" as const } : fact,
    );
    const profile = profileFromFacts(facts);
    expect(profile.contact.fullName).toBe("");
    expect(profile.experience.length).toBeGreaterThan(0);
  });
});

describe("LinkedIn export parsing", () => {
  it("reads positions, education, and skills from CSV files", () => {
    const profile = parseLinkedInCsv({
      "Profile.csv": "First Name,Last Name,Headline,Summary,Geo Location\nAnanya,Sharma,Student,Campus builder,Mumbai",
      "Positions.csv": "Company Name,Title,Location,Started On,Finished On,Description\nNimbusPay,Intern,Mumbai,May 2026,Jul 2026,Built dashboard filters",
      "Education.csv": "School Name,Degree Name,Field Of Study,Start Date,End Date,Notes\nVJTI,B.Tech,Computer Engineering,2023,2027,Coursework",
      "Skills.csv": "Name\nTypeScript\nReact",
    });
    expect(profile.contact.fullName).toBe("Ananya Sharma");
    expect(profile.experience[0]?.company).toBe("NimbusPay");
    expect(profile.education[0]?.school).toBe("VJTI");
    expect(profile.skills[0]?.items).toContain("TypeScript");
  });
});

describe("extraction provenance", () => {
  it("attaches source and confidence to extracted facts", async () => {
    const facts = await extractFacts({
      connector: "resume",
      sourceRef: "ananya.pdf",
      text: "Ananya Sharma campuskart",
    });
    expect(facts.length).toBeGreaterThan(0);
    expect(facts[0]?.provenance[0]?.sourceRef).toBe("ananya.pdf");
    expect(facts[0]?.status).toBe("suggested");
  });
});

describe("gap interview", () => {
  it("asks only about missing fields", () => {
    const questions = gapQuestions(emptyProfile(), []);
    expect(questions.length).toBeGreaterThan(0);
    expect(gapQuestions(SAMPLE_PROFILES.fresher.profile, []).length).toBe(0);
  });
});

describe("provider and catalog", () => {
  it("stays in demo mode without API keys", () => {
    expect(llmMode()).toBe("demo");
    expect(activeProvider()).toBe("demo");
  });

  it("ships at least 50 templates including polished layouts", () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(50);
    expect(TEMPLATES.filter((item) => item.polished).length).toBeGreaterThanOrEqual(15);
  });
});
