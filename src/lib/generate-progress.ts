export const GENERATE_STEPS = [
  { id: "read", label: "Reading job", seconds: 3 },
  { id: "pick", label: "Picking your best projects", seconds: 4 },
  { id: "write", label: "Writing", seconds: 8 },
  { id: "facts", label: "Checking facts", seconds: 4 },
  { id: "fit", label: "Fitting to one page", seconds: 5 },
  { id: "render", label: "Rendering", seconds: 3 },
] as const;

export type GenerateStepId = (typeof GENERATE_STEPS)[number]["id"];

export type ProgressEvent = {
  step: GenerateStepId;
  label: string;
  seconds: number;
  index: number;
  total: number;
};

export function progressEvent(id: GenerateStepId): ProgressEvent {
  const index = GENERATE_STEPS.findIndex((step) => step.id === id);
  const step = GENERATE_STEPS[index] ?? GENERATE_STEPS[0];
  return {
    step: step.id,
    label: step.label,
    seconds: step.seconds,
    index: index + 1,
    total: GENERATE_STEPS.length,
  };
}
