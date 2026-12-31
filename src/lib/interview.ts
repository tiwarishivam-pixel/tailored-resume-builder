import { llmMode } from "./llm";
import type { JdAnalysis, Profile } from "./schema";

export type StarAnswer = {
  situation: string;
  task: string;
  action: string;
  result: string;
};

export type InterviewQuestion = {
  id: string;
  prompt: string;
  source: string;
  star: StarAnswer;
};

const SKILL_STOP = new Set(["and", "or", "the", "must", "have", "with", "for", "nice", "need"]);

function starFrom(label: string, bullet: string, role: string, result?: string): StarAnswer {
  return {
    situation: `While working on ${label}, the team needed a clear result.`,
    task: `The task was to handle the work described in this ${role} item.`,
    action: bullet,
    result: result || bullet,
  };
}

function skillTokens(skill: string): string[] {
  return skill
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/^\.+|\.+$/g, ""))
    .filter((token) => token.length > 1 && !SKILL_STOP.has(token));
}

function textHasSkill(text: string, tokens: string[]): boolean {
  const hay = text.toLowerCase();
  return tokens.some((token) => hay.includes(token));
}

export function buildInterviewPack(profile: Profile, analysis: JdAnalysis): InterviewQuestion[] {
  const questions: InterviewQuestion[] = [];
  for (const project of profile.projects.slice(0, 3)) {
    const bullet = project.bullets[0] || `${project.name} is listed on the profile.`;
    questions.push({
      id: `proj_${project.id}`,
      prompt: `Tell me about ${project.name} and how it relates to ${analysis.title || "this role"}.`,
      source: project.name,
      star: starFrom(project.name, bullet, "project"),
    });
  }
  for (const role of profile.experience.slice(0, 2)) {
    const bullet = role.bullets[0] || `${role.title} at ${role.company} is listed on the profile.`;
    questions.push({
      id: `exp_${role.id}`,
      prompt: `Walk me through your work as ${role.title} at ${role.company}.`,
      source: `${role.title} at ${role.company}`,
      star: starFrom(`${role.title} at ${role.company}`, bullet, "experience"),
    });
  }
  for (const skill of analysis.mustHave.slice(0, 3)) {
    const tokens = skillTokens(skill);
    const label = tokens.join(" ") || skill.replace(/[.?!,]+$/g, "").trim();
    const project = profile.projects.find((item) =>
      textHasSkill(`${item.name} ${item.tech.join(" ")} ${item.bullets.join(" ")}`, tokens),
    );
    const experience = profile.experience.find((item) =>
      textHasSkill(`${item.title} ${item.company} ${item.bullets.join(" ")}`, tokens),
    );
    const skillHit = profile.skills.some((group) => group.items.some((item) => textHasSkill(item, tokens)));
    questions.push({
      id: `skill_${skill}`,
      prompt: `How have you used ${label}?`,
      source: label,
      star: project
        ? starFrom(project.name, project.bullets[0] || project.name, "project", project.bullets[1])
        : experience
          ? starFrom(
              `${experience.title} at ${experience.company}`,
              experience.bullets[0] || experience.title,
              "experience",
              experience.bullets[1],
            )
          : skillHit
            ? {
                situation: `${label} is listed on the profile.`,
                task: "Describe only work already recorded for this skill.",
                action: `Use ${label} only where a project or role on the profile already shows it.`,
                result: "Keep the answer limited to verified facts.",
              }
            : {
                situation: `The job asks for ${label}.`,
                task: "Answer only with work already on the profile.",
                action: `If ${label} is not on the profile, say it is a gap and do not invent a project.`,
                result: "Keep the answer limited to verified facts.",
              },
    });
  }
  return questions.slice(0, 8);
}

export function mockInterviewReply(input: {
  question: string;
  answer: string;
  profile: Profile;
}): { feedback: string; followUp: string } {
  const hay = JSON.stringify(input.profile).toLowerCase();
  const words = input.answer.toLowerCase().split(/\W+/).filter((word) => word.length > 4);
  const grounded = words.filter((word) => hay.includes(word)).length;
  const longEnough = input.answer.trim().split(/\s+/).length >= 40;
  const feedback = [
    longEnough ? "The answer has enough detail to follow." : "Add the situation, the task, what you did, and the result.",
    grounded >= 2
      ? "The answer uses facts that appear on the profile."
      : "Tie the answer to a project or role already on the profile. Do not add new claims.",
    /star|situation|task|action|result/i.test(input.answer) || longEnough
      ? "The structure is close to STAR."
      : "Use STAR: situation, task, action, result.",
  ].join(" ");
  return {
    feedback,
    followUp: `What was the result of that work, using only numbers already on your profile?`,
  };
}

export function interviewMode(): "demo" | "live" {
  return llmMode();
}
