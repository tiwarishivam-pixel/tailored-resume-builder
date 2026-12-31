export function htmlToText(html: string): string {
  return html
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function looksRemote(location: string, description: string): boolean {
  return /\bremote\b/i.test(`${location} ${description}`);
}

export function looksFresher(title: string, description: string): boolean {
  return /\b(intern|internship|new grad|fresher|junior|entry[- ]level|graduate|campus)\b/i.test(
    `${title} ${description.slice(0, 400)}`,
  );
}

export function parseSalaryMin(salary: string): number | null {
  const lpa = salary.match(/(\d+(?:\.\d+)?)\s*(?:-|to)?\s*(?:\d+(?:\.\d+)?)?\s*lpa/i);
  if (lpa) return Math.round(Number(lpa[1]) * 100000);
  const inr = salary.replace(/,/g, "").match(/(?:inr|rs\.?|₹)\s*(\d{5,8})/i);
  if (inr) return Number(inr[1]);
  const plain = salary.replace(/,/g, "").match(/\b(\d{6,8})\b/);
  return plain ? Number(plain[1]) : null;
}
