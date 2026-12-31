const BLOCKED_SEARCH_HOSTS = ["linkedin.com", "naukri.com", "internshala.com"];

export function hostOf(raw: string): string {
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function isBlockedSearchHost(raw: string): boolean {
  const host = hostOf(raw);
  return BLOCKED_SEARCH_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

export function mentionsBlockedBoard(text: string): boolean {
  const lower = text.toLowerCase();
  return /\blinkedin\b|\bnaukri\b|\binternshala\b/.test(lower);
}
