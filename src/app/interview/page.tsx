"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

type Question = {
  id: string;
  prompt: string;
  star: { situation: string; task: string; action: string; result: string };
};

export default function InterviewPage() {
  const [jdText, setJdText] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [active, setActive] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setError("");
    const res = await fetch("/api/interview", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jdText }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not build interview prep.");
      return;
    }
    setQuestions(data.questions ?? []);
    setActive(data.questions?.[0] ?? null);
  }

  async function send() {
    if (!active) return;
    const res = await fetch("/api/interview", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: active.prompt, answer }),
    });
    const data = await res.json();
    setFeedback(`${data.feedback ?? ""} ${data.followUp ?? ""}`.trim());
  }

  return (
    <div className="space-y-3">
      <PageHeader title="Interview prep" description="Questions come from the job post and your projects. Answers stay tied to real work." />
      <section className="os-card space-y-3 p-4">
        <label className="block text-sm">
          Job description
          <textarea
            className="os-input mt-1 min-h-32"
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste the job description"
          />
        </label>
        <button className="os-btn" type="button" onClick={() => void load()}>
          Build questions
        </button>
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
      </section>
      {questions.length === 0 ? (
        <EmptyState
          title="No questions yet"
          body="Paste a job description to get practice questions tied to your real projects."
        />
      ) : null}
      {questions.map((question) => (
        <section key={question.id} className="os-card p-4">
          <button className="text-left font-semibold" type="button" onClick={() => setActive(question)}>
            {question.prompt}
          </button>
          <p className="mt-2 text-sm text-muted">Situation: {question.star.situation}</p>
          <p className="text-sm text-muted">Task: {question.star.task}</p>
          <p className="text-sm text-muted">Action: {question.star.action}</p>
          <p className="text-sm text-muted">Result: {question.star.result}</p>
        </section>
      ))}
      {active ? (
        <section className="os-card space-y-3 p-4">
          <h2 className="font-semibold">Mock interview</h2>
          <p className="text-sm">{active.prompt}</p>
          <label className="block text-sm">
            Your answer
            <textarea className="os-input mt-1 min-h-28" value={answer} onChange={(e) => setAnswer(e.target.value)} />
          </label>
          <button className="os-btn" type="button" onClick={() => void send()}>
            Get feedback
          </button>
          {feedback ? <p className="text-sm text-muted">{feedback}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
