"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  nextThemePreference,
  parseThemePreference,
  resolveTheme,
  THEME_KEY,
  type ThemePreference,
} from "@/lib/theme";

function applyPreference(preference: ThemePreference) {
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = resolveTheme(preference, systemDark);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themePref = preference;
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener("onesheet-theme", onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener("onesheet-theme", onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function readPreference(): ThemePreference {
  return parseThemePreference(window.localStorage.getItem(THEME_KEY));
}

export function setThemePreference(preference: ThemePreference) {
  window.localStorage.setItem(THEME_KEY, preference);
  applyPreference(preference);
  window.dispatchEvent(new Event("onesheet-theme"));
}

export function useThemePreference() {
  const preference = useSyncExternalStore(subscribe, readPreference, () => "system" as ThemePreference);

  useEffect(() => {
    applyPreference(readPreference());
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readPreference() === "system") applyPreference("system");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preference]);

  return preference;
}

export function ThemeToggle() {
  const preference = useThemePreference();

  function cycle() {
    setThemePreference(nextThemePreference(preference));
  }

  const label = preference === "system" ? "Theme: System" : preference === "light" ? "Theme: Light" : "Theme: Dark";

  return (
    <button type="button" onClick={cycle} className="os-btn-secondary px-3 py-1 text-xs" aria-label={label}>
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">{preference === "system" ? "Auto" : preference === "light" ? "Light" : "Dark"}</span>
    </button>
  );
}

export function ThemePreferenceControl() {
  const preference = useThemePreference();
  const options: Array<{ id: ThemePreference; label: string }> = [
    { id: "system", label: "System" },
    { id: "light", label: "Light" },
    { id: "dark", label: "Dark" },
  ];

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Theme">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={preference === option.id ? "os-btn" : "os-btn-secondary"}
          aria-pressed={preference === option.id}
          onClick={() => setThemePreference(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
