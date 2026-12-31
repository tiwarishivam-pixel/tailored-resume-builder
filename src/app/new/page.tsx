"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { GenerateProgressList } from "@/components/generate-progress";
import { FirstRunHint } from "@/components/empty-state";
import { streamGenerate, type GenerateProgress } from "@/lib/generate-client";
import { PlanPicker, type ResumePlanView } from "@/components/plan-picker";

export default function NewResumePage() {
  const router = useRouter();
  const [jdText, setJdText] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fit, setFit] = useState<{
    score: number;
    breakdown?: string;
    items: Array<{ keyword: string; status: string; evidence: Array<{ label: string }> }>;
  } | null>(null);
  const [gapSkill, setGapSkill] = useState("");
  const [gapAnswer, setGapAnswer] = useState("");
  const [gapNote, setGapNote] = useState("");
  const [paperSize, setPaperSize] = useState<"a4" | "letter">("a4");
  const [progress, setProgress] = useState<GenerateProgress[]>([]);
  const [plan, setPlan] = useState<ResumePlanView | null>(null);

  async function loadSample(key: string) {
    const res = await fetch("/api/samples");
    const data = await res.json();
    setJdText(data.jds[key].text);
    setJobUrl(data.jds[key].url);
  }

  async function fetchUrl() {
    setError("");
    const res = await fetch("/api/jd/fetch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: jobUrl }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not fetch that page. Paste the description instead.");
      return;
    }
    setJdText(data.text);
  }

  async function checkFit() {
    setError("");
    const res = await fetch("/api/fit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jdText }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not score this job.");
      return;
    }
    setFit(data);
  }

  async function loadPlan() {
    setError("");
    const res = await fetch("/api/plan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jdText }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not plan this resume.");
      return false;
    }
    setPlan(data.plan);
    return true;
  }

  function swapPlan(fromId: string, toId: string) {
    setPlan((current) => {
      if (!current) return current;
      const incoming = current.alternates.find((item) => item.id === toId);
      const outgoing = current.choices.find((item) => item.id === fromId);
      if (!incoming || !outgoing) return current;
      return {
        choices: current.choices.map((item) => (item.id === fromId ? incoming : item)),
        alternates: [...current.alternates.filter((item) => item.id !== toId), outgoing],
      };
    });
  }

  async function generate() {
    if (!plan) {
      await loadPlan();
      return;
    }
    setBusy(true);
    setError("");
    setProgress([]);
    try {
      const result = await streamGenerate(
        { jdText, jobUrl, paperSize, selectedIds: plan.choices.map((item) => item.id) },
        setProgress,
      );
      setBusy(false);
      if (!result.ok) {
        setError(`${result.error} Your job text is still here.`);
        return;
      }
      router.push(`/r/${result.id}`);
    } catch {
      setBusy(false);
      setError("Could not generate a resume. Your job text is still here.");
    }
  }

  return (
    <div className="space-y-3">
      <PageHeader
        title="Tailor to a job"
        description="The pipeline analyzes the job description, maps evidence, writes only selected items, then runs quality gates."
      />
      <FirstRunHint>Paste a job description, or start with a sample. Your text stays here if a generate run fails.</FirstRunHint>
      <section className="os-card space-y-4 p-4">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => loadSample("fresher")} className="os-btn-secondary">
            Sample SDE JD
          </button>
          <button onClick={() => loadSample("experienced")} className="os-btn-secondary">
            Sample backend JD
          </button>
          <button onClick={() => loadSample("marketing")} className="os-btn-secondary">
            Sample marketing JD
          </button>
        </div>
        <label className="block text-sm">
          Job URL
          <div className="mt-1 flex gap-2">
            <input
              className="os-input"
              value={jobUrl}
              onChange={(event) => setJobUrl(event.target.value)}
              placeholder="https://"
            />
            <button onClick={fetchUrl} className="os-btn-secondary shrink-0">
              Fetch
            </button>
          </div>
        </label>
        <label className="block text-sm">
          Job description
          <textarea
            className="os-input mt-1 min-h-64"
            value={jdText}
            onChange={(event) => {
              const next = event.target.value;
              setJdText(next);
              const lower = next.toLowerCase();
              setPaperSize(/\b(united states|usa|u\.s\.|new york|san francisco|seattle)\b/.test(lower) ? "letter" : "a4");
            }}
            placeholder="Paste the job description here."
          />
        </label>
        <GenerateProgressList steps={progress} />
        {error ? (
          <div className="rounded border border-line p-3 text-sm">
            <p className="danger-text">{error}</p>
            <p className="mt-1 text-muted">Your job description is still here.</p>
            <button type="button" className="os-btn-secondary mt-2" onClick={() => void generate()}>
              Try again
            </button>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Paper size">
          <button type="button" className={paperSize === "a4" ? "os-btn" : "os-btn-secondary"} onClick={() => setPaperSize("a4")}>
            A4
          </button>
          <button type="button" className={paperSize === "letter" ? "os-btn" : "os-btn-secondary"} onClick={() => setPaperSize("letter")}>
            US Letter
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void checkFit()} className="os-btn-secondary">
            Check fit
          </button>
          <button onClick={() => void loadPlan()} className="os-btn-secondary">
            Plan this resume
          </button>
          <button onClick={generate} disabled={busy} className="os-btn">
            {busy ? "Running quality gates" : plan ? "Write this plan" : "Generate one-page resume"}
          </button>
        </div>
      </section>
      {plan ? <PlanPicker plan={plan} onSwap={swapPlan} /> : null}
      {fit ? (
        <section className="os-card p-4">
          <h2 className="font-semibold">Fit score {fit.score}</h2>
          {fit.breakdown ? <p className="mt-1 text-sm font-semibold">{fit.breakdown}</p> : null}
          <p className="mt-1 text-sm text-muted">Missing keywords are mapped to your real projects or marked as a true gap. Nothing is invented.</p>
          <ul className="mt-3 space-y-2 text-sm">
            {fit.items.map((item) => (
              <li key={item.keyword}>
                {item.status === "gap" ? (
                  <button type="button" className="font-semibold text-accent" onClick={() => setGapSkill(item.keyword)}>
                    {item.keyword}
                  </button>
                ) : (
                  <span className="font-semibold">{item.keyword}</span>
                )}
                {": "}
                {item.status === "mapped" ? item.evidence.map((entry) => entry.label).join(", ") : "True gap. Click to fill or confirm."}
              </li>
            ))}
          </ul>
          {gapSkill ? (
            <div className="mt-4 space-y-2 rounded border border-line p-3">
              <p className="text-sm font-semibold">Where have you used {gapSkill}?</p>
              <textarea
                className="os-input min-h-20"
                value={gapAnswer}
                onChange={(event) => setGapAnswer(event.target.value)}
                aria-label={`Experience with ${gapSkill}`}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="os-btn"
                  onClick={() => {
                    void fetch("/api/gaps", {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ skill: gapSkill, answer: gapAnswer, jdText }),
                    })
                      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
                      .then(({ ok, data }) => {
                        if (!ok) {
                          setGapNote(data.error ?? "Could not save that.");
                          return;
                        }
                        if (data.report) setFit(data.report);
                        setGapNote("Saved. The fit score was updated from your profile.");
                        setGapSkill("");
                        setGapAnswer("");
                      });
                  }}
                >
                  Save real experience
                </button>
                <button
                  type="button"
                  className="os-btn-secondary"
                  onClick={() => {
                    void fetch("/api/gaps", {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ skill: gapSkill, none: true, jdText }),
                    })
                      .then((res) => res.json())
                      .then((data) => {
                        if (data.report) setFit(data.report);
                        setGapNote(
                          data.resource
                            ? `Marked as a true gap. A place to learn: ${data.resource.title} (${data.resource.url})`
                            : "Marked as a true gap.",
                        );
                        setGapSkill("");
                      });
                  }}
                >
                  I have none
                </button>
              </div>
            </div>
          ) : null}
          {gapNote ? <p className="mt-2 text-sm text-muted">{gapNote}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
