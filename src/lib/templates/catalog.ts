export type DomainTag =
  | "engineering"
  | "data"
  | "product"
  | "design"
  | "marketing"
  | "sales"
  | "operations"
  | "research"
  | "general";

export type ExperienceTag = "fresher" | "experienced" | "any";

export type HeaderStyle = "left" | "centered" | "rule" | "stacked";
export type Density = "comfortable" | "compact" | "tight";
export type LayoutId =
  | "fresher"
  | "experienced"
  | "technical"
  | "business"
  | "design"
  | "academic"
  | "compact"
  | "classic";

export type FontPair = {
  id: string;
  heading: string;
  body: string;
};

export type TemplateStyle = {
  layout: LayoutId;
  fontHeading: string;
  fontBody: string;
  accent: string;
  headerStyle: HeaderStyle;
  density: Density;
  nameSize: number;
  bodySize: number;
  marginMm: number;
};

export type TemplateDef = {
  id: string;
  name: string;
  blurb: string;
  domain: DomainTag[];
  experience: ExperienceTag;
  polished: boolean;
  style: TemplateStyle;
};

export const FONT_PAIRS: FontPair[] = [
  { id: "liberation", heading: "Liberation Serif", body: "Liberation Sans" },
  { id: "tinos", heading: "Tinos", body: "Arimo" },
  { id: "inter", heading: "Inter", body: "Inter" },
  { id: "source-like", heading: "Liberation Serif", body: "Arimo" },
];

export const ACCENTS = [
  { id: "navy", value: "#1e3a5f" },
  { id: "ink", value: "#1f2933" },
  { id: "teal", value: "#0f4c5c" },
  { id: "burgundy", value: "#6b2d3c" },
  { id: "forest", value: "#1f4d3a" },
];

const BASES: Array<{
  layout: LayoutId;
  name: string;
  blurb: string;
  domain: DomainTag[];
  experience: ExperienceTag;
  headerStyle: HeaderStyle;
  density: Density;
  font: FontPair;
  accent: string;
}> = [
  {
    layout: "fresher",
    name: "Campus",
    blurb: "Education and projects first, for internships and new-grad roles.",
    domain: ["engineering", "general"],
    experience: "fresher",
    headerStyle: "left",
    density: "comfortable",
    font: FONT_PAIRS[0],
    accent: ACCENTS[0].value,
  },
  {
    layout: "experienced",
    name: "Experienced",
    blurb: "Work history first, with quiet dates and a short summary.",
    domain: ["engineering", "product", "general"],
    experience: "experienced",
    headerStyle: "rule",
    density: "comfortable",
    font: FONT_PAIRS[0],
    accent: ACCENTS[1].value,
  },
  {
    layout: "technical",
    name: "Technical",
    blurb: "Skills and projects sit near the top for engineering screens.",
    domain: ["engineering", "data"],
    experience: "any",
    headerStyle: "stacked",
    density: "compact",
    font: FONT_PAIRS[2],
    accent: ACCENTS[2].value,
  },
  {
    layout: "business",
    name: "Business",
    blurb: "Summary and achievements lead for marketing, sales, and ops.",
    domain: ["marketing", "sales", "operations"],
    experience: "any",
    headerStyle: "centered",
    density: "comfortable",
    font: FONT_PAIRS[1],
    accent: ACCENTS[3].value,
  },
  {
    layout: "design",
    name: "Design",
    blurb: "ATS-safe layout with a restrained accent and clear hierarchy.",
    domain: ["design", "product"],
    experience: "any",
    headerStyle: "left",
    density: "comfortable",
    font: FONT_PAIRS[2],
    accent: ACCENTS[1].value,
  },
  {
    layout: "academic",
    name: "Academic",
    blurb: "Education and research detail stay prominent.",
    domain: ["research", "general"],
    experience: "any",
    headerStyle: "centered",
    density: "comfortable",
    font: FONT_PAIRS[3],
    accent: ACCENTS[4].value,
  },
  {
    layout: "compact",
    name: "Compact",
    blurb: "Tighter leading for dense profiles that still need one page.",
    domain: ["general", "engineering"],
    experience: "any",
    headerStyle: "rule",
    density: "compact",
    font: FONT_PAIRS[0],
    accent: ACCENTS[1].value,
  },
  {
    layout: "classic",
    name: "Classic",
    blurb: "A plain recruiter layout with serif headings and even spacing.",
    domain: ["general"],
    experience: "any",
    headerStyle: "left",
    density: "comfortable",
    font: FONT_PAIRS[0],
    accent: ACCENTS[0].value,
  },
];

