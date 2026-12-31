import {
  emptyProfile,
  newId,
  type JdAnalysis,
  type Profile,
  type TailoredResume,
  type TemplateRecommendation,
} from "./schema";
import { SAMPLE_PROFILES } from "./samples";
import { normalize, overlapScore, unique } from "./text";
import { shortJobTitle } from "./fit-score";

const SKILL_WORDS = [
  "python",
  "java",
  "typescript",
  "javascript",
  "react",
  "next.js",
  "sql",
  "postgresql",
  "go",
  "redis",
  "kafka",
  "aws",
  "docker",
  "seo",
  "excel",
  "git",
  "html",
  "css",
];

function guessName(text: string): string {
  const line = text
    .split(/\n/)
    .map((item) => item.trim())
    .find((item) => item.length > 2 && item.length < 60 && !item.includes("@"));
  return line || "Candidate";
}

function guessEmail(text: string): string {
  return text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
}

function guessPhone(text: string): string {
  return text.match(/(\+?\d[\d\s-]{8,}\d)/)?.[0] ?? "";
}

export function mockParseResume(text: string): Profile {
  const lower = text.toLowerCase();
  if (lower.includes("ananya sharma") || lower.includes("campuskart")) return SAMPLE_PROFILES.fresher.profile;
  if (lower.includes("rohan mehta") || lower.includes("shiprocket")) return SAMPLE_PROFILES.experienced.profile;
  if (lower.includes("priya nair") || lower.includes("urbancompany")) return SAMPLE_PROFILES.marketing.profile;

  const profile = emptyProfile();
  profile.contact.fullName = guessName(text);
  profile.contact.email = guessEmail(text);
  profile.contact.phone = guessPhone(text);
  profile.summary = text.split(/\n+/).slice(0, 3).join(" ").slice(0, 400);
  const skills = SKILL_WORDS.filter((skill) => lower.includes(skill));
  if (skills.length) {
    profile.skills = [{ id: newId("sk"), category: "Skills", items: skills.map((item) => item) }];
  }
  const bullets = text
    .split(/\n/)
    .map((line) => line.replace(/^[-*•]\s*/, "").trim())
    .filter((line) => line.length > 40)
    .slice(0, 6);
  if (bullets.length) {
    profile.experience = [
      {
        id: newId("exp"),
        company: "Imported experience",
        title: "Role from uploaded resume",
        location: "",
        start: "",
        end: "",
        bullets,
      },
    ];
  }
  return profile;
}

function seniorityFrom(text: string): JdAnalysis["seniority"] {
  const lower = text.toLowerCase();
  if (/\bintern/.test(lower)) return "intern";
  if (/new[- ]grad|fresher|campus/.test(lower)) return "fresher";
  if (/senior|staff|lead/.test(lower)) return "senior";
  if (/junior/.test(lower)) return "junior";
  if (/\b([5-9]|1\d)\+?\s*years/.test(lower)) return "senior";
  if (/\b([2-4])\+?\s*years/.test(lower)) return "mid";
  return "unknown";
}

function roleTypeFrom(text: string): JdAnalysis["roleType"] {
  const lower = text.toLowerCase();
  if (/market|growth|seo|content/.test(lower)) return "marketing";
  if (/design|ux|ui/.test(lower)) return "design";
  if (/research|phd|publication/.test(lower)) return "research";
  if (/sales|account executive/.test(lower)) return "sales";
  if (/operat|supply|logistics/.test(lower)) return "operations";
  if (/product manager|product owner/.test(lower)) return "product";
  if (/data|machine learning|analyst/.test(lower)) return "data";
  if (/engineer|developer|software|backend|frontend/.test(lower)) return "engineering";
  return "other";
}

