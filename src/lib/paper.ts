export type PaperSize = "a4" | "letter";

const US_HINTS = [
  "united states",
  "usa",
  "u.s.",
  "u.s.a",
  "new york",
  "san francisco",
  "seattle",
  "austin",
  "boston",
  "chicago",
  "los angeles",
  "california",
  "texas",
  "washington",
  "remote us",
  "remote, us",
];

export function detectPaperSize(locationOrJd: string): PaperSize {
  const text = locationOrJd.toLowerCase();
  if (/\b(us|usa|u\.s\.a?)\b/.test(text)) return "letter";
  if (US_HINTS.some((hint) => text.includes(hint))) return "letter";
  return "a4";
}

export function typstPaper(size: PaperSize): "a4" | "us-letter" {
  return size === "letter" ? "us-letter" : "a4";
}

export function parsePaperSize(value: unknown, fallbackText = ""): PaperSize {
  if (value === "letter" || value === "a4") return value;
  return detectPaperSize(fallbackText);
}

export function paperFromRecord(record: { pipeline?: unknown; jdText?: string; analysis?: unknown }): PaperSize {
  const pipeline = record.pipeline && typeof record.pipeline === "object" ? (record.pipeline as { paperSize?: unknown }) : {};
  const analysis = record.analysis && typeof record.analysis === "object" ? (record.analysis as { title?: string }) : {};
  return parsePaperSize(pipeline.paperSize, `${record.jdText ?? ""} ${analysis.title ?? ""}`);
}
