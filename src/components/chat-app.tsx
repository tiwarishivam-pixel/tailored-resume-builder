"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PageSkeleton } from "@/components/empty-state";

type RankedJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  url: string;
  matchScore: number;
  why: string;
  description?: string;
};

type Gate = { id: string; label?: string; ok: boolean; detail?: string };

type Artifact =
  | { kind: "jobs"; jobs: RankedJob[] }
  | {
      kind: "resume";
      resumeId: string;
      title: string;
      company: string;
      matchScore: number;
      applyUrl: string;
      pageCount: number;
      gates: Gate[];
      coverLetter?: string;
    }
  | { kind: "cover_letter"; resumeId: string; text: string }
  | { kind: "pdf"; resumeId: string; url: string; pageCount: number };

type ChatEvent =
  | { type: "tool"; name: string; label: string; status: "start" | "done" | "error"; detail?: string }
  | { type: "text"; text: string }
  | { type: "artifact"; artifact: Artifact }
  | { type: "error"; error: string }
  | { type: "done"; threadId: string };

type Bubble = {
  id: string;
  role: "user" | "assistant";
  text: string;
  tools: Array<{ name: string; label: string; status: string; detail?: string }>;
  artifacts: Artifact[];
};

const PROMPTS = [
  "Find me the best jobs for me",
  "Find fresher software jobs in Mumbai",
  "Find remote backend internships",
];

