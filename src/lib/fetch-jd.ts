import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_BYTES = 1_000_000;
const TIMEOUT_MS = 8000;

function isPrivateIp(ip: string): boolean {
  if (ip === "127.0.0.1" || ip === "::1" || ip === "0.0.0.0") return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("169.254.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  return false;
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter a valid job URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Job URL must start with http or https.");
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

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchJobDescription(rawUrl: string): Promise<{ url: string; text: string }> {
  const url = await assertPublicUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: controller.signal,
      headers: { "user-agent": "OneSheetResumeBot/1.0" },
    });
    if (response.status >= 300 && response.status < 400) {
      throw new Error("The job page redirected. Paste the job description instead.");
    }
    if (!response.ok) {
      throw new Error("Could not fetch that job page. Paste the description instead.");
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_BYTES) {
      throw new Error("That page is too large. Paste the job description instead.");
    }
    const text = htmlToText(buffer.toString("utf8"));
    if (text.length < 80) {
      throw new Error("Could not read a job description from that page. Paste it instead.");
    }
    return { url: url.toString(), text: text.slice(0, 20000) };
  } finally {
    clearTimeout(timer);
  }
}
