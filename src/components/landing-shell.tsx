"use client";

import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[var(--nav)]">
      <div className="mx-auto flex max-w-[1128px] items-center gap-3 px-4 py-2">
        <Link href="/" className="flex items-center gap-2" aria-label="OneSheet home">
          <span className="flex h-8 w-8 items-center justify-center rounded bg-accent text-sm font-bold text-[var(--on-accent)]">
            OS
          </span>
          <span className="text-lg font-semibold text-accent">OneSheet</span>
        </Link>
        <nav className="ml-auto flex items-center gap-2" aria-label="Landing">
          <ThemeToggle />
          <Link href="/try" className="hidden text-sm font-semibold text-accent sm:inline">
            Try it free
          </Link>
          <Link href="/signin" className="os-btn-secondary">
            Sign in
          </Link>
          <Link href="/signup" className="os-btn">
            Create account
          </Link>
        </nav>
      </div>
    </header>
  );
}
