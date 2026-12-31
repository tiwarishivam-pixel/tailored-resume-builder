"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function PublicProfilePage() {
  const params = useParams<{ username: string }>();
  const [data, setData] = useState<{
    username: string;
    contactEmail: string;
    profile: {
      contact?: { fullName?: string; location?: string };
      summary?: string;
      projects?: Array<{ name: string; bullets: string[] }>;
    };
    resume: {
      title: string;
      company: string;
      tailored?: {
        summary?: string;
        experience?: Array<{ heading?: string; bullets?: Array<{ text?: string }> }>;
        projects?: Array<{ heading?: string; bullets?: Array<{ text?: string }> }>;
      };
    } | null;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/public/${params.username}`)
      .then((res) => res.json().then((payload) => ({ ok: res.ok, payload })))
      .then(({ ok, payload }) => {
        if (!ok) setError(payload.error ?? "Profile not found.");
        else setData(payload);
      })
      .catch(() => setError("Could not load that profile."));
  }, [params.username]);

  if (error) return <p className="p-6 text-sm">{error}</p>;
  if (!data) return <p className="p-6 text-sm text-muted">Loading profile</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-3 py-6">
      <section className="os-card p-5">
        <h1 className="text-2xl font-semibold">{data.profile.contact?.fullName || data.username}</h1>
        <p className="mt-1 text-sm text-muted">{data.profile.contact?.location}</p>
        {data.profile.summary ? <p className="mt-3 text-sm">{data.profile.summary}</p> : null}
        <a
          className="os-btn mt-4 inline-flex"
          href={data.contactEmail ? `mailto:${data.contactEmail}` : "#contact"}
        >
          Contact
        </a>
        {!data.contactEmail ? (
          <p id="contact" className="mt-2 text-sm text-muted">
            This profile does not show a public email.
          </p>
        ) : null}
      </section>
      <section className="os-card p-5">
        <h2 className="font-semibold">Projects</h2>
        {(data.profile.projects ?? []).length === 0 ? (
          <p className="mt-2 text-sm text-muted">No public projects on this profile yet.</p>
        ) : null}
        {(data.profile.projects ?? []).map((project) => (
          <div key={project.name} className="mt-3">
            <p className="font-semibold">{project.name}</p>
            <p className="text-sm text-muted">{project.bullets[0]}</p>
          </div>
        ))}
      </section>
      {data.resume ? (
        <section className="os-card p-5">
          <h2 className="font-semibold">Resume</h2>
          <p className="mt-2 text-sm">
            {data.resume.title} {data.resume.company ? `· ${data.resume.company}` : ""}
          </p>
          {data.resume.tailored?.summary ? <p className="mt-3 text-sm">{data.resume.tailored.summary}</p> : null}
          {(data.resume.tailored?.experience ?? []).map((item) => (
            <div key={item.heading} className="mt-3">
              <p className="text-sm font-semibold">{item.heading}</p>
              {(item.bullets ?? []).map((bullet) => (
                <p key={bullet.text} className="text-sm text-muted">
                  {bullet.text}
                </p>
              ))}
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
