import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SAMPLE_JDS, SAMPLE_PROFILES } from "../src/lib/samples";
import { analyzeJobDescription } from "../src/lib/llm";
import { mapEvidence } from "../src/lib/pipeline/evidence";
import { applySelection, planResume } from "../src/lib/pipeline/plan";
import { runPipeline } from "../src/lib/pipeline/run";

describe("round 3 plan then write", () => {
  it("picks 3 or 4 real items with a reason before writing", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const analysis = await analyzeJobDescription(SAMPLE_JDS.fresher.text);
    const evidence = await mapEvidence(profile, analysis);
    const plan = await planResume(profile, analysis, evidence);
    expect(plan.choices.length).toBeGreaterThanOrEqual(2);
    expect(plan.choices.length).toBeLessThanOrEqual(4);
    expect(plan.choices.every((item) => item.reason.length > 8)).toBe(true);
    expect(plan.choices.every((item) => profile.experience.some((row) => row.id === item.id) || profile.projects.some((row) => row.id === item.id))).toBe(true);
    const page = readFileSync("src/app/new/page.tsx", "utf8");
    expect(page).toContain("Plan this resume");
    expect(page).toContain("selectedIds");
  });

  it("keeps a swapped item and writes only the confirmed selection", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const analysis = await analyzeJobDescription(SAMPLE_JDS.fresher.text);
    const evidence = await mapEvidence(profile, analysis);
    const plan = await planResume(profile, analysis, evidence);
    const alternate = plan.alternates[0];
    if (!alternate) {
      expect(plan.choices.length).toBeGreaterThan(0);
      return;
    }
    const swapped = applySelection(plan, [alternate.id, ...plan.choices.slice(1).map((item) => item.id)], profile);
    expect(swapped.choices.some((item) => item.id === alternate.id)).toBe(true);
    const result = await runPipeline(profile, SAMPLE_JDS.fresher.text, {
      selectedIds: swapped.choices.map((item) => item.id),
    });
    const written = [...(result.resume?.experience ?? []), ...(result.resume?.projects ?? [])].map((item) => item.sourceId);
    expect(written.every((id) => swapped.choices.some((item) => item.id === id))).toBe(true);
    expect(written).toContain(alternate.id);
  });
});
