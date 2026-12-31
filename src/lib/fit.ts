import type { SectionId, TailoredBullet, TailoredResume } from "./schema";
import { renderResume, type RenderResult } from "./typst-render";
import { MIN_BODY_SIZE, type Density } from "./templates/catalog";
import type { PaperSize } from "./paper";

export type FitStep = {
  action: string;
  pageCount: number;
  density: Density;
  bodySize: number;
};

export type FitResult = {
  resume: TailoredResume;
  render: RenderResult;
  steps: FitStep[];
};

function cloneResume(resume: TailoredResume): TailoredResume {
  return structuredClone(resume);
}

function lowestBullet(resume: TailoredResume): { path: string; relevance: number } | null {
  let best: { path: string; relevance: number } | null = null;
  const consider = (path: string, bullets: TailoredBullet[]) => {
    if (bullets.length <= 1) return;
    bullets.forEach((bullet, index) => {
      if (!best || bullet.relevance < best.relevance) best = { path: `${path}.${index}`, relevance: bullet.relevance };
    });
  };
  resume.experience.forEach((item, index) => consider(`experience.${index}`, item.bullets));
  resume.projects.forEach((item, index) => consider(`projects.${index}`, item.bullets));
  resume.education.forEach((item, index) => consider(`education.${index}`, item.highlights));
  return best;
}

function dropBullet(resume: TailoredResume, path: string): TailoredResume {
  const next = cloneResume(resume);
  const [kind, indexText, bulletText] = path.split(".");
  const index = Number(indexText);
  const bullet = Number(bulletText);
  if (kind === "experience") next.experience[index].bullets.splice(bullet, 1);
  if (kind === "projects") next.projects[index].bullets.splice(bullet, 1);
  if (kind === "education") next.education[index].highlights.splice(bullet, 1);
  return next;
}

function dropLowestItem(resume: TailoredResume): TailoredResume | null {
  const next = cloneResume(resume);
  const pools: Array<{ relevance: number; drop: () => void }> = [];
  if (next.projects.length > 1) {
    const index = next.projects.reduce((best, item, i, arr) => (item.relevance < arr[best].relevance ? i : best), 0);
    pools.push({ relevance: next.projects[index].relevance, drop: () => next.projects.splice(index, 1) });
  }
  if (next.achievements.length > 1) {
    const index = next.achievements.reduce((best, item, i, arr) => (item.relevance < arr[best].relevance ? i : best), 0);
    pools.push({ relevance: next.achievements[index].relevance, drop: () => next.achievements.splice(index, 1) });
  }
  if (next.experience.length > 1) {
    const index = next.experience.reduce((best, item, i, arr) => (item.relevance < arr[best].relevance ? i : best), 0);
    pools.push({ relevance: next.experience[index].relevance, drop: () => next.experience.splice(index, 1) });
  }
  if (pools.length === 0) return null;
  pools.sort((a, b) => a.relevance - b.relevance)[0].drop();
  return next;
}

function dropOverflowSection(resume: TailoredResume): TailoredResume | null {
  const next = cloneResume(resume);
  if (next.extras.length) {
    next.extras = [];
    return next;
  }
  if (next.certifications.length) {
    next.certifications = [];
    return next;
  }
  if (next.achievements.length) {
    next.achievements.pop();
    return next;
  }
  if (next.summary.length > 180) {
    next.summary = next.summary.slice(0, 180).replace(/\s+\S*$/, "") + ".";
    return next;
  }
  return null;
}

export async function fitOnePage(options: {
  resume: TailoredResume;
  templateId: string;
  sectionOrder: SectionId[];
  hiddenSections: SectionId[];
  paper?: PaperSize;
}): Promise<FitResult> {
  let resume = cloneResume(options.resume);
  const densities: Density[] = ["comfortable", "compact", "tight"];
  const steps: FitStep[] = [];
  let densityIndex = 0;
  let render = await renderResume({ ...options, resume, density: densities[densityIndex] });
  steps.push({
    action: "render",
    pageCount: render.pageCount,
    density: render.style.density,
    bodySize: render.style.bodySize,
  });

  for (let guard = 0; guard < 24 && render.pageCount > 1; guard += 1) {
    if (densityIndex < densities.length - 1) {
      densityIndex += 1;
      render = await renderResume({ ...options, resume, density: densities[densityIndex] });
      steps.push({
        action: `tighten-${densities[densityIndex]}`,
        pageCount: render.pageCount,
        density: render.style.density,
        bodySize: render.style.bodySize,
      });
      continue;
    }
    const bullet = lowestBullet(resume);
    if (bullet) {
      resume = dropBullet(resume, bullet.path);
      render = await renderResume({ ...options, resume, density: "tight" });
      steps.push({
        action: `drop-bullet:${bullet.path}`,
        pageCount: render.pageCount,
        density: render.style.density,
        bodySize: render.style.bodySize,
      });
      continue;
    }
    const trimmed = dropLowestItem(resume) ?? dropOverflowSection(resume);
    if (!trimmed) break;
    resume = trimmed;
    render = await renderResume({ ...options, resume, density: "tight" });
    steps.push({
      action: "drop-item",
      pageCount: render.pageCount,
      density: render.style.density,
      bodySize: render.style.bodySize,
    });
  }

  if (render.style.bodySize < MIN_BODY_SIZE) {
    throw new Error("Fit loop tried to shrink type below the readable minimum.");
  }

  return { resume, render, steps };
}
