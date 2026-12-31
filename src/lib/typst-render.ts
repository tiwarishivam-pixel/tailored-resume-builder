import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { NodeCompiler } from "@myriaddreamin/typst-ts-node-compiler";
import { PDFDocument } from "pdf-lib";
import type { SectionId, TailoredResume } from "./schema";
import { buildRenderModel } from "./render-model";
import { getTemplate, type Density, type TemplateStyle } from "./templates/catalog";
import { typstPaper, type PaperSize } from "./paper";

const FONT_DIR = resolve(process.cwd(), "fonts");
const TEMPLATE_PATH = resolve(process.cwd(), "templates/resume.typ");

export type RenderResult = {
  pdf: Buffer;
  svg: string;
  pageCount: number;
  style: TemplateStyle;
};

function withDensity(style: TemplateStyle, density: Density): TemplateStyle {
  const bodySize = density === "tight" ? 9.6 : density === "compact" ? 10 : Math.max(style.bodySize, 10.5);
  return {
    ...style,
    density,
    bodySize: Math.max(9.5, bodySize),
    nameSize: density === "tight" ? 15.5 : style.nameSize,
    marginMm: density === "tight" ? 13 : density === "compact" ? 14.5 : style.marginMm,
  };
}

export async function renderResume(options: {
  resume: TailoredResume;
  templateId: string;
  sectionOrder: SectionId[];
  hiddenSections: SectionId[];
  density?: Density;
  paper?: PaperSize;
}): Promise<RenderResult> {
  const template = getTemplate(options.templateId);
  const style = {
    ...(options.density ? withDensity(template.style, options.density) : template.style),
    paper: typstPaper(options.paper ?? "a4"),
  };
  const model = buildRenderModel(options.resume, options.sectionOrder, options.hiddenSections);
  const dir = await mkdtemp(join(tmpdir(), "onesheet-"));
  try {
    const source = await readFile(TEMPLATE_PATH, "utf8");
    await writeFile(join(dir, "resume.json"), JSON.stringify(model));
    await writeFile(join(dir, "style.json"), JSON.stringify(style));
    await writeFile(join(dir, "main.typ"), source);
    const local = NodeCompiler.create({
      workspace: dir,
      fontArgs: [{ fontPaths: [FONT_DIR] }],
    });
    const pdf = local.pdf({ mainFilePath: join(dir, "main.typ") });
    const svg = local.svg({ mainFilePath: join(dir, "main.typ") });
    const doc = await PDFDocument.load(pdf);
    return { pdf, svg, pageCount: doc.getPageCount(), style };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
