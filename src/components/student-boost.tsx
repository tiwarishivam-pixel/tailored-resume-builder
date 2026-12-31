"use client";

import { useEffect, useState } from "react";

type Question = { id: string; prompt: string };

export function StudentBoost({ onSaved }: { onSaved?: () => void }) {
  const [needed, setNeeded] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");

  useEffect(() => {
    fetch("/api/student-boost")
      .then((res) => res.json())
      .then((data) => {
        setNeeded(Boolean(data.needed));
        setQuestions(data.questions ?? []);
      })
      .catch(() => undefined);
  }, []);

  if (!needed) return null;

  async function save(skip = false) {
    const res = await fetch("/api/student-boost", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(skip ? { skip: true } : { answers }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(data.error ?? "Could not save those answers.");
      return;
    }
    setNeeded(Boolean(data.needed) && !skip);
    setStatus(skip ? "Skipped. Nothing was added." : "Saved the answers you confirmed.");
    onSaved?.();
  }

  return (
    <section className="os-card space-y-3 p-4">
      <h2 className="font-semibold">Student Boost</h2>
      <p className="text-sm text-muted">
        Your profile has fewer than two roles or projects. Answer only what is true. Skipped questions add nothing.
      </p>
      {questions.map((question) => (
        <label key={question.id} className="block text-sm">
          <span className="font-semibold">{question.prompt}</span>
          <textarea
            className="os-input mt-1 min-h-16"
            value={answers[question.id] ?? ""}
            onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
          />
        </label>
      ))}
      <div className="flex flex-wrap gap-2">
        <button className="os-btn" type="button" onClick={() => void save(false)}>
          Add confirmed answers
        </button>
        <button className="os-btn-secondary" type="button" onClick={() => void save(true)}>
          Skip for now
        </button>
      </div>
      {status ? <p className="text-sm text-muted">{status}</p> : null}
    </section>
  );
}
