"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { emptyProfile, type Profile } from "@/lib/schema";
import { StudentBoost } from "@/components/student-boost";
import { GenerateProgressList } from "@/components/generate-progress";
import { streamGenerate, type GenerateProgress } from "@/lib/generate-client";
import { FirstRunHint } from "@/components/empty-state";
import { PlanPicker, type ResumePlanView } from "@/components/plan-picker";

export default function StartPage() {
  const router = useRouter();
  const [resumeText, setResumeText] = useState("");
  const [jdText, setJdText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [track, setTrack] = useState("tech");
  const [progress, setProgress] = useState<GenerateProgress[]>([]);
  const [plan, setPlan] = useState<ResumePlanView | null>(null);

  async function saveTrack(next: string) {
    setTrack(next);
    await fetch("/api/role-track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ track: next }),
    });
  }

  async function extract() {
    setBusy("Reading your resume");
    setError("");
    const form = new FormData();
    if (file) form.set("file", file);
    form.set("resumeText", resumeText);
    const res = await fetch("/api/start", { method: "POST", body: form });
    const data = await res.json();
    setBusy("");
    if (!res.ok) {
      setError(data.error ?? "Could not read that resume.");
      return;
    }
    setProfile(data.profile ?? emptyProfile());
  }

  async function confirmAndGenerate() {
    if (!profile) return;
    setBusy("Saving verified facts");
    setError("");
    const saved = await fetch("/api/start", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "confirm", profile }),
    });
    const savedData = await saved.json();
    if (!saved.ok) {
      setBusy("");
      setError(savedData.error ?? "Could not save those facts.");
      return;
    }
    if (!plan) {
      setBusy("Planning which roles and projects to use");
      const planned = await fetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jdText }),
      });
      const plannedData = await planned.json();
      setBusy("");
      if (!planned.ok) {
        setError(plannedData.error ?? "Could not plan this resume.");
        return;
      }
      setPlan(plannedData.plan);
      return;
    }
    setBusy("Generating your one-page resume");
    setProgress([]);
    try {
      const generated = await streamGenerate({ jdText, selectedIds: plan.choices.map((item) => item.id) }, setProgress);
      setBusy("");
      if (!generated.ok) {
        setError(`${generated.error} Your facts and job text are still here.`);
        return;
      }
      router.push(`/r/${generated.id}`);
    } catch {
      setBusy("");
      setError("Could not generate. Your facts and job text are still here.");
    }
  }

  return (
    <div className="space-y-3">
      <PageHeader
        title="Quick Start"
        description="Upload a resume, paste the job, check the facts, and generate one page. Connectors can wait."
      />
      <FirstRunHint>This is the fastest path. Upload a resume, paste the job, then confirm the facts on this screen.</FirstRunHint>
      <section className="os-card space-y-3 p-4">
        <p className="text-sm font-semibold">What kind of role are you aiming for?</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Role track">
          {[
            ["tech", "Tech"],
            ["product", "Product and Design"],
            ["business", "Business and Ops"],
            ["student", "Student or Fresher"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={track === id ? "os-btn" : "os-btn-secondary"}
              aria-pressed={track === id}
              onClick={() => void saveTrack(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="block text-sm font-semibold" htmlFor="start-file">
          Resume PDF or DOCX
        </label>
        <input
          id="start-file"
          className="os-input"
          type="file"
          accept=".pdf,.docx"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <label className="block text-sm font-semibold" htmlFor="start-resume">
          Or paste resume text
        </label>
        <textarea
          id="start-resume"
          className="os-input min-h-28"
          value={resumeText}
          onChange={(event) => setResumeText(event.target.value)}
        />
        <label className="block text-sm font-semibold" htmlFor="start-jd">
          Job description
        </label>
        <textarea
          id="start-jd"
          className="os-input min-h-28"
          value={jdText}
          onChange={(event) => setJdText(event.target.value)}
        />
        <button className="os-btn" type="button" onClick={() => void extract()} disabled={Boolean(busy)}>
          {busy || "Extract facts"}
        </button>
      </section>

      {profile ? (
        <section className="os-card space-y-3 p-4">
          <h2 className="font-semibold">Check these facts</h2>
          <p className="text-sm text-muted">Edit anything that looks wrong. Only confirmed facts are used to write the resume.</p>
          <label className="block text-sm font-semibold" htmlFor="start-name">
            Full name
          </label>
          <input
            id="start-name"
            className="os-input"
            value={profile.contact.fullName}
            onChange={(event) => setProfile({ ...profile, contact: { ...profile.contact, fullName: event.target.value } })}
          />
          <label className="block text-sm font-semibold" htmlFor="start-summary">
            Summary
          </label>
          <textarea
            id="start-summary"
            className="os-input min-h-20"
            value={profile.summary}
            onChange={(event) => setProfile({ ...profile, summary: event.target.value })}
          />
          {profile.experience.map((item, index) => (
            <div key={item.id} className="rounded border border-line p-3">
              <p className="text-sm font-semibold">
                {item.title} · {item.company}
              </p>
              <textarea
                className="os-input mt-2 min-h-20"
                aria-label={`Experience bullets for ${item.company}`}
                value={item.bullets.join("\n")}
                onChange={(event) => {
                  const experience = profile.experience.map((row, rowIndex) =>
                    rowIndex === index ? { ...row, bullets: event.target.value.split("\n").filter(Boolean) } : row,
                  );
                  setProfile({ ...profile, experience });
                }}
              />
            </div>
          ))}
          {profile.projects.map((item, index) => (
            <div key={item.id} className="rounded border border-line p-3">
              <p className="text-sm font-semibold">{item.name}</p>
              <textarea
                className="os-input mt-2 min-h-20"
                aria-label={`Project bullets for ${item.name}`}
                value={item.bullets.join("\n")}
                onChange={(event) => {
                  const projects = profile.projects.map((row, rowIndex) =>
                    rowIndex === index ? { ...row, bullets: event.target.value.split("\n").filter(Boolean) } : row,
                  );
                  setProfile({ ...profile, projects });
                }}
              />
            </div>
          ))}
          <p className="text-sm text-muted">
            Skills: {profile.skills.flatMap((group) => group.items).join(", ") || "None extracted yet"}
          </p>
          <GenerateProgressList steps={progress} />
          <button className="os-btn" type="button" onClick={() => void confirmAndGenerate()} disabled={Boolean(busy)}>
            {busy || (plan ? "Write this plan" : "Confirm facts and plan")}
          </button>
        </section>
      ) : null}

      {plan ? (
        <PlanPicker
          plan={plan}
          onSwap={(fromId, toId) => {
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
          }}
        />
      ) : null}

      {error ? (
        <section className="os-card p-4 text-sm">
          <p className="danger-text">{error}</p>
          <p className="mt-1 text-muted">Your resume and job text are still on this page.</p>
        </section>
      ) : null}

      <StudentBoost />

      <section className="os-card p-4">
        <h2 className="font-semibold">Import more, if you want</h2>
        <p className="mt-1 text-sm text-muted">
          GitHub, Notion, Drive, Slack, and a profile export are optional. Each one is read-only and you can disconnect in one click.
        </p>
        <Link href="/sources" className="os-btn-secondary mt-3 inline-flex">
          Import more
        </Link>
      </section>
    </div>
  );
}
