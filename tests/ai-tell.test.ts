import { describe, expect, it } from "vitest";
import { autoFixText, inspectText, lintCoverLetter, lintResume, lintText } from "../src/lib/ai-tell";
import { SAMPLE_PROFILES } from "../src/lib/samples";
import { mockAnalyzeJd, mockTailor } from "../src/lib/mock-llm";
import { SAMPLE_JDS } from "../src/lib/samples";

describe("AI-tell lint", () => {
  it("flags em dashes and en dashes in prose", () => {
    const issues = inspectText("Built the dashboard — used by ops – every morning.", "bullet", "bullet");
    expect(issues.some((issue) => issue.kind === "dash")).toBe(true);
  });

  it("rewrites dashes with commas or to", () => {
    const fixed = autoFixText("Built the dashboard — used by ops.", "bullet");
    expect(fixed).not.toMatch(/[\u2013\u2014]/);
    expect(fixed.toLowerCase()).toContain("built the dashboard");
  });

  it("strips arrows, emojis, fancy bullets, curly quotes, and unicode ellipsis", () => {
    const dirty = "• Shipped search → filters “fast” 🚀…";
    const fixed = autoFixText(dirty, "bullet");
    expect(fixed).not.toMatch(/[•→“”🚀…]/);
    expect(inspectText(fixed, "bullet", "bullet").filter((issue) => issue.kind === "symbol")).toHaveLength(0);
  });

  it("replaces banned cliches", () => {
    const fixed = autoFixText("Spearheaded a robust pipeline and leveraged Redis.", "bullet");
    expect(fixed.toLowerCase()).not.toContain("spearheaded");
    expect(fixed.toLowerCase()).not.toContain("robust");
    expect(fixed.toLowerCase()).not.toContain("leveraged");
    expect(fixed.toLowerCase()).toContain("led");
    expect(fixed.toLowerCase()).toContain("used");
  });

  it("flags not-only constructions and first person", () => {
    const issues = inspectText("I built not only the API but also the dashboard.", "bullet", "bullet");
    expect(issues.some((issue) => issue.kind === "first-person")).toBe(true);
    expect(issues.some((issue) => issue.kind === "not-only")).toBe(true);
  });

  it("collapses adjective triplet padding", () => {
    const fixed = autoFixText("Built scalable, reliable, and efficient APIs.", "bullet");
    expect(fixed.toLowerCase()).not.toContain("scalable, reliable, and efficient");
  });

  it("turns semicolon chains into sentences", () => {
    const result = lintText("Wrote the query; cut the report time; added an index.", "bullet", "bullet");
    expect(result.text).not.toContain(";");
    expect(result.remaining.filter((issue) => issue.kind === "semicolon")).toHaveLength(0);
  });

  it("removes a colon header inside a bullet", () => {
    const fixed = autoFixText("Impact: cut report time from 40 minutes to 8.", "bullet");
    expect(fixed.toLowerCase().startsWith("impact:")).toBe(false);
  });

  it("returns a clean pass for ordinary sample resume text", () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const analysis = mockAnalyzeJd(SAMPLE_JDS.fresher.text);
    const tailored = mockTailor(profile, analysis);
    const { report } = lintResume(tailored);
    expect(report.ok).toBe(true);
  });

  it("lints a cover letter", () => {
    const { text, report } = lintCoverLetter("I am passionate — and results-driven.");
    expect(text).not.toMatch(/[\u2014]/);
    expect(text.toLowerCase()).not.toContain("passionate");
    expect(report.issues.length).toBeGreaterThan(0);
  });
});
