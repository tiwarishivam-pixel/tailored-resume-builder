"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { profileStrength } from "@/lib/profile-strength";
import { emptyProfile, type Profile } from "@/lib/schema";
import {
  ChatIcon,
  HomeIcon,
  JobsIcon,
  ProfileIcon,
  ResumeIcon,
  SettingsIcon,
} from "./icons";
import { ThemeToggle } from "./theme-toggle";
import { isBarePath } from "@/lib/public-paths";

const LINKS = [
  { href: "/home", label: "Home", icon: HomeIcon },
  { href: "/chat", label: "Chat", icon: ChatIcon },
  { href: "/jobs", label: "Jobs", icon: JobsIcon },
  { href: "/applications", label: "Tracker", icon: ResumeIcon },
  { href: "/history", label: "Resumes", icon: ResumeIcon },
  { href: "/interview", label: "Interview", icon: ChatIcon },
  { href: "/profile", label: "Profile", icon: ProfileIcon },
];

const MOBILE_LINKS = [
  { href: "/chat", label: "Chat", icon: ChatIcon },
  { href: "/jobs", label: "Jobs", icon: JobsIcon },
  { href: "/history", label: "Resumes", icon: ResumeIcon },
  { href: "/applications", label: "Tracker", icon: ResumeIcon },
];

type JobTip = { id: string; title: string; company: string; matchScore: number };

