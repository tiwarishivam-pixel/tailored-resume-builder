import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { profileStrength } from "../src/lib/profile-strength";
import { SAMPLE_PROFILES } from "../src/lib/samples";
import { emptyProfile } from "../src/lib/schema";
import { nextThemePreference, parseThemePreference, resolveTheme } from "../src/lib/theme";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

describe("theme preference", () => {
  it("defaults to the system setting and resolves light or dark from it", () => {
    expect(parseThemePreference(null)).toBe("system");
    expect(parseThemePreference("nope")).toBe("system");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("cycles system, light, and dark", () => {
    expect(nextThemePreference("system")).toBe("light");
    expect(nextThemePreference("light")).toBe("dark");
    expect(nextThemePreference("dark")).toBe("system");
  });
});

describe("profile strength", () => {
  it("scores an empty profile at zero and a sample profile higher", () => {
    expect(profileStrength(emptyProfile()).score).toBe(0);
    expect(profileStrength(SAMPLE_PROFILES.fresher.profile).score).toBeGreaterThan(70);
    expect(profileStrength(emptyProfile()).label).toBe("Not started");
  });
});

describe("ui copy", () => {
  it("keeps page and component copy free of the other network name and decorative symbols", () => {
    const files = [...walk("src/app"), ...walk("src/components")].filter((file) => file.endsWith(".tsx") || file.endsWith(".css"));
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      if (!file.endsWith("signin/page.tsx") && !file.endsWith("settings/page.tsx")) {
        expect(text, file).not.toMatch(/LinkedIn/);
      }
      expect(text, file).not.toMatch(/[✨✓✔★☆•]/);
    }
  });
});
