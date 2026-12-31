import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isBarePath, isPublicPath } from "../src/lib/public-paths";
import { loadLandingPreviews } from "../src/lib/landing-preview";

describe("round 2 landing", () => {
  it("keeps the marketing page public without opening the signed-in app", () => {
    expect(isPublicPath("/")).toBe(true);
    expect(isPublicPath("/try")).toBe(true);
    expect(isPublicPath("/home")).toBe(false);
    expect(isPublicPath("/jobs")).toBe(false);
    expect(isPublicPath("/signin")).toBe(true);
    expect(isBarePath("/")).toBe(true);
    expect(isBarePath("/home")).toBe(false);
  });

  it("ships landing copy and moves the dashboard to /home", () => {
    const landing = readFileSync("src/app/page.tsx", "utf8");
    const home = readFileSync("src/app/home/page.tsx", "utf8");
    expect(landing).toContain("How it works");
    expect(landing).toContain("Trust and privacy");
    expect(landing).toContain("FAQ");
    expect(landing).toContain("Create a free account");
    expect(landing).toContain("Try it free");
    expect(landing).toContain("loadLandingPreviews");
    expect(home).toContain("Find a role, then tailor one page.");
    expect(landing).not.toMatch(/[—–]/);
  });

  it("renders real before and after resume previews", async () => {
    const previews = await loadLandingPreviews();
    expect(previews.beforeSvg).toContain("<svg");
    expect(previews.afterSvg).toContain("<svg");
    expect(previews.afterTitle.length).toBeGreaterThan(3);
    expect(previews.afterTitle.length).toBeLessThan(80);
  });
});