function isActive(pathname: string, href: string) {
  if (href === "/home") return pathname === "/home";
  if (href === "/history") return pathname.startsWith("/history") || pathname.startsWith("/r/") || pathname.startsWith("/new") || pathname.startsWith("/versions") || pathname.startsWith("/ats");
  if (href === "/profile") return pathname.startsWith("/profile") || pathname.startsWith("/settings") || pathname.startsWith("/sources") || pathname.startsWith("/alerts") || pathname.startsWith("/start");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mode, setMode] = useState("");
  const [profile, setProfile] = useState<Profile>(emptyProfile());
  const [loaded, setLoaded] = useState(false);
  const [jobs, setJobs] = useState<JobTip[]>([]);

  useEffect(() => {
    fetch("/api/me")
      .then(async (res) => {
        const data = await res.json();
        if (res.status === 401 && data.twoFactor) {
          router.push("/signin/2fa");
          return;
        }
        setMode(data.llmMode ?? "");
      })
      .catch(() => undefined);
    fetch("/api/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fresher: true }),
    })
      .then((res) => res.json())
      .then((data) => setJobs((data.jobs ?? []).slice(0, 4)))
      .catch(() => undefined);
  }, [router]);

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => setProfile(data.profile ?? emptyProfile()))
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, [pathname]);

  const strength = useMemo(() => profileStrength(profile), [profile]);
  const initials = (profile.contact.fullName || "You")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const headline = profile.summary || profile.contact.location || "Complete your profile to improve job matches.";
  const hideDefaultRail = pathname.startsWith("/jobs") || pathname.startsWith("/r/") || pathname.startsWith("/chat") || pathname.startsWith("/applications");
  const wideBoard = pathname.startsWith("/applications");
  const bare = isBarePath(pathname);

  if (bare) {
    return <div className="min-h-screen bg-[var(--paper)]">{children}</div>;
  }

  return (
    <div className="min-h-screen pb-24 md:pb-0">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <header className="sticky top-0 z-30 border-b border-line bg-[var(--nav)]">
          <div className="mx-auto flex max-w-[1128px] items-center gap-3 px-3 py-1.5">
            <Link href="/home" className="flex items-center gap-2 pr-2">
              <span className="flex h-8 w-8 items-center justify-center rounded bg-accent text-sm font-bold text-[var(--on-accent)]">
                OS
              </span>
              <span className="hidden text-lg font-semibold text-accent sm:inline">OneSheet</span>
            </Link>
            <nav className="hidden flex-1 items-stretch justify-center gap-1 md:flex" aria-label="Primary">
              {LINKS.map((link) => {
                const active = isActive(pathname, link.href);
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex min-w-[68px] flex-col items-center justify-center px-2 py-1 text-[11px] ${
                      active ? "border-b-2 border-ink text-ink" : "text-muted hover:text-ink"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <ThemeToggle />
              <Link href="/alerts" className="text-sm font-semibold text-accent">
                Alerts
              </Link>
              <Link href="/settings" className="text-muted hover:text-ink" aria-label="Settings">
                <SettingsIcon className="h-5 w-5" />
              </Link>
              <button
                type="button"
                className="text-sm text-muted"
                onClick={() => {
                  void fetch("/api/account/logout", { method: "POST" }).then(() => {
                    router.push("/signin");
                  });
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        {mode === "demo" ? (
          <div className="border-b border-line bg-accent-soft px-4 py-2 text-center text-sm text-accent">
            Demo mode is on. Sample model responses and mock connectors are used until an Anthropic key is added.
          </div>
        ) : null}

        <div
          className={`mx-auto grid gap-4 px-3 py-4 ${
            wideBoard
              ? "max-w-[1280px] lg:grid-cols-1"
              : hideDefaultRail
                ? "max-w-[1128px] lg:grid-cols-[225px_minmax(0,1fr)]"
                : "max-w-[1128px] lg:grid-cols-[225px_minmax(0,1fr)_300px]"
          }`}
        >
          <aside className={wideBoard ? "hidden" : "hidden lg:block"}>
            <div className="os-card overflow-hidden">
              <div className="h-14 bg-accent-soft" />
              <div className="-mt-8 px-4 pb-4">
                {!loaded ? (
                  <div className="space-y-2">
                    <div className="skeleton h-16 w-16 rounded-full" />
                    <div className="skeleton h-4 w-32" />
                    <div className="skeleton h-3 w-40" />
                  </div>
                ) : (
                  <>
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[var(--card)] bg-accent text-lg font-semibold text-[var(--on-accent)]">
                      {initials || "OS"}
                    </div>
                    <Link href="/profile" className="mt-2 block font-semibold">
                      {profile.contact.fullName || "Add your name"}
                    </Link>
                    <p className="mt-1 line-clamp-3 text-xs text-muted">{headline}</p>
                    <div className="mt-3">
                      <div className="flex items-center justify-between text-xs">
                        <span>Profile strength</span>
                        <span className="font-semibold">{strength.score}%</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-accent-soft">
                        <div className="h-full bg-accent" style={{ width: `${strength.score}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-muted">{strength.label}</p>
                    </div>
                    <div className="mt-3 flex flex-col gap-1 text-xs">
                      <Link href="/review" className="font-semibold text-accent">
                        Review facts
                      </Link>
                      <Link href="/new" className="font-semibold text-accent">
                        Tailor a resume
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>
          </aside>

          <main id="main" className="min-w-0" tabIndex={-1}>
            {children}
          </main>

          {hideDefaultRail ? null : (
            <aside className="hidden lg:block">
              <div className="space-y-3">
                <section className="os-card p-4">
                  <h2 className="text-sm font-semibold">Suggested jobs</h2>
                  <div className="mt-3 space-y-3">
                    {jobs.length === 0 ? <div className="skeleton h-16 w-full" /> : null}
                    {jobs.map((job) => (
                      <Link key={job.id} href="/jobs" className="block">
                        <div className="text-sm font-semibold">{job.title}</div>
                        <div className="text-xs text-muted">
                          {job.company} · {job.matchScore}% match
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
                <section className="os-card p-4">
                  <h2 className="text-sm font-semibold">Tips</h2>
                  <ul className="mt-2 space-y-2 text-xs text-muted">
                    <li>Review imported facts once before you tailor a resume.</li>
                    <li>Apply opens the original job page. You submit the application yourself.</li>
                    <li>Missing keywords are suggestions only. They are never added as claims.</li>
                  </ul>
                </section>
              </div>
            </aside>
          )}
        </div>

        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[var(--nav)] md:hidden" aria-label="Mobile">
          <div className="grid grid-cols-4">
            {MOBILE_LINKS.map((link) => {
              const active = isActive(pathname, link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex min-h-12 flex-col items-center justify-center px-2 py-2 text-xs ${active ? "text-ink" : "text-muted"}`}
                >
                  <Icon className="h-6 w-6" />
                  {link.label}
                </Link>
              );
            })}
          </div>
        </nav>
    </div>
  );
}