const POLISHED: TemplateDef[] = [
  polished("fresher-campus", "Campus fresher", "fresher", FONT_PAIRS[0], ACCENTS[0].value, "left", "comfortable"),
  polished("fresher-projects", "Project-first fresher", "fresher", FONT_PAIRS[2], ACCENTS[2].value, "stacked", "comfortable"),
  polished("experienced-clean", "Experienced clean", "experienced", FONT_PAIRS[0], ACCENTS[1].value, "rule", "comfortable"),
  polished("experienced-serif", "Experienced serif", "experienced", FONT_PAIRS[3], ACCENTS[0].value, "left", "comfortable"),
  polished("technical-github", "Technical GitHub", "technical", FONT_PAIRS[2], ACCENTS[2].value, "stacked", "compact"),
  polished("technical-compact", "Technical compact", "technical", FONT_PAIRS[0], ACCENTS[1].value, "rule", "compact"),
  polished("business-impact", "Business impact", "business", FONT_PAIRS[1], ACCENTS[3].value, "centered", "comfortable"),
  polished("business-classic", "Business classic", "business", FONT_PAIRS[0], ACCENTS[0].value, "left", "comfortable"),
  polished("design-ats", "Design ATS", "design", FONT_PAIRS[2], ACCENTS[1].value, "left", "comfortable"),
  polished("academic-research", "Academic research", "academic", FONT_PAIRS[3], ACCENTS[4].value, "centered", "comfortable"),
  polished("compact-dense", "Compact dense", "compact", FONT_PAIRS[0], ACCENTS[1].value, "rule", "tight"),
  polished("classic-navy", "Classic navy", "classic", FONT_PAIRS[0], ACCENTS[0].value, "left", "comfortable"),
  polished("classic-charcoal", "Classic charcoal", "classic", FONT_PAIRS[1], ACCENTS[1].value, "rule", "comfortable"),
  polished("campus-india", "Campus India", "fresher", FONT_PAIRS[1], ACCENTS[2].value, "left", "comfortable"),
  polished("product-ops", "Product and ops", "business", FONT_PAIRS[2], ACCENTS[4].value, "stacked", "comfortable"),
  polished("sales-plain", "Sales plain", "business", FONT_PAIRS[0], ACCENTS[3].value, "rule", "comfortable"),
];

function polished(
  id: string,
  name: string,
  layout: LayoutId,
  font: FontPair,
  accent: string,
  headerStyle: HeaderStyle,
  density: Density,
): TemplateDef {
  const base = BASES.find((item) => item.layout === layout) ?? BASES[7];
  return {
    id,
    name,
    blurb: base.blurb,
    domain: base.domain,
    experience: base.experience,
    polished: true,
    style: styleFrom(layout, font, accent, headerStyle, density),
  };
}

function styleFrom(
  layout: LayoutId,
  font: FontPair,
  accent: string,
  headerStyle: HeaderStyle,
  density: Density,
): TemplateStyle {
  const bodySize = density === "tight" ? 9.6 : density === "compact" ? 10 : 10.5;
  return {
    layout,
    fontHeading: font.heading,
    fontBody: font.body,
    accent,
    headerStyle,
    density,
    nameSize: density === "tight" ? 15.5 : 17,
    bodySize: Math.max(9.5, bodySize),
    marginMm: density === "tight" ? 13 : 16,
  };
}

function buildCatalog(): TemplateDef[] {
  const templates = [...POLISHED];
  const headers: HeaderStyle[] = ["left", "centered", "rule", "stacked"];
  for (const base of BASES) {
    for (const font of FONT_PAIRS) {
      for (const accent of ACCENTS.slice(0, 3)) {
        const headerStyle = headers[(font.id.length + accent.id.length) % headers.length];
        const id = `${base.layout}-${font.id}-${accent.id}`;
        if (templates.some((item) => item.id === id)) continue;
        templates.push({
          id,
          name: `${base.name} ${font.id} ${accent.id}`,
          blurb: base.blurb,
          domain: base.domain,
          experience: base.experience,
          polished: false,
          style: styleFrom(base.layout, font, accent.value, headerStyle, base.density),
        });
      }
    }
  }
  return templates;
}

export const TEMPLATES = buildCatalog();

export function getTemplate(id: string): TemplateDef {
  return TEMPLATES.find((item) => item.id === id) ?? TEMPLATES.find((item) => item.id === "classic-navy")!;
}

export function templateIds(): string[] {
  return TEMPLATES.map((item) => item.id);
}

export const MIN_BODY_SIZE = 9.5;
