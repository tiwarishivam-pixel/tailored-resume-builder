"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";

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

  async function generate() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jdText, jobUrl }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not generate a resume.");
      return;
    }
    router.push(`/r/${data.id}`);
  }

  return (
    <div className="space-y-3">
      <PageHeader
        title="Tailor to a job"
        description="The pipeline analyzes the job description, maps evidence, writes only selected items, then runs quality gates."
      />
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
            onChange={(event) => setJdText(event.target.value)}
            placeholder="Paste the job description here."
          />
        </label>
        {error ? <p className="text-sm danger-text">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void checkFit()} className="os-btn-secondary">
            Check fit
          </button>
          <button onClick={generate} disabled={busy} className="os-btn">
            {busy ? "Running quality gates" : "Generate one-page resume"}
          </button>
        </div>
      </section>
      {fit ? (
        <section className="os-card p-4">
          <h2 className="font-semibold">Fit score {fit.score}</h2>
          {fit.breakdown ? <p className="mt-1 text-sm font-semibold">{fit.breakdown}</p> : null}
          <p className="mt-1 text-sm text-muted">Missing keywords are mapped to your real projects or marked as a true gap. Nothing is invented.</p>
          <ul className="mt-3 space-y-2 text-sm">
            {fit.items.map((item) => (
              <li key={item.keyword}>
                <span className="font-semibold">{item.keyword}</span>
                {": "}
                {item.status === "mapped" ? item.evidence.map((entry) => entry.label).join(", ") : "True gap"}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
