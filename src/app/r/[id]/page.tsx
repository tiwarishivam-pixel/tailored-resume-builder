"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { SectionId, TailoredResume } from "@/lib/schema";

type Gate = { id: string; label: string; ok: boolean; detail: string };

export default function ResultPage() {
  const params = useParams<{ id: string }>();
  const [resume, setResume] = useState<TailoredResume | null>(null);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [svg, setSvg] = useState("");
  const [templates, setTemplates] = useState<Array<{ id: string; name: string }>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/resumes/${params.id}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(async ({ ok, data }) => {
        if (cancelled) return;
        if (!ok) {
          setError(data.error ?? "Not found");
          return;
        }
        setRecord(data.resume);
        setResume(data.resume.tailored);
        const preview = await fetch(`/api/resumes/${params.id}/preview`);
        const previewData = await preview.json();
        if (!cancelled) setSvg(previewData.svg ?? "");
      })
      .catch(() => {
        if (!cancelled) setError("Could not load resume.");
      });
    fetch("/api/templates")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setTemplates(data.templates ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  async function regenerate(section: string) {
    const res = await fetch(`/api/resumes/${params.id}/regenerate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ section }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not regenerate that section.");
      return;
    }
    setRecord(data.resume);
    setResume(data.resume.tailored);
    if (data.svg) setSvg(data.svg);
  }

  async function patch(body: Record<string, unknown>) {
    const res = await fetch(`/api/resumes/${params.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Update failed");
      return;
    }
    setRecord(data.resume);
    setResume(data.resume.tailored);
    setSvg(data.svg ?? "");
  }

  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!record || !resume) return <p className="text-sm text-muted">Loading resume...</p>;

  const pipeline = (record.pipeline ?? {}) as {
    gates?: Gate[];
    templateReason?: string;
    evidence?: { gaps?: string[] };
    aiTell?: { ok?: boolean };
  };
  const keywords = (record.keywords ?? {}) as { covered?: string[]; missing?: string[] };
  const sectionOrder = (record.sectionOrder as SectionId[]) ?? [];
  const hidden = new Set((record.hiddenSections as SectionId[]) ?? []);
  const jobUrl = String(record.jobUrl ?? "");

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <div className="space-y-4">
        <div>
          <h1 className="text-3xl font-semibold">{String(record.title)}</h1>
          <p className="text-sm text-muted">{String(record.company || "Tailored resume")}</p>
        </div>
        <div className="overflow-auto rounded-2xl border border-line bg-white p-3">
          {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : <p className="text-sm text-muted">Rendering preview...</p>}
        </div>
      </div>
      <div className="space-y-4">
        <section className="rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Match score</h2>
            <span className="text-2xl font-semibold text-accent">{String(record.matchScore)}%</span>
          </div>
          <p className="mt-2 text-sm text-muted">{pipeline.templateReason}</p>
          {record.usedFallback ? (
            <p className="mt-2 text-sm text-amber-800">
              Conservative fallback: {(record.fallbackNotes as string[] | undefined)?.join(" ")}
            </p>
          ) : null}
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <h2 className="font-semibold">Quality gates</h2>
          <ul className="mt-3 space-y-2">
            {(pipeline.gates ?? []).map((gate) => (
              <li key={gate.id} className="rounded-xl border border-line px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span>{gate.label}</span>
                  <span className={gate.ok ? "text-accent" : "text-red-700"}>{gate.ok ? "Pass" : "Fail"}</span>
                </div>
                <p className="mt-1 text-xs text-muted">{gate.detail}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            AI-tell check: {pipeline.aiTell?.ok ? "Clean pass" : "Needs review"}
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <h2 className="font-semibold">Keywords</h2>
          <p className="mt-2 text-xs text-muted">Missing keywords are suggestions only. They are never inserted as claims.</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {(keywords.covered ?? []).map((item) => (
              <span key={item} className="rounded-full bg-accent-soft px-2 py-1 text-xs text-accent">
                {item}
              </span>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {(keywords.missing ?? []).map((item) => (
              <span key={item} className="rounded-full bg-stone-100 px-2 py-1 text-xs text-muted">
                {item}
              </span>
            ))}
          </div>
          {(pipeline.evidence?.gaps ?? []).length ? (
            <p className="mt-2 text-xs text-muted">Gaps with no profile evidence: {pipeline.evidence?.gaps?.join(", ")}</p>
          ) : null}
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <h2 className="font-semibold">Template and sections</h2>
          <select
            className="mt-2 w-full rounded-lg border border-line px-3 py-2 text-sm"
            value={String(record.templateId)}
            onChange={(event) => void patch({ templateId: event.target.value })}
          >
            {templates.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <div className="mt-3 space-y-2">
            {sectionOrder.map((section, index) => (
              <div key={section} className="flex items-center justify-between gap-2 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!hidden.has(section)}
                    onChange={() => {
                      const next = new Set(hidden);
                      if (next.has(section)) next.delete(section);
                      else next.add(section);
                      void patch({ hiddenSections: [...next] });
                    }}
                  />
                  {section}
                </label>
                <div className="flex gap-1">
                  <button
                    className="rounded border border-line px-2"
                    onClick={() => {
                      if (index === 0) return;
                      const next = [...sectionOrder];
                      [next[index - 1], next[index]] = [next[index], next[index - 1]];
                      void patch({ sectionOrder: next });
                    }}
                  >
                    Up
                  </button>
                  <button
                    className="rounded border border-line px-2"
                    onClick={() => {
                      if (index === sectionOrder.length - 1) return;
                      const next = [...sectionOrder];
                      [next[index + 1], next[index]] = [next[index], next[index + 1]];
                      void patch({ sectionOrder: next });
                    }}
                  >
                    Down
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <h2 className="font-semibold">Regenerate a section</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["summary", "experience", "projects", "skills"] as const).map((section) => (
              <button
                key={section}
                className="rounded-full border border-line px-3 py-1 text-sm"
                onClick={() => void regenerate(section)}
              >
                {section}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <h2 className="font-semibold">Edit bullets</h2>
          {resume.experience.map((item, index) => (
            <label key={item.sourceId} className="mt-3 block text-sm">
              {item.heading}
              <textarea
                className="mt-1 min-h-24 w-full rounded-lg border border-line px-3 py-2"
                value={item.bullets.map((bullet) => bullet.text).join("\n")}
                onBlur={(event) => {
                  const lines = event.target.value.split("\n").map((line) => line.trim()).filter(Boolean);
                  const next = structuredClone(resume);
                  next.experience[index].bullets = lines.map((text, bulletIndex) => ({
                    text,
                    sourceText: item.bullets[bulletIndex]?.sourceText ?? text,
                    sourceIds: item.bullets[bulletIndex]?.sourceIds ?? [item.sourceId],
                    relevance: item.bullets[bulletIndex]?.relevance ?? 0.5,
                  }));
                  void patch({ tailored: next });
                }}
                onChange={(event) => {
                  const next = structuredClone(resume);
                  next.experience[index].bullets = event.target.value.split("\n").map((text, bulletIndex) => ({
                    text,
                    sourceText: item.bullets[bulletIndex]?.sourceText ?? text,
                    sourceIds: item.bullets[bulletIndex]?.sourceIds ?? [item.sourceId],
                    relevance: item.bullets[bulletIndex]?.relevance ?? 0.5,
                  }));
                  setResume(next);
                }}
              />
            </label>
          ))}
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <h2 className="font-semibold">Cover letter</h2>
          <textarea
            className="mt-2 min-h-32 w-full rounded-lg border border-line px-3 py-2 text-sm"
            defaultValue={String(record.coverLetter ?? "")}
            onBlur={(event) => void patch({ coverLetter: event.target.value })}
          />
        </section>

        <div className="flex flex-wrap gap-2">
          <a className="rounded-full bg-accent px-4 py-2 text-sm text-white" href={`/api/resumes/${params.id}/pdf`}>
            Download PDF
          </a>
          <a className="rounded-full border border-line px-4 py-2 text-sm" href={`/api/resumes/${params.id}/docx`}>
            Download DOCX
          </a>
          {jobUrl ? (
            <a className="rounded-full border border-line px-4 py-2 text-sm" href={jobUrl} target="_blank" rel="noreferrer">
              Apply
            </a>
          ) : null}
        </div>
        <p className="text-xs text-muted">
          Apply opens the original job page. OneSheet does not log into job sites or submit applications.
        </p>
      </div>
    </div>
  );
}