export function mockAnalyzeJd(text: string): JdAnalysis {
  const lines = text.split(/\n/).map((line) => line.trim()).filter(Boolean);
  const title = shortJobTitle(text);
  const companyMatch = text.match(/[—-]\s*([^,\n]+)/);
  const mustBlock = text.split(/must have:?/i)[1]?.split(/nice to have:?/i)[0] ?? "";
  const niceBlock = text.split(/nice to have:?/i)[1]?.split(/responsib/i)[0] ?? "";
  const takeItems = (block: string) =>
    unique(
      block
        .split(/\n|,/)
        .map((item) => item.replace(/^[-*•]\s*/, "").replace(/[.?!,;:]+$/g, "").trim())
        .filter((item) => item.length > 1 && item.length < 60),
    );
  const mustHave = takeItems(mustBlock);
  const niceToHave = takeItems(niceBlock);
  const keywords = unique([...mustHave, ...niceToHave, ...SKILL_WORDS.filter((skill) => text.toLowerCase().includes(skill))]);
  return {
    title,
    company: companyMatch?.[1]?.trim() || "",
    seniority: seniorityFrom(text),
    roleType: roleTypeFrom(text),
    domain: roleTypeFrom(text),
    mustHave: mustHave.length ? mustHave : keywords.slice(0, 6),
    niceToHave,
    keywords,
    atsKeywords: keywords.slice(0, 16),
    responsibilities: lines.filter((line) => line.startsWith("-") || line.startsWith("•")).slice(0, 8),
  };
}

function rewriteBullet(text: string): string {
  const trimmed = text.trim().replace(/\.$/, "");
  if (/^(built|led|wrote|cut|fixed|shipped|owned|grew|added|mentored|introduced|lifted|ran|published|maintained|automated|coordinated|exported|reduced)/i.test(trimmed)) {
    return `${trimmed}.`;
  }
  return `${trimmed}.`;
}

export function mockTailor(profile: Profile, analysis: JdAnalysis): TailoredResume {
  const keys = [...analysis.mustHave, ...analysis.niceToHave, ...analysis.keywords];
  const score = (value: string) => overlapScore(value, keys);

  const experience = [...profile.experience]
    .map((item) => {
      const bullets = item.bullets
        .map((bullet) => ({
          text: rewriteBullet(bullet),
          sourceText: bullet,
          sourceIds: [item.id],
          relevance: Math.max(score(bullet), score(`${item.title} ${item.company}`)),
        }))
        .sort((a, b) => b.relevance - a.relevance);
      return {
        sourceId: item.id,
        heading: item.title,
        subheading: item.company,
        location: item.location,
        dates: [item.start, item.end].filter(Boolean).join(" - "),
        bullets,
        relevance: Math.max(score(`${item.title} ${item.company} ${item.bullets.join(" ")}`), 0.2),
      };
    })
    .sort((a, b) => b.relevance - a.relevance);

  const projects = [...profile.projects]
    .map((item) => ({
      sourceId: item.id,
      heading: item.name,
      subheading: item.role,
      location: "",
      dates: [item.start, item.end].filter(Boolean).join(" - "),
      url: item.url,
      tech: item.tech.filter((tech) =>
        profile.skills.some((group) => group.items.some((skill) => normalize(skill) === normalize(tech))) ||
        item.tech.includes(tech),
      ),
      bullets: item.bullets
        .map((bullet) => ({
          text: rewriteBullet(bullet),
          sourceText: bullet,
          sourceIds: [item.id],
          relevance: score(`${bullet} ${item.tech.join(" ")}`),
        }))
        .sort((a, b) => b.relevance - a.relevance),
      relevance: Math.max(score(`${item.name} ${item.tech.join(" ")} ${item.bullets.join(" ")}`), 0.15),
    }))
    .sort((a, b) => b.relevance - a.relevance);

  const skills = profile.skills.map((group) => ({
    sourceId: group.id,
    category: group.category,
    items: [...group.items].sort((a, b) => score(b) - score(a)),
  }));

  const summary = profile.summary.slice(0, 420);

  return {
    contact: { ...profile.contact },
    summary,
    summarySource: profile.summary,
    summarySourceIds: ["summary"],
    education: profile.education.map((item) => ({
      sourceId: item.id,
      heading: [item.degree, item.field].filter(Boolean).join(", "),
      subheading: item.school,
      location: item.location,
      dates: [item.start, item.end].filter(Boolean).join(" - "),
      detail: item.gpa,
      highlights: item.highlights.map((highlight) => ({
        text: highlight,
        sourceText: highlight,
        sourceIds: [item.id],
        relevance: score(highlight),
      })),
      relevance: 0.6,
    })),
    experience,
    projects,
    skills,
    achievements: profile.achievements.map((item) => ({
      sourceId: item.id,
      title: item.title,
      date: item.date,
      description: item.description,
      relevance: score(`${item.title} ${item.description}`),
    })),
    certifications: profile.certifications.map((item) => ({
      sourceId: item.id,
      name: item.name,
      issuer: item.issuer,
      date: item.date,
    })),
    extras: profile.extras.map((item) => ({
      sourceId: item.id,
      label: item.label,
      items: item.items,
    })),
  };
}

