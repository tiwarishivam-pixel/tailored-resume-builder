import { describe, expect, it } from "vitest";
import { fitOnePage } from "../src/lib/fit";
import { FIXTURES } from "../src/lib/fixtures";
import { conservativeResume } from "../src/lib/pipeline/conservative";
import { mockAnalyzeJd } from "../src/lib/mock-llm";

describe("one-page fit loop", () => {
  it("fits a dense senior profile onto one page without shrinking below 9.5pt", async () => {
    const fixture = FIXTURES.find((item) => item.id === "senior-engineer")!;
    const analysis = mockAnalyzeJd(fixture.jd);
    const resume = conservativeResume(fixture.profile, analysis);
    const fit = await fitOnePage({
      resume,
      templateId: "experienced-clean",
      sectionOrder: ["summary", "experience", "projects", "education", "skills", "certifications"],
      hiddenSections: [],
    });
    expect(fit.render.pageCount).toBe(1);
    expect(fit.render.style.bodySize).toBeGreaterThanOrEqual(9.5);
  });
});
