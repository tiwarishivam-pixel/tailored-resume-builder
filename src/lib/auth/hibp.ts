import { createHash } from "node:crypto";

export async function isBreachedPassword(
  password: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  const response = await fetchImpl(`https://api.pwnedpasswords.com/range/${prefix}`, {
    headers: { "Add-Padding": "true", "User-Agent": "OneSheetResumeBot/1.0" },
  });
  if (!response.ok) {
    throw new Error("Could not check whether this password appears in a breach list.");
  }
  const body = await response.text();
  return body.split(/\r?\n/).some((line) => {
    const [hash] = line.split(":");
    return hash?.trim().toUpperCase() === suffix;
  });
}
