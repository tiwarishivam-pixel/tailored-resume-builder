import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function isPrivateIp(ip: string): boolean {
  if (ip === "127.0.0.1" || ip === "::1" || ip === "0.0.0.0") return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("169.254.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  return false;
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter a valid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("URL must start with http or https.");
  }
  const host = url.hostname;
  if (host === "localhost" || host.endsWith(".local")) {
    throw new Error("That host is not allowed.");
  }
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((item) => item.address);
  if (addresses.some(isPrivateIp)) {
    throw new Error("That host is not allowed.");
  }
  return url;
}

export async function fetchPublicText(raw: string, maxBytes = 800_000): Promise<{ url: string; text: string }> {
  const url = await assertPublicUrl(raw);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: controller.signal,
      headers: { "user-agent": "OneSheetResumeBot/1.0", accept: "text/html,application/json,text/plain" },
    });
    if (response.status >= 300 && response.status < 400) {
      throw new Error("That page redirected. Paste the content instead.");
    }
    if (!response.ok) throw new Error("Could not fetch that page.");
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > maxBytes) throw new Error("That page is too large.");
    const rawText = buffer.toString("utf8");
    const text = rawText
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { url: url.toString(), text: text.slice(0, 20000) };
  } finally {
    clearTimeout(timer);
  }
}
