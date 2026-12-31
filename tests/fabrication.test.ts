import { describe, expect, it } from "vitest";
import { checkFabrication } from "../src/lib/fabrication";
import { FIXTURES } from "../src/lib/fixtures";
import { mockAnalyzeJd, mockTailor } from "../src/lib/mock-llm";

describe("no-fabrication check", () => {
  it("flags a skill and a number that are not in the profile", () => {
    const profile = FIXTURES[0].profile;
    const analysis = mockAnalyzeJd(FIXTURES[0].jd);
    const tailored = mockTailor(profile, analysis);
    tailored.skills[0].items.push("Kubernetes");
    tailored.experience[0].bullets[0].text = "Built a React dashboard used by 99 analysts.";
    const report = checkFabrication(profile, tailored);
    expect(report.ok).toBe(false);
    expect(report.issues.some((issue) => issue.claim.includes("Kubernetes"))).toBe(true);
    expect(report.issues.some((issue) => issue.reason.includes("99"))).toBe(true);
  });
});
