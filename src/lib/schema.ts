import { z } from "zod";

export const SECTION_IDS = [
  "summary",
  "education",
  "experience",
  "projects",
  "skills",
  "achievements",
  "certifications",
  "extras",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

const short = z.string().trim().max(200);
const medium = z.string().trim().max(500);
const long = z.string().trim().max(4000);

export const contactSchema = z.object({
  fullName: short,
  email: short,
  phone: short,
  location: short,
  linkedin: short,
  github: short,
  portfolio: short,
  website: short,
});

export const educationSchema = z.object({
  id: short,
  school: medium,
  degree: medium,
  field: medium,
  start: short,
  end: short,
  gpa: short,
  location: short,
  highlights: z.array(medium).max(8),
});

export const experienceSchema = z.object({
  id: short,
  company: medium,
  title: medium,
  location: short,
  start: short,
  end: short,
  bullets: z.array(long).max(12),
});

export const projectSchema = z.object({
  id: short,
  name: medium,
  role: short,
  start: short,
  end: short,
  url: short,
  tech: z.array(short).max(16),
  bullets: z.array(long).max(8),
});

export const skillGroupSchema = z.object({
  id: short,
  category: short,
  items: z.array(short).max(30),
});

export const achievementSchema = z.object({
  id: short,
  title: medium,
  date: short,
  description: long,
});

export const certificationSchema = z.object({
  id: short,
  name: medium,
  issuer: medium,
  date: short,
});

export const extraSchema = z.object({
  id: short,
  label: short,
  items: z.array(medium).max(12),
});

export const profileSchema = z.object({
  contact: contactSchema,
  summary: long,
  education: z.array(educationSchema).max(8),
  experience: z.array(experienceSchema).max(12),
  projects: z.array(projectSchema).max(12),
  skills: z.array(skillGroupSchema).max(10),
  achievements: z.array(achievementSchema).max(12),
  certifications: z.array(certificationSchema).max(12),
  extras: z.array(extraSchema).max(8),
  roleTrack: z.enum(["tech", "product", "business", "student"]).optional(),
});

export type Profile = z.infer<typeof profileSchema>;
export type Contact = z.infer<typeof contactSchema>;

export const jdAnalysisSchema = z.object({
  title: medium,
  company: medium,
  seniority: z.enum(["intern", "fresher", "junior", "mid", "senior", "lead", "unknown"]),
  roleType: z.enum([
    "engineering",
    "data",
    "product",
    "design",
    "marketing",
    "sales",
    "operations",
    "research",
    "other",
  ]),
  domain: medium,
  mustHave: z.array(short).max(30),
  niceToHave: z.array(short).max(30),
  keywords: z.array(short).max(40),
  atsKeywords: z.array(short).max(40).default([]),
  responsibilities: z.array(medium).max(16),
});

export type JdAnalysis = z.infer<typeof jdAnalysisSchema>;

export const tailoredBulletSchema = z.object({
  text: long,
  sourceText: long,
  sourceIds: z.array(short).min(1).max(6),
  relevance: z.number().min(0).max(1),
});

export const tailoredRoleSchema = z.object({
  sourceId: short,
  heading: medium,
  subheading: medium,
  location: short,
  dates: short,
  bullets: z.array(tailoredBulletSchema).max(8),
  relevance: z.number().min(0).max(1),
});

export const tailoredProjectSchema = tailoredRoleSchema.extend({
  url: short,
  tech: z.array(short).max(16),
});

export const tailoredEducationSchema = z.object({
  sourceId: short,
  heading: medium,
  subheading: medium,
  location: short,
  dates: short,
  detail: medium,
  highlights: z.array(tailoredBulletSchema).max(6),
  relevance: z.number().min(0).max(1),
});

export const tailoredSkillGroupSchema = z.object({
  sourceId: short,
  category: short,
  items: z.array(short).max(30),
});

export const tailoredAchievementSchema = z.object({
  sourceId: short,
  title: medium,
  date: short,
  description: long,
  relevance: z.number().min(0).max(1),
});

export const tailoredCertificationSchema = z.object({
  sourceId: short,
  name: medium,
  issuer: medium,
  date: short,
});

export const tailoredExtraSchema = z.object({
  sourceId: short,
  label: short,
  items: z.array(medium).max(12),
});

export const tailoredResumeSchema = z.object({
  contact: contactSchema,
  summary: long,
  summarySource: long,
  summarySourceIds: z.array(short).max(12).default(["summary"]),
  education: z.array(tailoredEducationSchema).max(8),
  experience: z.array(tailoredRoleSchema).max(12),
  projects: z.array(tailoredProjectSchema).max(12),
  skills: z.array(tailoredSkillGroupSchema).max(10),
  achievements: z.array(tailoredAchievementSchema).max(12),
  certifications: z.array(tailoredCertificationSchema).max(12),
  extras: z.array(tailoredExtraSchema).max(8),
});

export type TailoredResume = z.infer<typeof tailoredResumeSchema>;
export type TailoredBullet = z.infer<typeof tailoredBulletSchema>;

export const templateRecommendationSchema = z.object({
  templateId: short,
  reason: medium,
  sectionOrder: z.array(z.enum(SECTION_IDS)).min(1),
  hiddenSections: z.array(z.enum(SECTION_IDS)),
});

export type TemplateRecommendation = z.infer<typeof templateRecommendationSchema>;

export const fabricationIssueSchema = z.object({
  path: medium,
  claim: long,
  reason: medium,
});

export type FabricationIssue = z.infer<typeof fabricationIssueSchema>;

export const fabricationReportSchema = z.object({
  ok: z.boolean(),
  issues: z.array(fabricationIssueSchema),
});

export type FabricationReport = z.infer<typeof fabricationReportSchema>;

export function emptyProfile(): Profile {
  return {
    contact: {
      fullName: "",
      email: "",
      phone: "",
      location: "",
      linkedin: "",
      github: "",
      portfolio: "",
      website: "",
    },
    summary: "",
    education: [],
    experience: [],
    projects: [],
    skills: [],
    achievements: [],
    certifications: [],
    extras: [],
  };
}

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}
