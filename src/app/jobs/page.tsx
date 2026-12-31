"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GenerateProgressList } from "@/components/generate-progress";
import { streamGenerate, type GenerateProgress } from "@/lib/generate-client";

type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  url: string;
  description: string;
  matchScore: number;
  why: string;
  salary: string;
};

export default function JobsPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("");
  const [remote, setRemote] = useState(false);
  const [fresher, setFresher] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<GenerateProgress[]>([]);
  const [askApply, setAskApply] = useState(false);
  const [aggregators, setAggregators] = useState({ adzuna: false, jsearch: false });
  const [boardCount, setBoardCount] = useState(0);
  const cities = ["Mumbai", "Bengaluru", "Hyderabad", "Pune", "Delhi", "Chennai", "Remote India"];

  async function search() {
    setLoading(true);
    setError("");
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role, location, remote, fresher }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Could not search jobs.");
      return;
    }
    const next = (data.jobs ?? []) as Job[];
    setJobs(next);
    setSelectedId(next[0]?.id ?? "");
    setAggregators(data.aggregators ?? { adzuna: false, jsearch: false });
    setBoardCount(data.boardCount ?? 0);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return;
        setLoading(false);
        if (!ok) {
          setError(data.error ?? "Could not search jobs.");
          return;
        }
        const next = (data.jobs ?? []) as Job[];
        setJobs(next);
        setSelectedId(next[0]?.id ?? "");
        setAggregators(data.aggregators ?? { adzuna: false, jsearch: false });
        setBoardCount(data.boardCount ?? 0);
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          setError("Could not search jobs.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = jobs.find((job) => job.id === selectedId) ?? null;

  async function tailor() {
    if (!selected) return;
    setBusy(true);
    setError("");
    setProgress([]);
    try {
      const result = await streamGenerate(
        { jdText: selected.description, jobUrl: selected.url, paperSize: undefined },
        setProgress,
      );
      setBusy(false);
      if (!result.ok) {
        setError(`${result.error} The job details are still here.`);
        return;
      }
      await fetch("/api/applications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: selected.title,
          company: selected.company,
          location: selected.location,
          url: selected.url,
          description: selected.description,
          status: "saved",
          jobId: selected.id,
          resumeId: result.id,
        }),
      });
      router.push(`/r/${result.id}`);
    } catch {
      setBusy(false);
      setError("Could not tailor a resume. The job details are still here.");
    }
  }

  return (
    <div className="space-y-3">
      <section className="os-card p-4">
        <h1 className="text-xl font-semibold">Jobs</h1>
        <p className="mt-1 text-sm text-muted">
          {boardCount || "Public"} Greenhouse, Lever, and Ashby boards. Ranked against your stored profile. Naukri, Internshala, and other closed job boards are not scraped.
        </p>
        {!aggregators.adzuna || !aggregators.jsearch ? (
          <p className="mt-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            {!aggregators.adzuna && !aggregators.jsearch
              ? "Adzuna and JSearch keys are off. Results come from public boards only."
              : !aggregators.adzuna
                ? "Adzuna key is off."
                : "JSearch key is off."}
          </p>
        ) : null}
        <form
          className="mt-3 grid gap-2 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          <input className="os-input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role" aria-label="Role" />
          <input className="os-input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" aria-label="Location" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={remote} onChange={(e) => setRemote(e.target.checked)} />
            Remote
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={fresher} onChange={(e) => setFresher(e.target.checked)} />
            Fresher or intern
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            {cities.map((city) => (
              <button
                key={city}
                type="button"
                className={location === city ? "os-btn" : "os-btn-secondary"}
                onClick={() => {
                  setLocation(city);
                  if (city === "Remote India") setRemote(true);
                }}
              >
                {city}
              </button>
            ))}
          </div>
          <button className="os-btn w-fit md:col-span-2" type="submit">
            Search jobs
          </button>
        </form>
        {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
      </section>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="os-card overflow-hidden">
          {loading
            ? [1, 2, 3].map((item) => (
                <div key={item} className="space-y-2 border-b border-line p-4">
                  <div className="skeleton h-4 w-40" />
                  <div className="skeleton h-3 w-28" />
                </div>
              ))
            : null}
          {!loading && jobs.length === 0 ? (
            <p className="p-4 text-sm text-muted">No jobs matched those filters. Try another city or clear the role.</p>
          ) : null}
          {jobs.map((job) => (
            <button
              key={job.id}
              type="button"
              onClick={() => setSelectedId(job.id)}
              className={`block w-full border-b border-line px-4 py-3 text-left ${selectedId === job.id ? "bg-accent-soft" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{job.title}</div>
                  <div className="text-xs text-muted">
                    {job.company} · {job.location}
                    {job.remote ? " · Remote" : ""}
                  </div>
                </div>
                <span className="text-sm font-semibold text-accent">{job.matchScore}%</span>
              </div>
            </button>
          ))}
        </section>

        <section className="os-card p-4">
          {loading ? (
            <div className="space-y-2">
              <div className="skeleton h-5 w-48" />
              <div className="skeleton h-3 w-32" />
              <div className="skeleton h-24 w-full" />
            </div>
          ) : null}
          {!loading && !selected ? <p className="text-sm text-muted">Select a job to see the details.</p> : null}
          {selected ? (
            <>
              <h2 className="text-xl font-semibold">{selected.title}</h2>
              <p className="mt-1 text-sm text-muted">
                {selected.company} · {selected.location}
                {selected.salary ? ` · ${selected.salary}` : ""}
              </p>
              <p className="mt-2 text-sm">{selected.why}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  className="os-btn"
                  type="button"
                  onClick={() => {
                    window.open(selected.url, "_blank", "noreferrer");
                    setAskApply(true);
                    void fetch("/api/applications", {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({
                        title: selected.title,
                        company: selected.company,
                        location: selected.location,
                        url: selected.url,
                        description: selected.description,
                        status: "saved",
                        jobId: selected.id,
                      }),
                    });
                  }}
                >
                  Apply
                </button>
                <button className="os-btn-secondary" type="button" onClick={() => void tailor()} disabled={busy}>
                  {busy ? "Tailoring resume" : "Tailor resume"}
                </button>
                <GenerateProgressList steps={progress} />
              </div>
              <p className="mt-2 text-xs text-muted">Apply opens the original job page. You submit the application yourself.</p>
              {askApply ? (
                <div className="mt-3 rounded-lg border border-line p-3">
                  <p className="text-sm font-semibold">Did you apply?</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      className="os-btn"
                      type="button"
                      onClick={() => {
                        void fetch("/api/applications", {
                          method: "POST",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({
                            title: selected.title,
                            company: selected.company,
                            location: selected.location,
                            url: selected.url,
                            description: selected.description,
                            status: "applied",
                            appliedAt: new Date().toISOString(),
                            jobId: selected.id,
                          }),
                        });
                        setAskApply(false);
                      }}
                    >
                      Yes
                    </button>
                    <button className="os-btn-secondary" type="button" onClick={() => setAskApply(false)}>
                      Not yet
                    </button>
                  </div>
                </div>
              ) : null}
              <p className="mt-4 whitespace-pre-wrap text-sm text-muted">{selected.description}</p>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
