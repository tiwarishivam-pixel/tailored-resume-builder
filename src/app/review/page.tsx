"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { FirstRunHint } from "@/components/empty-state";

type Fact = {
  id: string;
  kind: string;
  label: string;
  status: string;
  confidence: number;
  provenance: Array<{ source: string; sourceRef: string; confidence: number }>;
};

type Conflict = { id: string; detail: string; leftFactId: string; rightFactId: string; status: string };
type Question = { id: string; prompt: string; field: string };

const FACT_LABELS: Record<string, string> = {
  fullName: "Full name",
  email: "Email",
  phone: "Phone",
  location: "Location",
  linkedin: "Profile URL",
  github: "GitHub",
  portfolio: "Portfolio",
  website: "Website",
};

function sourceLabel(source: string) {
  return source === "linkedin" ? "profile export" : source;
}

export default function ReviewPage() {
  const [facts, setFacts] = useState<Fact[]>([]);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/review")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (!ok) {
          setError(data.error ?? "Could not load review.");
          return;
        }
        setFacts(data.review.facts ?? []);
        setConflicts(data.review.conflicts ?? []);
        setQuestions(data.review.questions ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load review.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function update(body: Record<string, unknown>) {
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Update failed.");
      return;
    }
    setFacts(data.review.facts ?? []);
    setConflicts(data.review.conflicts ?? []);
    setQuestions(data.review.questions ?? []);
  }

  async function answer(question: Question) {
    const res = await fetch("/api/ingest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        connector: "interview",
        questionId: question.id,
        field: question.field,
        answer: answers[question.id] ?? "",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not save that answer.");
      return;
    }
    setFacts(data.review.facts ?? []);
    setQuestions(data.review.questions ?? []);
  }

  return (
    <div className="space-y-3">
      <PageHeader
        title="Review facts"
        description="Confirm, edit on the profile form, or reject each extracted fact. The generator uses verified facts only."
        actions={
          <div className="flex flex-wrap gap-2">
            <button className="os-btn" onClick={() => void update({ verifyAll: true })}>
              Verify all remaining
            </button>
            <Link href="/profile" className="os-btn-secondary">
              Edit profile form
            </Link>
          </div>
        }
      />
      <FirstRunHint>Verify a fact only if it is true. Rejected facts stay out of generated resumes.</FirstRunHint>
      {error ? <p className="text-sm danger-text">{error}</p> : null}
      {loading ? (
        <section className="os-card space-y-2 p-4">
          <div className="skeleton h-4 w-40" />
          <div className="skeleton h-16 w-full" />
        </section>
      ) : null}

      {conflicts.filter((item) => item.status === "open").length ? (
        <section className="os-card p-4">
          <h2 className="font-semibold">Conflicts</h2>
          {conflicts
            .filter((item) => item.status === "open")
            .map((conflict) => (
              <div key={conflict.id} className="mt-3 rounded-lg border border-line p-3 text-sm">
                <p>{conflict.detail}</p>
                <div className="mt-2 flex gap-2">
                  <button className="os-btn-secondary" onClick={() => void update({ conflictId: conflict.id, keepFactId: conflict.leftFactId })}>
                    Keep first
                  </button>
                  <button className="os-btn-secondary" onClick={() => void update({ conflictId: conflict.id, keepFactId: conflict.rightFactId })}>
                    Keep second
                  </button>
                </div>
              </div>
            ))}
        </section>
      ) : null}

      <section className="space-y-3">
        {facts.map((fact) => (
          <article key={fact.id} className="os-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-medium">{FACT_LABELS[fact.label] || fact.label || fact.kind}</div>
                <div className="text-xs text-muted">
                  {fact.kind} · {fact.status} · confidence {Math.round(fact.confidence * 100)}%
                </div>
              </div>
              <div className="flex gap-2">
                <button className="os-btn-secondary" onClick={() => void update({ factId: fact.id, status: "verified" })}>
                  Verify
                </button>
                <button className="os-btn-secondary" onClick={() => void update({ factId: fact.id, status: "rejected" })}>
                  Reject
                </button>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {fact.provenance.map((item) => `${sourceLabel(item.source)} · ${item.sourceRef}`).join(" | ")}
            </p>
          </article>
        ))}
        {!loading && facts.length === 0 ? (
          <section className="os-card p-4">
            <p className="text-sm text-muted">No extracted facts yet. Import a source first.</p>
          </section>
        ) : null}
      </section>

      {questions.length ? (
        <section className="os-card p-4">
          <h2 className="font-semibold">Short interview</h2>
          <p className="mt-1 text-sm text-muted">These questions cover gaps only. Answers still need verification.</p>
          {questions.map((question) => (
            <label key={question.id} className="mt-3 block text-sm">
              {question.prompt}
              <textarea
                className="os-input mt-1 min-h-20"
                value={answers[question.id] ?? ""}
                onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
              />
              <button className="os-btn-secondary mt-2" onClick={() => void answer(question)}>
                Save answer
              </button>
            </label>
          ))}
        </section>
      ) : null}
    </div>
  );
}
