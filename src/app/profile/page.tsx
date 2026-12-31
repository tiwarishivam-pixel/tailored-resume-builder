"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { emptyProfile, newId, type Profile } from "@/lib/schema";
import { StudentBoost } from "@/components/student-boost";
import { FirstRunHint } from "@/components/empty-state";

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile>(emptyProfile());
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => setProfile(data.profile ?? emptyProfile()))
      .catch(() => setError("Could not load profile."))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    setStatus("Saving");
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
    setStatus("Reading resume");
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
    <div className="space-y-3">
      <StudentBoost onSaved={() => {
        fetch("/api/profile")
          .then((res) => res.json())
          .then((data) => setProfile(data.profile ?? emptyProfile()))
          .catch(() => undefined);
      }} />
      <PageHeader
        title="Profile"
        description="Review and edit verified facts. Import more sources from the Sources page."
        actions={
          <button onClick={save} className="os-btn">
            Save profile
          </button>
        }
      />
      <section className="os-card flex flex-wrap gap-2 p-4">
        <button onClick={() => loadSample("fresher")} className="os-btn-secondary">
          Fresher sample
        </button>
        <button onClick={() => loadSample("experienced")} className="os-btn-secondary">
          Engineer sample
        </button>
        <button onClick={() => loadSample("marketing")} className="os-btn-secondary">
          Marketing sample
        </button>
        <Link href="/sources" className="os-btn-secondary">
          Import sources
        </Link>
        <label className="os-btn-secondary cursor-pointer">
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
      </section>
      {!loading && !profile.contact.fullName ? (
        <FirstRunHint>Add your name and a few projects, or load a sample, before you tailor a resume.</FirstRunHint>
      ) : null}
      {status ? <p className="text-sm text-accent">{status}</p> : null}
      {error ? <p className="text-sm danger-text">{error}</p> : null}

      {loading ? (
        <section className="os-card space-y-2 p-4">
          <div className="skeleton h-4 w-40" />
          <div className="skeleton h-24 w-full" />
        </section>
      ) : null}

      <section className="os-card grid gap-3 p-4 md:grid-cols-2">
        {(
          [
            ["fullName", "Full name"],
            ["email", "Email"],
            ["phone", "Phone"],
            ["location", "Location"],
            ["linkedin", "Profile URL"],
            ["github", "GitHub"],
            ["portfolio", "Portfolio"],
            ["website", "Website"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="text-sm">
            {label}
            <input
              className="os-input mt-1"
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
            className="os-input mt-1 min-h-24"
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
            <input className="os-input" placeholder="Title" value={item.title} onChange={(e) => update({ ...item, title: e.target.value })} />
            <input className="os-input" placeholder="Company" value={item.company} onChange={(e) => update({ ...item, company: e.target.value })} />
            <input className="os-input" placeholder="Start" value={item.start} onChange={(e) => update({ ...item, start: e.target.value })} />
            <input className="os-input" placeholder="End" value={item.end} onChange={(e) => update({ ...item, end: e.target.value })} />
            <textarea className="os-input min-h-24 md:col-span-2" value={item.bullets.join("\n")} onChange={(e) => update({ ...item, bullets: e.target.value.split("\n") })} />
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
            <input className="os-input" placeholder="School" value={item.school} onChange={(e) => update({ ...item, school: e.target.value })} />
            <input className="os-input" placeholder="Degree" value={item.degree} onChange={(e) => update({ ...item, degree: e.target.value })} />
            <input className="os-input" placeholder="Field" value={item.field} onChange={(e) => update({ ...item, field: e.target.value })} />
            <input className="os-input" placeholder="GPA" value={item.gpa} onChange={(e) => update({ ...item, gpa: e.target.value })} />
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
            <input className="os-input" placeholder="Project name" value={item.name} onChange={(e) => update({ ...item, name: e.target.value })} />
            <input className="os-input" placeholder="Tech, comma separated" value={item.tech.join(", ")} onChange={(e) => update({ ...item, tech: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} />
            <textarea className="os-input min-h-20" value={item.bullets.join("\n")} onChange={(e) => update({ ...item, bullets: e.target.value.split("\n") })} />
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
            <input className="os-input" placeholder="Category" value={item.category} onChange={(e) => update({ ...item, category: e.target.value })} />
            <input className="os-input" placeholder="Skills, comma separated" value={item.items.join(", ")} onChange={(e) => update({ ...item, items: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} />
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
            <input className="os-input" placeholder="Title" value={item.title} onChange={(e) => update({ ...item, title: e.target.value })} />
            <input className="os-input" placeholder="Date" value={item.date} onChange={(e) => update({ ...item, date: e.target.value })} />
            <textarea className="os-input min-h-20" value={item.description} onChange={(e) => update({ ...item, description: e.target.value })} />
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
            <input className="os-input" placeholder="Name" value={item.name} onChange={(e) => update({ ...item, name: e.target.value })} />
            <input className="os-input" placeholder="Issuer" value={item.issuer} onChange={(e) => update({ ...item, issuer: e.target.value })} />
            <input className="os-input" placeholder="Date" value={item.date} onChange={(e) => update({ ...item, date: e.target.value })} />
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
            <input className="os-input" placeholder="Label" value={item.label} onChange={(e) => update({ ...item, label: e.target.value })} />
            <input className="os-input" placeholder="Items, comma separated" value={item.items.join(", ")} onChange={(e) => update({ ...item, items: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} />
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
    <section className="os-card space-y-3 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <button className="text-sm font-semibold text-accent" onClick={() => onChange([...items, blank()])}>
          Add
        </button>
      </div>
      {items.map((item, index) => (
        <div key={item.id} className="rounded-lg border border-line p-3">
          {render(item, (next) => onChange(items.map((row, i) => (i === index ? next : row))))}
          <button className="mt-2 text-xs text-muted" onClick={() => onChange(items.filter((_, i) => i !== index))}>
            Remove
          </button>
        </div>
      ))}
    </section>
  );
}