export function mockRecommendTemplate(
  profile: Profile,
  analysis: JdAnalysis,
  templateIds: string[],
): TemplateRecommendation {
  const years = profile.experience.length;
  const fresher = analysis.seniority === "intern" || analysis.seniority === "fresher" || years <= 1;
  let templateId = "classic-navy";
  let reason = "Classic single-column layout keeps the resume ATS-safe and easy to scan.";
  let sectionOrder: TemplateRecommendation["sectionOrder"] = [
    "summary",
    "experience",
    "projects",
    "education",
    "skills",
    "achievements",
    "certifications",
    "extras",
  ];

  const trackTemplate =
    profile.roleTrack === "product"
      ? "design-ats"
      : profile.roleTrack === "business"
        ? "business-impact"
        : profile.roleTrack === "student"
          ? "fresher-campus"
          : profile.roleTrack === "tech"
            ? "technical-github"
            : "";
  if (trackTemplate && templateIds.includes(trackTemplate)) {
    templateId = trackTemplate;
    reason = "This layout matches the role track you picked.";
    if (profile.roleTrack === "student") {
      sectionOrder = ["summary", "education", "projects", "experience", "skills", "achievements", "certifications", "extras"];
    }
  } else if (fresher) {
    templateId = templateIds.includes("fresher-campus") ? "fresher-campus" : templateIds[0];
    reason = "Education and projects come first because this profile is early-career.";
    sectionOrder = ["summary", "education", "projects", "experience", "skills", "achievements", "certifications", "extras"];
  } else if (analysis.roleType === "engineering" || analysis.roleType === "data") {
    templateId = templateIds.includes("technical-github") ? "technical-github" : templateIds[0];
    reason = "A technical layout features skills and projects next to experience.";
    sectionOrder = ["summary", "skills", "experience", "projects", "education", "achievements", "certifications", "extras"];
  } else if (analysis.roleType === "marketing" || analysis.roleType === "sales" || analysis.roleType === "operations") {
    templateId = templateIds.includes("business-impact") ? "business-impact" : templateIds[0];
    reason = "Summary and achievements lead because this role is judged on outcomes.";
    sectionOrder = ["summary", "experience", "achievements", "skills", "education", "projects", "certifications", "extras"];
  } else if (analysis.roleType === "research") {
    templateId = templateIds.includes("academic-research") ? "academic-research" : templateIds[0];
    reason = "Academic layout keeps education and research-style detail prominent.";
    sectionOrder = ["summary", "education", "experience", "projects", "achievements", "skills", "certifications", "extras"];
  } else if (!fresher) {
    templateId = templateIds.includes("experienced-clean") ? "experienced-clean" : templateIds[0];
    reason = "Experience-first layout matches a candidate with a work history.";
  }

  if (!templateIds.includes(templateId)) templateId = templateIds[0] ?? "classic-navy";

  const hiddenSections: TemplateRecommendation["hiddenSections"] = [];
  if (profile.projects.length === 0) hiddenSections.push("projects");
  if (profile.certifications.length === 0) hiddenSections.push("certifications");
  if (profile.extras.length === 0) hiddenSections.push("extras");
  if (profile.achievements.length === 0) hiddenSections.push("achievements");

  return { templateId, reason, sectionOrder, hiddenSections };
}

export function mockCoverLetter(profile: Profile, analysis: JdAnalysis): string {
  const name = profile.contact.fullName || "Candidate";
  const role = analysis.title || "this role";
  const company = analysis.company || "your team";
  const skill = analysis.mustHave[0] || profile.skills[0]?.items[0] || "the work described";
  return `Dear Hiring Team,\n\nI am applying for ${role} at ${company}. The resume lists work with ${skill} and the roles already on my profile. Every claim on that resume comes from that record. I would be glad to talk through how that experience maps to this role.\n\nThank you,\n${name}`;
}
