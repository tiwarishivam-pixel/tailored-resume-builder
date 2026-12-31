"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { FirstRunHint } from "@/components/empty-state";

type PickerItem = { id: string; title: string };

export default function SourcesRoute() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading sources</p>}>
      <SourcesPage />
    </Suspense>
  );
}

function SourcesPage() {
  const router = useRouter();
  const search = useSearchParams();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [website, setWebsite] = useState("");
  const [publicKind, setPublicKind] = useState("leetcode");
  const [handle, setHandle] = useState("");
  const [notionPages, setNotionPages] = useState<PickerItem[]>([]);
  const [driveFiles, setDriveFiles] = useState<PickerItem[]>([]);
  const [slackChannels, setSlackChannels] = useState<PickerItem[]>([]);
  const [selectedNotion, setSelectedNotion] = useState<string[]>([]);
  const [selectedDrive, setSelectedDrive] = useState<string[]>([]);
  const [selectedSlack, setSelectedSlack] = useState<string[]>([]);
  const [slackConsent, setSlackConsent] = useState(false);
  const [slackOn, setSlackOn] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(search.toString());
    const jobs: Array<Promise<void>> = [];
    async function loadPicker(kind: "notion" | "drive" | "slack") {
      const path =
        kind === "notion"
          ? "/api/connectors/notion/pages"
          : kind === "drive"
            ? "/api/connectors/drive/files"
            : "/api/connectors/slack/channels";
      const res = await fetch(path);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not load items.");
        return;
      }
      if (kind === "notion") setNotionPages(data.pages ?? []);
      if (kind === "drive") setDriveFiles(data.files ?? []);
      if (kind === "slack") {
        setSlackOn(true);
        setSlackChannels(data.channels ?? []);
      }
    }
    if (params.get("notion") === "demo" || params.get("notion") === "pick") jobs.push(loadPicker("notion"));
    if (params.get("drive") === "demo" || params.get("drive") === "pick") jobs.push(loadPicker("drive"));
    if (params.get("slack") === "demo" || params.get("slack") === "pick") jobs.push(loadPicker("slack"));
    void Promise.all(jobs);
  }, [search]);

  async function startOauth(path: string) {
    setError("");
    const res = await fetch(path);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not start connection.");
      return;
    }
    if (String(data.url).startsWith("http")) window.location.href = data.url;
    else router.push(data.url);
  }

  async function importJson(body: Record<string, unknown>) {
    setStatus("Importing");
    setError("");
    const res = await fetch("/api/ingest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setStatus("");
    if (!res.ok) {
      setError(data.error ?? "Import failed.");
      return;
    }
    router.push("/review");
  }

  async function importFile(connector: string, file: File) {
    setStatus("Reading file");
    setError("");
    const form = new FormData();
    form.set("connector", connector);
    form.set("file", file);
    const res = await fetch("/api/ingest", { method: "POST", body: form });
    const data = await res.json();
    setStatus("");
    if (!res.ok) {
      setError(data.error ?? "Import failed.");
      return;
    }
    router.push("/review");
  }

  async function importSelected(path: string, key: string, ids: string[]) {
    setStatus("Importing selected items");
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ [key]: ids }),
    });
    const data = await res.json();
    setStatus("");
    if (!res.ok) {
      setError(data.error ?? "Import failed.");
      return;
    }
    router.push("/review");
  }

  async function enableSlack() {
    const res = await fetch("/api/connectors/slack/start", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ consent: slackConsent }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Slack stayed off.");
      return;
    }
    if (String(data.url).startsWith("http")) window.location.href = data.url;
    else router.push(data.url);
  }

  async function disconnect(connector: string) {
    await fetch("/api/privacy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "disconnect", connector }),
    });
    setStatus(`Disconnected ${connector}.`);
  }

  async function deleteData() {
    await fetch("/api/privacy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "delete" }),
    });
    setStatus("Your profile, sources, and resume history were deleted.");
  }

  return (
    <div className="space-y-3">
      <PageHeader
        title="Import more"
        description="Optional connectors. Each one is read-only, asks for consent, and can be disconnected in one click. Quick Start is enough if you already have a resume."
      />
      <FirstRunHint>Connect only what you want. You can disconnect any source later without losing verified facts.</FirstRunHint>
      {status ? <p className="text-sm text-accent">{status}</p> : null}
      {error ? <p className="text-sm danger-text">{error}</p> : null}

      <section className="grid gap-4 md:grid-cols-2">
        <article className="os-card p-5">
          <h2 className="font-semibold">Resume upload</h2>
          <p className="mt-1 text-sm text-muted">PDF or DOCX. The file is parsed, then discarded after extraction.</p>
          <input
            className="mt-3 text-sm"
            type="file"
            accept=".pdf,.docx"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile("resume", file);
            }}
          />
        </article>

        <article className="os-card p-5">
          <h2 className="font-semibold">Profile export</h2>
          <p className="mt-1 text-sm text-muted">Upload a Save to PDF file or the official data-export ZIP. The site is not scraped.</p>
          <input
            className="mt-3 text-sm"
            type="file"
            accept=".pdf,.zip"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile("linkedin", file);
            }}
          />
        </article>

        <article className="os-card p-5">
          <h2 className="font-semibold">GitHub</h2>
          <p className="mt-1 text-sm text-muted">
            Read-only. We look at public repos, READMEs, languages, and topics. We cannot change your GitHub account. Disconnect removes the token.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="os-btn whitespace-nowrap" onClick={() => void startOauth("/api/connectors/github/start")}>
              Connect GitHub
            </button>
            <button className="os-btn-secondary" onClick={() => void importJson({ connector: "github" })}>
              Sync
            </button>
            <button className="text-sm text-muted" onClick={() => void disconnect("github")}>
              Disconnect
            </button>
          </div>
        </article>

        <article className="os-card p-5">
          <h2 className="font-semibold">Portfolio URL</h2>
          <input className="os-input mt-3" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" />
          <button className="os-btn-secondary mt-3" onClick={() => void importJson({ connector: "website", url: website })}>
            Fetch portfolio
          </button>
        </article>

        <article className="os-card p-5">
          <h2 className="font-semibold">Public profiles</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <select className="os-input max-w-40" value={publicKind} onChange={(e) => setPublicKind(e.target.value)}>
              {["leetcode", "kaggle", "devpost", "behance", "dribbble", "credly", "coursera"].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <input className="os-input max-w-48" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="username" />
            <button className="os-btn-secondary" onClick={() => void importJson({ connector: "public", kind: publicKind, handle })}>
              Import public page
            </button>
          </div>
        </article>

        <article className="os-card p-5">
          <h2 className="font-semibold">Notion</h2>
          <p className="mt-1 text-sm text-muted">
            Read-only. After you connect, you pick the pages to import. We cannot edit Notion. Disconnect removes the token.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="os-btn" onClick={() => void startOauth("/api/connectors/notion/start")}>
              Connect Notion
            </button>
            <button className="os-btn-secondary" onClick={() => void disconnect("notion")}>
              Disconnect
            </button>
          </div>
          <Picker items={notionPages} selected={selectedNotion} onChange={setSelectedNotion} />
          {notionPages.length ? (
            <button className="os-btn-secondary mt-3" onClick={() => void importSelected("/api/connectors/notion/pages", "pageIds", selectedNotion)}>
              Import selected pages
            </button>
          ) : null}
        </article>

        <article className="os-card p-5">
          <h2 className="font-semibold">Google Drive and Docs</h2>
          <p className="mt-1 text-sm text-muted">
            Read-only. You pick the files. Nothing else in Drive is read, and we cannot change your files. Disconnect removes the token.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="os-btn" onClick={() => void startOauth("/api/connectors/drive/start")}>
              Connect Drive
            </button>
            <button className="os-btn-secondary" onClick={() => void disconnect("drive")}>
              Disconnect
            </button>
          </div>
          <Picker items={driveFiles} selected={selectedDrive} onChange={setSelectedDrive} />
          {driveFiles.length ? (
            <button className="os-btn-secondary mt-3" onClick={() => void importSelected("/api/connectors/drive/files", "fileIds", selectedDrive)}>
              Import selected files
            </button>
          ) : null}
        </article>

        <article className="os-card p-5 md:col-span-2">
          <h2 className="font-semibold">Slack</h2>
          <p className="mt-1 text-sm text-muted">
            Off by default. Workspace chat can contain other people&apos;s private messages. Enable it only if you want your own Slack profile and channels you explicitly select.
          </p>
          <label className="mt-3 flex items-start gap-2 text-sm">
            <input type="checkbox" checked={slackConsent} onChange={(e) => setSlackConsent(e.target.checked)} />
            I consent to import my own Slack profile and only the channels I select. I understand this can include workplace messages.
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="os-btn-secondary" onClick={() => void enableSlack()}>
              Enable Slack
            </button>
            <button className="os-btn-secondary" onClick={() => void disconnect("slack")}>
              Disconnect
            </button>
          </div>
          {slackOn ? <Picker items={slackChannels} selected={selectedSlack} onChange={setSelectedSlack} /> : null}
          {slackChannels.length ? (
            <button className="os-btn-secondary mt-3" onClick={() => void importSelected("/api/connectors/slack/channels", "channelIds", selectedSlack)}>
              Import selected channels
            </button>
          ) : null}
        </article>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/review" className="os-btn">
          Review extracted facts
        </Link>
        <button className="os-btn-secondary" onClick={() => void deleteData()}>
          Delete my data
        </button>
      </div>
    </div>
  );
}

function Picker({
  items,
  selected,
  onChange,
}: {
  items: PickerItem[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  if (!items.length) return null;
  return (
    <div className="mt-3 space-y-2">
      {items.map((item) => (
        <label key={item.id} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={selected.includes(item.id)}
            onChange={() =>
              onChange(selected.includes(item.id) ? selected.filter((id) => id !== item.id) : [...selected, item.id])
            }
          />
          {item.title}
        </label>
      ))}
    </div>
  );
}