function ResumePreview({
  resumeId,
  svg,
  applyUrl,
  pdfUrl,
  gates,
  coverLetter,
}: {
  resumeId: string;
  svg: string;
  applyUrl: string;
  pdfUrl: string;
  gates: Gate[];
  coverLetter: string;
}) {
  return (
    <aside className="os-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Resume preview</h2>
        {resumeId ? (
          <Link href={`/r/${resumeId}`} className="text-sm font-semibold text-accent">
            Open result
          </Link>
        ) : null}
      </div>
      {svg ? (
        <div
          className="os-paper mt-3 overflow-hidden [&_svg]:h-auto [&_svg]:w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <p className="mt-6 text-sm text-muted">The tailored one-page resume will show here.</p>
      )}
      {gates.length ? (
        <ul className="mt-3 space-y-1 text-xs text-muted">
          {gates.map((gate) => (
            <li key={gate.id}>
              {gate.ok ? "Pass" : "Fail"} · {gate.label || gate.id}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {applyUrl ? (
          <a href={applyUrl} target="_blank" rel="noreferrer" className="os-btn">
            Apply
          </a>
        ) : null}
        {pdfUrl ? (
          <a href={pdfUrl} className="os-btn-secondary">
            Download PDF
          </a>
        ) : null}
      </div>
      {coverLetter ? <p className="mt-4 whitespace-pre-wrap text-sm text-muted">{coverLetter}</p> : null}
    </aside>
  );
}

export function ChatApp() {
  const [ready, setReady] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [threadId, setThreadId] = useState<string>("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [resumeId, setResumeId] = useState("");
  const [svg, setSvg] = useState("");
  const [applyUrl, setApplyUrl] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [gates, setGates] = useState<Gate[]>([]);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        setProfileName(data.profile?.contact?.fullName ?? "");
        setReady(true);
      })
      .catch(() => setReady(true));
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [bubbles, busy]);

  async function loadPreview(id: string) {
    const preview = await fetch(`/api/resumes/${id}/preview`);
    const data = await preview.json();
    if (preview.ok) setSvg(data.svg ?? "");
  }

  async function loadSampleProfile() {
    setError("");
    const samples = await fetch("/api/samples").then((res) => res.json());
    const profile = samples.profiles?.fresher?.profile;
    const saved = await fetch("/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profile }),
    });
    if (!saved.ok) {
      setError("Could not save the sample profile.");
      return;
    }
    setProfileName(profile.contact.fullName);
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setError("");
    setInput("");
    nextId.current += 1;
    const userBubble: Bubble = { id: `u_${nextId.current}`, role: "user", text: message, tools: [], artifacts: [] };
    nextId.current += 1;
    const assistantId = `a_${nextId.current}`;
    setBubbles((current) => [
      ...current,
      userBubble,
      { id: assistantId, role: "assistant", text: "", tools: [], artifacts: [] },
    ]);

    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ threadId: threadId || undefined, message }),
    });
    if (!response.ok || !response.body) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      setError(payload.error ?? "Chat failed.");
      setBusy(false);
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split("\n\n");
      buffer = chunks.pop() ?? "";
      for (const chunk of chunks) {
        const line = chunk.split("\n").find((item) => item.startsWith("data: "));
        if (!line) continue;
        const event = JSON.parse(line.slice(6)) as ChatEvent;
        if (event.type === "done") setThreadId(event.threadId);
        if (event.type === "error") setError(event.error);
        setBubbles((current) =>
          current.map((bubble) => {
            if (bubble.id !== assistantId) return bubble;
            if (event.type === "text") return { ...bubble, text: bubble.text + event.text };
            if (event.type === "tool") {
              const tools = bubble.tools.filter((tool) => tool.name !== event.name || tool.status === "done");
              return { ...bubble, tools: [...tools, event] };
            }
            if (event.type === "artifact") {
              const artifacts =
                event.artifact.kind === "jobs"
                  ? [...bubble.artifacts.filter((artifact) => artifact.kind !== "jobs"), event.artifact]
                  : [...bubble.artifacts, event.artifact];
              return { ...bubble, artifacts };
            }
            return bubble;
          }),
        );
        if (event.type === "artifact" && event.artifact.kind === "resume") {
          setResumeId(event.artifact.resumeId);
          setApplyUrl(event.artifact.applyUrl);
          setGates(event.artifact.gates ?? []);
          setCoverLetter(event.artifact.coverLetter ?? "");
          setPdfUrl(`/api/resumes/${event.artifact.resumeId}/pdf`);
          await loadPreview(event.artifact.resumeId);
        }
        if (event.type === "artifact" && event.artifact.kind === "pdf") {
          setPdfUrl(event.artifact.url);
        }
        if (event.type === "artifact" && event.artifact.kind === "cover_letter") {
          setCoverLetter(event.artifact.text);
        }
      }
    }
    setBusy(false);
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
      <section className="os-card flex min-h-[72vh] flex-col">
        <div className="border-b border-line px-4 py-3">
          <p className="text-sm font-semibold text-accent">OneSheet agent</p>
          <h1 className="text-xl font-semibold">Ask for jobs, or paste a role.</h1>
          <p className="mt-1 text-sm text-muted">
            Search public boards, rank them against your stored profile, and tailor a one-page resume. You apply yourself.
          </p>
        </div>

        {!ready ? (
          <div className="px-4 pt-4">
            <PageSkeleton rows={2} />
          </div>
        ) : null}
        {ready && !profileName ? (
          <div className="mx-4 mt-4 rounded-lg border border-line bg-accent-soft p-4 text-sm">
            <p className="font-semibold">Set up your profile once.</p>
            <p className="mt-1 text-muted">
              Connect GitHub, Notion, Drive, Slack, a profile export, a resume, or a portfolio. Then review the facts.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/sources" className="os-btn">
                Connect sources
              </Link>
              <Link href="/review" className="os-btn-secondary">
                Review facts
              </Link>
              <button type="button" onClick={loadSampleProfile} className="os-btn-secondary">
                Load sample profile
              </button>
            </div>
          </div>
        ) : null}

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {bubbles.length === 0 ? (
            <div className="flex flex-wrap gap-2">
              {PROMPTS.map((prompt) => (
                <button key={prompt} type="button" onClick={() => send(prompt)} className="os-btn-secondary">
                  {prompt}
                </button>
              ))}
            </div>
          ) : null}
          {bubbles.map((bubble) => (
            <div key={bubble.id} className={bubble.role === "user" ? "ml-8 text-right" : "mr-4"}>
              <div
                className={`inline-block max-w-full rounded-lg px-4 py-3 text-left text-sm ${
                  bubble.role === "user" ? "bg-accent text-[var(--on-accent)]" : "bg-paper"
                }`}
              >
                {bubble.tools.length ? (
                  <ul className="mb-2 space-y-1 text-xs text-muted">
                    {bubble.tools.map((tool, index) => (
                      <li key={`${tool.name}-${index}`}>
                        {tool.status === "start" ? "Working" : tool.status === "error" ? "Failed" : "Done"}: {tool.label}
                        {tool.detail ? ` ${tool.detail}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {bubble.text ? <p className="whitespace-pre-wrap">{bubble.text}</p> : null}
                {bubble.artifacts.map((artifact, index) =>
                  artifact.kind === "jobs" ? (
                    <div key={index} className="mt-3 grid gap-2">
                      {artifact.jobs.map((job) => (
                        <article key={job.id} className="rounded-lg border border-line bg-card p-3 text-ink">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h2 className="font-medium">{job.title}</h2>
                              <p className="text-xs text-muted">
                                {job.company} · {job.location}
                                {job.remote ? " · Remote" : ""}
                              </p>
                            </div>
                            <span className="text-sm font-semibold text-accent">{job.matchScore}%</span>
                          </div>
                          <p className="mt-2 text-xs text-muted">{job.why}</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <a className="os-btn" href={job.url} target="_blank" rel="noreferrer">
                              Apply
                            </a>
                            <button
                              type="button"
                              className="os-btn-secondary"
                              onClick={() => send(`Tailor a resume for ${job.company} ${job.title}`)}
                            >
                              Tailor resume
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : null,
                )}
              </div>
            </div>
          ))}
          <div ref={bottom} />
        </div>

        <form
          className="border-t border-line p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
        >
          <label className="sr-only" htmlFor="chat-input">
            Message
          </label>
          <textarea
            id="chat-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={3}
            placeholder="Find me the best jobs, or paste a job link or description"
            className="os-input"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">{error || (busy ? "Working" : profileName ? `Profile: ${profileName}` : "")}</p>
            <button type="submit" disabled={busy} className="os-btn">
              Send
            </button>
          </div>
        </form>
      </section>

      <ResumePreview
        resumeId={resumeId}
        svg={svg}
        applyUrl={applyUrl}
        pdfUrl={pdfUrl}
        gates={gates}
        coverLetter={coverLetter}
      />
    </div>
  );
}
