"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function NewResumePage() {
  const router = useRouter();
  const [jdText, setJdText] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">Tailor to a job</h1>
        <p className="mt-1 text-sm text-muted">
          The pipeline analyzes the JD, maps evidence, writes only selected items, then runs quality gates.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => loadSample("fresher")} className="rounded-full border border-line px-3 py-1.5 text-sm">
          Sample SDE JD
        </button>
        <button onClick={() => loadSample("experienced")} className="rounded-full border border-line px-3 py-1.5 text-sm">
          Sample backend JD
        </button>
        <button onClick={() => loadSample("marketing")} className="rounded-full border border-line px-3 py-1.5 text-sm">
          Sample marketing JD
        </button>
      </div>
      <label className="block text-sm">
        Job URL
        <div className="mt-1 flex gap-2">
          <input
            className="w-full rounded-lg border border-line px-3 py-2"
            value={jobUrl}
            onChange={(event) => setJobUrl(event.target.value)}
            placeholder="https://"
          />
          <button onClick={fetchUrl} className="rounded-lg border border-line px-3 py-2 text-sm">
            Fetch
          </button>
        </div>
      </label>
      <label className="block text-sm">
        Job description
        <textarea
          className="mt-1 min-h-64 w-full rounded-xl border border-line px-3 py-2"
          value={jdText}
          onChange={(event) => setJdText(event.target.value)}
          placeholder="Paste the job description here."
        />
      </label>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button
        onClick={generate}
        disabled={busy}
        className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
      >
        {busy ? "Running quality gates..." : "Generate one-page resume"}
      </button>
    </div>
  );
}
