"use client";

export type PlanChoice = {
  id: string;
  kind: "experience" | "project";
  label: string;
  reason: string;
};

export type ResumePlanView = {
  choices: PlanChoice[];
  alternates: PlanChoice[];
};

export function PlanPicker({
  plan,
  onSwap,
}: {
  plan: ResumePlanView;
  onSwap: (fromId: string, toId: string) => void;
}) {
  return (
    <section className="os-card p-4">
      <h2 className="font-semibold">What this resume will lead with</h2>
      <p className="mt-1 text-sm text-muted">These are the real roles and projects that best match the job. Swap any item before writing.</p>
      <ul className="mt-3 space-y-3">
        {plan.choices.map((choice) => (
          <li key={choice.id} className="rounded-lg border border-line p-3">
            <p className="text-sm font-semibold">{choice.label}</p>
            <p className="mt-1 text-sm text-muted">{choice.reason}</p>
            {plan.alternates.length ? (
              <label className="mt-2 block text-sm">
                Swap for
                <select
                  className="os-input mt-1"
                  aria-label={`Swap ${choice.label}`}
                  defaultValue=""
                  onChange={(event) => {
                    if (event.target.value) onSwap(choice.id, event.target.value);
                    event.target.value = "";
                  }}
                >
                  <option value="">Keep this item</option>
                  {plan.alternates.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
