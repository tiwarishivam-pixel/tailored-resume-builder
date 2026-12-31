import { mockAnalyzeJd } from "./mock-llm";
import { conservativeResume } from "./pipeline/conservative";
import { SAMPLE_JDS, SAMPLE_PROFILES } from "./samples";
import type { JdAnalysis, TailoredResume } from "./schema";
import { renderResume } from "./typst-render";

export type LandingPreview = {
  beforeSvg: string;
  afterSvg: string;
  beforeTitle: string;
  afterTitle: string;
};

let cached: Promise<LandingPreview> | null = null;

function genericAnalysis(): JdAnalysis {
  return {
    title: "General application",
    company: "",
    seniority: "unknown",
    roleType: "other",
    domain: "general",
    mustHave: [],
    niceToHave: [],
    keywords: [],
    atsKeywords: [],
    responsibilities: [],
  };
}

function withTargetSummary(resume: TailoredResume, title: string): TailoredResume {
  const proof = resume.experience[0]?.bullets[0]?.text || resume.projects[0]?.bullets[0]?.text || resume.summary;
  return {
    ...resume,
    summary: `${title}. ${proof}`.slice(0, 400),
  };
}

async function renderSvg(resume: TailoredResume, templateId: string): Promise<string> {
  const rendered = await renderResume({
    resume,
    templateId,
    sectionOrder: ["summary", "education", "experience", "projects", "skills", "achievements", "certifications"],
    hiddenSections: [],
  });
  return rendered.svg.replace(/<\?xml[^>]*>/, "").trim();
}

export async function loadLandingPreviews(): Promise<LandingPreview> {
  if (!cached) {
    cached = (async () => {
      const profile = SAMPLE_PROFILES.fresher.profile;
      const jd = SAMPLE_JDS.fresher.text;
      const analysis = mockAnalyzeJd(jd);
      const before = conservativeResume(profile, genericAnalysis());
      const after = withTargetSummary(conservativeResume(profile, analysis), analysis.title || "Software Engineer, New Grad");
      const [beforeSvg, afterSvg] = await Promise.all([
        renderSvg(before, "classic-navy"),
        renderSvg(after, "fresher-campus"),
      ]);
      return {
        beforeSvg,
        afterSvg,
        beforeTitle: "Original resume",
        afterTitle: analysis.title || "Tailored resume",
      };
    })().catch((error) => {
      cached = null;
      throw error;
    });
  }
  return cached;
}
