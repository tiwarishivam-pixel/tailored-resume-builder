type Rgb = { r: number; g: number; b: number; a: number };

function parseColor(value: string): Rgb {
  const hex = value.trim();
  if (hex.startsWith("#")) {
    const raw = hex.slice(1);
    const full = raw.length === 3 ? raw.split("").map((part) => part + part).join("") : raw;
    return {
      r: Number.parseInt(full.slice(0, 2), 16),
      g: Number.parseInt(full.slice(2, 4), 16),
      b: Number.parseInt(full.slice(4, 6), 16),
      a: 1,
    };
  }
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match) return { r: 0, g: 0, b: 0, a: 1 };
  const parts = match[1].split(",").map((part) => Number(part.trim()));
  return { r: parts[0] ?? 0, g: parts[1] ?? 0, b: parts[2] ?? 0, a: parts[3] ?? 1 };
}

function composite(fg: Rgb, bg: Rgb): Rgb {
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(color: Rgb): number {
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

export function contrastRatio(foreground: string, background: string): number {
  const bg = parseColor(background);
  const fg = composite(parseColor(foreground), bg);
  const lighter = Math.max(luminance(fg), luminance(bg));
  const darker = Math.min(luminance(fg), luminance(bg));
  return (lighter + 0.05) / (darker + 0.05);
}

export const THEME_CONTRAST_PAIRS = [
  { name: "light ink on paper", fg: "rgba(0, 0, 0, 0.9)", bg: "#f4f2ee" },
  { name: "light muted on card", fg: "rgba(0, 0, 0, 0.6)", bg: "#ffffff" },
  { name: "light accent on card", fg: "#0a66c2", bg: "#ffffff" },
  { name: "dark ink on card", fg: "rgba(255, 255, 255, 0.9)", bg: "#1b1f23" },
  { name: "dark muted on card", fg: "rgba(255, 255, 255, 0.6)", bg: "#1b1f23" },
  { name: "dark accent on card", fg: "#71b7fb", bg: "#1b1f23" },
] as const;
