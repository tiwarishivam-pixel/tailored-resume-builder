/** Configurable AI-tell phrases. Matching is case-insensitive. */
export const AI_CLICHE_PHRASES = [
  "spearheaded",
  "leveraged",
  "utilized",
  "synergy",
  "cutting-edge",
  "cutting edge",
  "seamless",
  "robust",
  "passionate",
  "dynamic",
  "results-driven",
  "results driven",
  "delve",
  "tapestry",
  "testament",
  "pivotal",
  "meticulous",
  "innovative solutions",
  "in today's fast-paced world",
  "in today’s fast-paced world",
  "proven track record",
  "go-getter",
  "think outside the box",
  "move the needle",
  "best-in-class",
  "world-class",
  "value-add",
  "circle back",
  "deep dive",
  "hit the ground running",
] as const;

/** Plain replacements used by the deterministic auto-fix. */
export const CLICHE_REPLACEMENTS: Record<string, string> = {
  spearheaded: "led",
  leveraged: "used",
  utilized: "used",
  synergy: "joint work",
  "cutting-edge": "current",
  "cutting edge": "current",
  seamless: "smooth",
  robust: "reliable",
  passionate: "",
  dynamic: "",
  "results-driven": "",
  "results driven": "",
  delve: "look",
  tapestry: "mix",
  testament: "sign",
  pivotal: "key",
  meticulous: "careful",
  "innovative solutions": "practical fixes",
  "in today's fast-paced world": "",
  "in today’s fast-paced world": "",
  "proven track record": "record",
  "go-getter": "",
  "think outside the box": "",
  "move the needle": "change the result",
  "best-in-class": "strong",
  "world-class": "strong",
  "value-add": "useful",
  "circle back": "return",
  "deep dive": "review",
  "hit the ground running": "start quickly",
};

export const PADDING_ADJECTIVES = [
  "scalable",
  "reliable",
  "efficient",
  "innovative",
  "seamless",
  "robust",
  "dynamic",
  "comprehensive",
  "strategic",
  "impactful",
  "cutting-edge",
  "world-class",
  "best-in-class",
  "high-quality",
  "mission-critical",
  "cross-functional",
];

export const STYLE_PROMPT = `Write like a careful human editor, not a language model.
- Plain, specific, and short. A bullet should fit on one line when possible, and never more than about two.
- Start bullets with a varied, concrete past-tense verb: built, fixed, cut, shipped, led, wrote, added.
- Vary sentence structure. Do not start every bullet the same way.
- Use only tools, employers, and numbers that already appear in the profile.
- No first person. No filler summaries. No throat-clearing.
- Do not use em dashes or en dashes. Use a comma, a period, or the word "to".
- Do not use arrows, emojis, fancy bullets, curly quotes, or an ellipsis character.
- Do not use bold, or a colon as a mini-header inside a bullet.
- Do not chain clauses with semicolons.
- Do not use these words or phrases: spearheaded, leveraged, utilized, synergy, cutting-edge, seamless, robust, passionate, dynamic, results-driven, delve, tapestry, testament, pivotal, meticulous, innovative solutions, "in today's fast-paced world", "proven track record".
- Do not write "not only X but also Y".
- Do not pad sentences with adjective triplets such as "fast, reliable, and scalable".`;
