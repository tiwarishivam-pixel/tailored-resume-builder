"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { emptyProfile, newId, type Profile } from "@/lib/schema";

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile>(emptyProfile());
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => setProfile(data.profile ?? emptyProfile()))
      .catch(() => setError("Could not load profile."));
  }, []);

  async function save() {
    setStatus("Saving...");
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profile }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Save failed");
      setStatus("");
      return;
    }
    setProfile(data.profile);
    setStatus("Saved");
    setError("");
  }

  async function loadSample(key: string) {
    const res = await fetch("/api/samples");
    const data = await res.json();
    setProfile(data.profiles[key].profile);
    setStatus(`Loaded ${data.profiles[key].label}. Save to keep it.`);
  }

  async function upload(file: File) {
    setStatus("Reading resume...");
    const form = new FormData();
    form.set("file", file);
    const res = await fetch("/api/profile/upload", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Upload failed");
      setStatus("");
      return;
    }
    setProfile(data.profile);
    setStatus("Parsed. Review the fields, then save.");
    setError("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Master profile</h1>
          <p className="mt-1 text-sm text-muted">Review and edit verified facts. Import more sources from the Sources page.</p>
        </div>
        <button onClick={save} className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white">
          Save profile
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => loadSample("fresher")} className="rounded-full border border-line px-3 py-1.5 text-sm">
          Fresher sample
        </button>
        <button onClick={() => loadSample("experienced")} className="rounded-full border border-line px-3 py-1.5 text-sm">
          Engineer sample
        </button>
        <button onClick={() => loadSample("marketing")} className="rounded-full border border-line px-3 py-1.5 text-sm">
          Marketing sample
        </button>
        <Link href="/sources" className="rounded-full border border-line px-3 py-1.5 text-sm">
          Import sources
        </Link>
        <label className="rounded-full border border-line px-3 py-1.5 text-sm">
          Upload PDF or DOCX
          <input
            type="file"
            accept=".pdf,.docx"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
            }}
          />
        </label>
      </div>
      {status ? <p className="text-sm text-accent">{status}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <section className="grid gap-3 rounded-2xl border border-line bg-card p-5 md:grid-cols-2">
        {(
          [
            ["fullName", "Full name"],
            ["email", "Email"],
            ["phone", "Phone"],
            ["location", "Location"],
            ["linkedin", "LinkedIn"],
            ["github", "GitHub"],
            ["portfolio", "Portfolio"],
            ["website", "Website"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="text-sm">
            {label}
            <input
              className="mt-1 w-full rounded-lg border border-line px-3 py-2"
              value={profile.contact[key]}
              onChange={(event) =>
                setProfile({ ...profile, contact: { ...profile.contact, [key]: event.target.value } })
              }
            />
          </label>
        ))}
        <label className="text-sm md:col-span-2">
          Summary
          <textarea
            className="mt-1 min-h-24 w-full rounded-lg border border-line px-3 py-2"
            value={profile.summary}
            onChange={(event) => setProfile({ ...profile, summary: event.target.value })}
          />
        </label>
      </section>

      <ListEditor
        title="Experience"
        items={profile.experience}
        onChange={(experience) => setProfile({ ...profile, experience })}
        blank={() => ({
          id: newId("exp"),
          company: "",
          title: "",
          location: "",
          start: "",
          end: "",
          bullets: [""],
        })}
        render={(item, update) => (
          <div className="grid gap-2 md:grid-cols-2">
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Title" value={item.title} onChange={(e) => update({ ...item, title: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Company" value={item.company} onChange={(e) => update({ ...item, company: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Start" value={item.start} onChange={(e) => update({ ...item, start: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="End" value={item.end} onChange={(e) => update({ ...item, end: e.target.value })} />
            <textarea className="min-h-24 rounded-lg border border-line px-3 py-2 md:col-span-2" value={item.bullets.join("\n")} onChange={(e) => update({ ...item, bullets: e.target.value.split("\n") })} />
          </div>
        )}
      />

      <ListEditor
        title="Education"
        items={profile.education}
        onChange={(education) => setProfile({ ...profile, education })}
        blank={() => ({
          id: newId("edu"),
          school: "",
          degree: "",
          field: "",
          start: "",
          end: "",
          gpa: "",
          location: "",
          highlights: [],
        })}
        render={(item, update) => (
          <div className="grid gap-2 md:grid-cols-2">
            <input className="rounded-lg border border-line px-3 py-2" placeholder="School" value={item.school} onChange={(e) => update({ ...item, school: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Degree" value={item.degree} onChange={(e) => update({ ...item, degree: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Field" value={item.field} onChange={(e) => update({ ...item, field: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="GPA" value={item.gpa} onChange={(e) => update({ ...item, gpa: e.target.value })} />
          </div>
        )}
      />

      <ListEditor
        title="Projects"
        items={profile.projects}
        onChange={(projects) => setProfile({ ...profile, projects })}
        blank={() => ({
          id: newId("proj"),
          name: "",
          role: "",
          start: "",
          end: "",
          url: "",
          tech: [],
          bullets: [""],
        })}
        render={(item, update) => (
          <div className="grid gap-2">
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Project name" value={item.name} onChange={(e) => update({ ...item, name: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Tech, comma separated" value={item.tech.join(", ")} onChange={(e) => update({ ...item, tech: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} />
            <textarea className="min-h-20 rounded-lg border border-line px-3 py-2" value={item.bullets.join("\n")} onChange={(e) => update({ ...item, bullets: e.target.value.split("\n") })} />
          </div>
        )}
      />

      <ListEditor
        title="Skills"
        items={profile.skills}
        onChange={(skills) => setProfile({ ...profile, skills })}
        blank={() => ({ id: newId("sk"), category: "", items: [] })}
        render={(item, update) => (
          <div className="grid gap-2 md:grid-cols-2">
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Category" value={item.category} onChange={(e) => update({ ...item, category: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Skills, comma separated" value={item.items.join(", ")} onChange={(e) => update({ ...item, items: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} />
          </div>
        )}
      />

      <ListEditor
        title="Achievements"
        items={profile.achievements}
        onChange={(achievements) => setProfile({ ...profile, achievements })}
        blank={() => ({ id: newId("ach"), title: "", date: "", description: "" })}
        render={(item, update) => (
          <div className="grid gap-2">
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Title" value={item.title} onChange={(e) => update({ ...item, title: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Date" value={item.date} onChange={(e) => update({ ...item, date: e.target.value })} />
            <textarea className="min-h-20 rounded-lg border border-line px-3 py-2" value={item.description} onChange={(e) => update({ ...item, description: e.target.value })} />
          </div>
        )}
      />

      <ListEditor
        title="Certifications"
        items={profile.certifications}
        onChange={(certifications) => setProfile({ ...profile, certifications })}
        blank={() => ({ id: newId("cert"), name: "", issuer: "", date: "" })}
        render={(item, update) => (
          <div className="grid gap-2 md:grid-cols-3">
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Name" value={item.name} onChange={(e) => update({ ...item, name: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Issuer" value={item.issuer} onChange={(e) => update({ ...item, issuer: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Date" value={item.date} onChange={(e) => update({ ...item, date: e.target.value })} />
          </div>
        )}
      />

      <ListEditor
        title="Extras"
        items={profile.extras}
        onChange={(extras) => setProfile({ ...profile, extras })}
        blank={() => ({ id: newId("ex"), label: "", items: [] })}
        render={(item, update) => (
          <div className="grid gap-2 md:grid-cols-2">
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Label" value={item.label} onChange={(e) => update({ ...item, label: e.target.value })} />
            <input className="rounded-lg border border-line px-3 py-2" placeholder="Items, comma separated" value={item.items.join(", ")} onChange={(e) => update({ ...item, items: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} />
          </div>
        )}
      />
    </div>
  );
}

function ListEditor<T extends { id: string }>({
  title,
  items,
  onChange,
  blank,
  render,
}: {
  title: string;
  items: T[];
  onChange: (items: T[]) => void;
  blank: () => T;
  render: (item: T, update: (item: T) => void) => React.ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <button className="text-sm text-accent" onClick={() => onChange([...items, blank()])}>
          Add
        </button>
      </div>
      {items.map((item, index) => (
        <div key={item.id} className="rounded-xl border border-line p-3">
          {render(item, (next) => onChange(items.map((row, i) => (i === index ? next : row))))}
          <button className="mt-2 text-xs text-muted" onClick={() => onChange(items.filter((_, i) => i !== index))}>
            Remove
          </button>
        </div>
      ))}
    </section>
  );
}
