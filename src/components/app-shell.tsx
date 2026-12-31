"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "/", label: "Chat" },
  { href: "/profile", label: "Profile" },
  { href: "/sources", label: "Sources" },
  { href: "/review", label: "Review" },
  { href: "/new", label: "Tailor" },
  { href: "/templates", label: "Templates" },
  { href: "/history", label: "History" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mode, setMode] = useState<string>("");
  const [name, setName] = useState("");

  useEffect(() => {
    fetch("/api/me")
      .then((res) => res.json())
      .then((data) => {
        setMode(data.llmMode ?? "");
        setName(data.viewer?.name ?? "");
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="text-lg font-semibold tracking-tight text-accent">
            OneSheet
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3 py-1.5 ${
                  pathname === link.href ? "bg-accent text-white" : "text-muted hover:bg-accent-soft"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="hidden text-right text-xs text-muted sm:block">
            <div>{name || "Signed in"}</div>
            <div>{mode === "demo" ? "Demo mode" : mode === "live" ? "Live model" : ""}</div>
          </div>
        </div>
      </header>
      {mode === "demo" ? (
        <div className="border-b border-line bg-accent-soft px-4 py-2 text-center text-sm text-accent">
          Demo mode is on. Sample model responses and mock connectors are used until an Anthropic key is added.
        </div>
      ) : null}
      <main className={`mx-auto px-4 ${pathname === "/" ? "max-w-7xl py-4" : "max-w-6xl py-8"}`}>{children}</main>
    </div>
  );
}
