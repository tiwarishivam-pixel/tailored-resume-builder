import type { Metadata } from "next";
import { headers } from "next/headers";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "OneSheet",
  description: "Job-description tailored, one-page, ATS-friendly resumes.",
};

const themeScript = `
(function () {
  try {
    var stored = localStorage.getItem("onesheet-theme");
    var preference = stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
    var dark = preference === "dark" || (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.dataset.themePref = preference;
  } catch (e) {
    document.documentElement.dataset.theme = "light";
  }
})();
`;

const csrfScript = `
(function () {
  var orig = window.fetch;
  window.fetch = function (input, init) {
    init = init ? Object.assign({}, init) : {};
    var method = String(init.method || (input && input.method) || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      var match = document.cookie.split("; ").find(function (row) { return row.indexOf("onesheet_csrf=") === 0; });
      var token = match ? decodeURIComponent(match.split("=").slice(1).join("=")) : "";
      var headers = new Headers(init.headers || (input && input.headers) || undefined);
      if (token && !headers.has("x-csrf-token")) headers.set("x-csrf-token", token);
      init.headers = headers;
    }
    return orig.call(this, input, init);
  };
})();
`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: csrfScript }} />
      </head>
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
