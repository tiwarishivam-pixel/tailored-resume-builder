"use client";

import type { GenerateProgress } from "@/lib/generate-client";

export function GenerateProgressList({ steps }: { steps: GenerateProgress[] }) {
  if (!steps.length) return null;
  return (
    <ol className="space-y-1 text-sm" aria-live="polite" aria-label="Generate progress">
      {steps.map((step) => (
        <li key={step.label}>
          {step.label}
          {step.done ? "" : ` · about ${step.seconds}s`}
        </li>
      ))}
    </ol>
  );
}
