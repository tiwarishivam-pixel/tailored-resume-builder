"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SectionId, TailoredResume } from "@/lib/schema";

type Gate = { id: string; label: string; ok: boolean; detail: string };

export default function ResultPage() {
  const params = useParams<{ id: string }>();
  const [resume, setResume] = useState<TailoredResume | null>(null);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [svg, setSvg] = useState("");
  const [templates, setTemplates] = useState<Array<{ id: string; name: string }>>([]);
  const [error, setError] = useState("");
  const [coachBullet, setCoachBullet] = useState("");
  const [coachSource, setCoachSource] = useState("");
  const [coachSuggestion, setCoachSuggestion] = useState("");
  const [coachNote, setCoachNote] = useState("");
  const [zoom, setZoom] = useState(1);
  const pinchStart = useRef({ distance: 0, zoom: 1 });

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

  if (error) return <p className="text-sm danger-text">{error}</p>;
  if (!record || !resume) {
    return (
      <div className="grid gap-3 lg:grid-cols-2">
        <section className="os-card space-y-2 p-4">
          <div className="skeleton h-5 w-48" />
          <div className="skeleton h-80 w-full" />
        </section>
        <section className="os-card space-y-2 p-4">
          <div className="skeleton h-5 w-32" />
          <div className="skeleton h-24 w-full" />
        </section>
      </div>
    );
  }

  const pipeline = (record.pipeline ?? {}) as {
    gates?: Gate[];
    templateReason?: string;
    evidence?: { gaps?: string[] };
    aiTell?: { ok?: boolean };
    recruiterScan?: { score?: number; fixes?: string[] };
    outcomeInsight?: string;
  };
  const keywords = (record.keywords ?? {}) as { covered?: string[]; missing?: string[] };
  const sectionOrder = (record.sectionOrder as SectionId[]) ?? [];
  const hidden = new Set((record.hiddenSections as SectionId[]) ?? []);
  const jobUrl = String(record.jobUrl ?? "");

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <div className="space-y-3">
        <section className="os-card p-4">
          <h1 className="text-xl font-semibold">{String(record.title)}</h1>
          <p className="text-sm text-muted">{String(record.company || "Tailored resume")}</p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Paper size">
            {(["a4", "letter"] as const).map((size) => (
              <button
                key={size}
                type="button"
                className={
                  ((record.pipeline as { paperSize?: string } | undefined)?.paperSize ?? "a4") === size ? "os-btn" : "os-btn-secondary"
                }
                onClick={() => void patch({ paperSize: size })}
              >
                {size === "a4" ? "A4" : "US Letter"}
              </button>
            ))}
          </div>
        </section>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="os-btn-secondary" onClick={() => setZoom((value) => Math.max(0.8, Number((value - 0.2).toFixed(1))))}>
            Zoom out
          </button>
          <button type="button" className="os-btn-secondary" onClick={() => setZoom((value) => Math.min(2.4, Number((value + 0.2).toFixed(1))))}>
            Zoom in
          </button>
          <button type="button" className="os-btn-secondary" onClick={() => setZoom(1)}>
            Reset zoom
          </button>
        </div>
        <div
          className="os-paper overflow-auto p-3 [&_svg]:h-auto [&_svg]:w-full"
          onTouchStart={(event) => {
            if (event.touches.length === 2) {
              const dx = event.touches[0].clientX - event.touches[1].clientX;
              const dy = event.touches[0].clientY - event.touches[1].clientY;
              pinchStart.current.distance = Math.hypot(dx, dy);
              pinchStart.current.zoom = zoom;
            }
          }}
          onTouchMove={(event) => {
            if (event.touches.length === 2 && pinchStart.current.distance) {
              const dx = event.touches[0].clientX - event.touches[1].clientX;
              const dy = event.touches[0].clientY - event.touches[1].clientY;
              const next = pinchStart.current.zoom * (Math.hypot(dx, dy) / pinchStart.current.distance);
              setZoom(Math.min(2.4, Math.max(0.8, Number(next.toFixed(2)))));
            }
          }}
        >
          {svg ? (
            <div style={{ transform: `scale(${zoom})`, transformOrigin: "top left", width: `${100 / zoom}%` }} dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <div className="skeleton h-80 w-full" />
          )}
        </div>
        <section className="os-card p-4">
          <h2 className="font-semibold">Bullet coach</h2>
          <p className="mt-1 text-sm text-muted">Click a bullet to tighten it, add a real metric, align it to the job, or rephrase it. You accept or reject every suggestion.</p>
          <ul className="mt-3 space-y-2 text-sm">
            {[...resume.experience, ...resume.projects].flatMap((role) =>
              role.bullets.map((bullet) => (
                <li key={`${role.sourceId}-${bullet.text}`}>
                  <button
                    type="button"
                    className="text-left text-accent"
                    onClick={() => {
                      setCoachBullet(bullet.text);
                      setCoachSource(bullet.sourceText);
                      setCoachSuggestion("");
                      setCoachNote("");
                    }}
                  >
                    <span title={`Source ${bullet.sourceIds.join(", ")}: ${bullet.sourceText}`}>{bullet.text}</span>
                  </button>
                </li>
              )),
            )}
          </ul>
          {coachBullet ? (
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                {(["metric", "tighten", "align", "rephrase"] as const).map((action) => (
                  <button
                    key={action}
                    type="button"
                    className="os-btn-secondary"
                    onClick={() => {
                      void fetch(`/api/resumes/${params.id}/coach`, {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({ action, bullet: coachBullet, sourceText: coachSource }),
                      })
                        .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
                        .then(({ ok, data }) => {
                          if (!ok) {
                            setCoachSuggestion("");
                            setCoachNote(data.error ?? "That suggestion was rejected.");
                            return;
                          }
                          setCoachSuggestion(data.suggestion);
                          setCoachNote(data.reason);
                        });
                    }}
                  >
                    {action === "metric" ? "Add a metric" : action === "tighten" ? "Tighten to one line" : action === "align" ? "Align to the job" : "Rephrase"}
                  </button>
                ))}
              </div>
              {coachSuggestion ? (
                <div className="rounded border border-line p-3">
                  <p className="text-sm">{coachSuggestion}</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      className="os-btn"
                      onClick={() => {
                        void fetch(`/api/resumes/${params.id}/coach`, {
                          method: "POST",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ accept: true, bullet: coachBullet, suggestion: coachSuggestion }),
                        })
                          .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
                          .then(({ ok, data }) => {
                            if (!ok) {
                              setCoachNote(data.error ?? "Could not accept that suggestion.");
                              return;
                            }
                            setResume(data.resume.tailored);
                            setRecord(data.resume);
                            if (data.svg) setSvg(data.svg);
                            setCoachBullet("");
                            setCoachSuggestion("");
                            setCoachNote("Suggestion accepted.");
                          });
                      }}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="os-btn-secondary"
                      onClick={() => {
                        setCoachSuggestion("");
                        setCoachNote("Suggestion rejected. The bullet is unchanged.");
                      }}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ) : null}
              {coachNote ? <p className="text-sm text-muted">{coachNote}</p> : null}
            </div>
          ) : null}
        </section>
      </div>
      <div className="space-y-3">
        <section className="os-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Match score</h2>
            <span className="text-2xl font-semibold text-accent">{String(record.matchScore)}%</span>
          </div>
          <p className="mt-2 text-sm text-muted">{pipeline.templateReason}</p>
          {pipeline.outcomeInsight ? <p className="mt-2 text-sm text-muted">{pipeline.outcomeInsight}</p> : null}
          {record.usedFallback ? (
            <p className="mt-2 text-sm text-muted">
              Conservative fallback: {(record.fallbackNotes as string[] | undefined)?.join(" ")}
            </p>
          ) : null}
        </section>

        <section className="os-card p-4">
          <h2 className="font-semibold">Six-second scan</h2>
          <p className="mt-1 text-sm text-muted">
            Checks whether the top of page 1 shows the target role, matching skills, and concrete proof.
          </p>
          <p className="mt-2 text-2xl font-semibold text-accent">
            {String((record.recruiterScan as { score?: number } | undefined)?.score ?? pipeline.recruiterScan?.score ?? "n/a")}
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {((record.recruiterScan as { fixes?: string[] } | undefined)?.fixes ?? pipeline.recruiterScan?.fixes ?? []).map((fix) => (
              <li key={fix}>{fix}</li>
            ))}
          </ul>
          {!((record.recruiterScan as { fixes?: string[] } | undefined)?.fixes ?? pipeline.recruiterScan?.fixes ?? []).length ? (
            <p className="mt-2 text-sm text-muted">The top of the page already shows the role, skills, and proof.</p>
          ) : null}
        </section>

        <section className="os-card p-4">
          <h2 className="font-semibold">Quality gates</h2>
          <ul className="mt-3 space-y-2">
            {(pipeline.gates ?? []).map((gate) => (
              <li key={gate.id} className="rounded-lg border border-line px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span>{gate.label}</span>
                  {gate.ok ? <span className="success-chip">Pass</span> : <span className="danger-text font-semibold">Fail</span>}
                </div>
                <p className="mt-1 text-xs text-muted">{gate.detail}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            AI-tell check: {pipeline.aiTell?.ok ? "Clean pass" : "Needs review"}
          </p>
        </section>

        <section className="os-card p-4">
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
              <span key={item} className="rounded-full bg-[var(--chip)] px-2 py-1 text-xs text-muted">
                {item}
              </span>
            ))}
          </div>
          {(pipeline.evidence?.gaps ?? []).length ? (
            <p className="mt-2 text-xs text-muted">Gaps with no profile evidence: {pipeline.evidence?.gaps?.join(", ")}</p>
          ) : null}
        </section>

        <section className="os-card p-4">
          <h2 className="font-semibold">Template and sections</h2>
          <select
            className="os-input mt-2"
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

        <section className="os-card p-4">
          <h2 className="font-semibold">Regenerate a section</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["summary", "experience", "projects", "skills"] as const).map((section) => (
              <button key={section} className="os-btn-secondary" onClick={() => void regenerate(section)}>
                {section}
              </button>
            ))}
          </div>
        </section>

        <section className="os-card p-4">
          <h2 className="font-semibold">Edit bullets</h2>
          {resume.experience.map((item, index) => (
            <label key={item.sourceId} className="mt-3 block text-sm">
              {item.heading}
              <textarea
                className="os-input mt-1 min-h-24"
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

        <section className="os-card p-4">
          <h2 className="font-semibold">Cover letter</h2>
          <textarea
            className="os-input mt-2 min-h-32"
            defaultValue={String(record.coverLetter ?? "")}
            onBlur={(event) => void patch({ coverLetter: event.target.value })}
          />
        </section>
        <section className="os-card p-4">
          <h2 className="font-semibold">Recruiter message</h2>
          <textarea
            className="os-input mt-2 min-h-24"
            defaultValue={String(record.recruiterMessage ?? "")}
            onBlur={(event) => void patch({ recruiterMessage: event.target.value })}
          />
        </section>
        <section className="os-card p-4">
          <h2 className="font-semibold">Hiring manager message</h2>
          <textarea
            className="os-input mt-2 min-h-24"
            defaultValue={String(record.hiringMessage ?? "")}
            onBlur={(event) => void patch({ hiringMessage: event.target.value })}
          />
        </section>

        <div className="flex flex-wrap gap-2">
          <a className="os-btn" href={`/api/resumes/${params.id}/pdf`}>
            Download PDF
          </a>
          <a className="os-btn-secondary" href={`/api/resumes/${params.id}/docx`}>
            Download DOCX
          </a>
          {jobUrl ? (
            <button
              className="os-btn-secondary"
              type="button"
              onClick={() => {
                window.open(jobUrl, "_blank", "noreferrer");
                const applied = window.confirm("Did you apply?");
                void fetch("/api/applications", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                    title: String(record.title ?? "Role"),
                    company: String(record.company ?? ""),
                    url: jobUrl,
                    status: applied ? "applied" : "saved",
                    appliedAt: applied ? new Date().toISOString() : null,
                    resumeId: params.id,
                  }),
                });
              }}
            >
              Apply
            </button>
          ) : null}
        </div>
        <p className="text-xs text-muted">
          Apply opens the original job page. OneSheet does not log into job sites or submit applications.
        </p>
      </div>
    </div>
  );
}
