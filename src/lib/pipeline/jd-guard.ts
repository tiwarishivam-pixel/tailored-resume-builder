const ROLE_HINTS = [
  "responsib",
  "requirement",
  "must have",
  "nice to have",
  "qualif",
  "you will",
  "we are looking",
  "experience with",
  "role",
  "job",
  "hiring",
  "intern",
  "engineer",
  "manager",
  "analyst",
  "designer",
  "skills",
];

export function validateJobDescription(text: string): { ok: true } | { ok: false; reason: string } {
  const trimmed = text.trim();
  if (trimmed.length < 80) {
    return { ok: false, reason: "Paste a fuller job description. This text is too short to tailor against." };
  }
  const lower = trimmed.toLowerCase();
  const hits = ROLE_HINTS.filter((hint) => lower.includes(hint)).length;
  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount < 25 || hits < 2) {
    return {
      ok: false,
      reason: "This does not look like a job description. Paste the role title, requirements, and responsibilities.",
    };
  }
  return { ok: true };
}
