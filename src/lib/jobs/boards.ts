export type BoardRef = {
  source: "greenhouse" | "lever" | "ashby";
  token: string;
  company: string;
};

// Public job-board tokens. A board that 404s is skipped at search time.
export const PUBLIC_BOARDS: BoardRef[] = [
  { source: "greenhouse", token: "stripe", company: "Stripe" },
  { source: "greenhouse", token: "airbnb", company: "Airbnb" },
  { source: "greenhouse", token: "discord", company: "Discord" },
  { source: "greenhouse", token: "figma", company: "Figma" },
  { source: "greenhouse", token: "datadog", company: "Datadog" },
  { source: "greenhouse", token: "cloudflare", company: "Cloudflare" },
  { source: "greenhouse", token: "gitlab", company: "GitLab" },
  { source: "greenhouse", token: "mongodb", company: "MongoDB" },
  { source: "greenhouse", token: "dropbox", company: "Dropbox" },
  { source: "greenhouse", token: "duolingo", company: "Duolingo" },
  { source: "lever", token: "palantir", company: "Palantir" },
  { source: "lever", token: "spotify", company: "Spotify" },
  { source: "ashby", token: "linear", company: "Linear" },
  { source: "ashby", token: "ramp", company: "Ramp" },
  { source: "ashby", token: "notion", company: "Notion" },
  { source: "ashby", token: "vercel", company: "Vercel" },
];
