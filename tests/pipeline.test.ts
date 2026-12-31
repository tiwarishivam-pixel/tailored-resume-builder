import { describe, expect, it } from "vitest";
import { checkFabrication } from "../src/lib/fabrication";
import { FIXTURES } from "../src/lib/fixtures";
import { validateJobDescription } from "../src/lib/pipeline/jd-guard";
import { runPipeline } from "../src/lib/pipeline/run";
import { profileSchema, tailoredResumeSchema } from "../src/lib/schema";

describe("job description gate", () => {
  it("rejects a short note that is not a job description", () => {
    const result = validateJobDescription("Need a developer ASAP");
    expect(result.ok).toBe(false);
  });
});

describe("schema", () => {
  it("accepts every fixture profile", () => {
    for (const fixture of FIXTURES) {
      expect(profileSchema.safeParse(fixture.profile).success).toBe(true);
    }
  });
});

describe("generation pipeline", () => {
  it.each(FIXTURES.map((fixture) => [fixture.id, fixture] as const))(
    "%s passes every gate with zero fabrication",
    async (_id, fixture) => {
      const result = await runPipeline(fixture.profile, fixture.jd);
      expect(result.rejected).toBeUndefined();
      expect(result.resume).not.toBeNull();
      expect(tailoredResumeSchema.safeParse(result.resume).success).toBe(true);
      expect(result.pageCount).toBe(1);
      expect(result.gates.every((gate) => gate.ok)).toBe(true);
      const fabrication = checkFabrication(fixture.profile, result.resume!);
      expect(fabrication.ok).toBe(true);
      expect(fabrication.issues).toHaveLength(0);
    },
    60000,
  );
});
