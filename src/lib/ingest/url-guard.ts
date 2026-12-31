import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";

export type ResolvedAddress = { address: string; family: number };

export type PublicRequest = {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: AsyncIterable<Buffer>;
};

export type PublicFetchDeps = {
  lookup?: (hostname: string) => Promise<ResolvedAddress[]>;
  request?: (url: URL, pinned: ResolvedAddress, signal: AbortSignal) => Promise<PublicRequest>;
};

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((part) => Number(part));
  if (nums.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return null;
  return ((nums[0] << 24) >>> 0) + (nums[1] << 16) + (nums[2] << 8) + nums[3];
}

function inCidr(ip: number, base: string, bits: number): boolean {
  const baseInt = ipv4ToInt(base);
  if (baseInt == null) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ip & mask) === (baseInt & mask);
}

function mappedIpv4(ip: string): string | null {
  const dotted = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (dotted) return dotted[1];
  const hex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (!hex) return null;
  const high = Number.parseInt(hex[1], 16);
  const low = Number.parseInt(hex[2], 16);
  return `${(high >> 8) & 255}.${high & 255}.${(low >> 8) & 255}.${low & 255}`;
}

export function isPrivateIp(raw: string): boolean {
  const ip = raw.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const mapped = mappedIpv4(ip);
  if (mapped) return isPrivateIp(mapped);
  if (ip === "::1" || ip === "::") return true;
  if (ip.startsWith("fe80:") || ip.startsWith("fc") || ip.startsWith("fd")) return true;
  const v4 = ipv4ToInt(ip);
  if (v4 == null) return false;
  return (
    inCidr(v4, "127.0.0.0", 8) ||
    inCidr(v4, "0.0.0.0", 8) ||
    inCidr(v4, "10.0.0.0", 8) ||
    inCidr(v4, "172.16.0.0", 12) ||
    inCidr(v4, "192.168.0.0", 16) ||
    inCidr(v4, "169.254.0.0", 16) ||
    inCidr(v4, "100.64.0.0", 10)
  );
}

async function defaultLookup(hostname: string): Promise<ResolvedAddress[]> {
  const rows = await lookup(hostname, { all: true });
  return rows.map((row) => ({ address: row.address, family: row.family }));
}

export async function resolvePublicTarget(
  raw: string,
  deps: PublicFetchDeps = {},
): Promise<{ url: URL; pinned: ResolvedAddress }> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter a valid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("URL must start with http or https.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("That host is not allowed.");
  }
  const addresses = isIP(host)
    ? [{ address: host, family: isIP(host) }]
    : await (deps.lookup ?? defaultLookup)(host);
  if (!addresses.length || addresses.some((item) => isPrivateIp(item.address))) {
    throw new Error("That host is not allowed.");
  }
  return { url, pinned: addresses[0] };
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  return (await resolvePublicTarget(raw)).url;
}

function requestPinned(url: URL, pinned: ResolvedAddress, signal: AbortSignal): Promise<PublicRequest> {
  const lib = url.protocol === "https:" ? https : http;
  const port = url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80;
  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        host: pinned.address,
        servername: url.hostname,
        port,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers: {
          host: url.host,
          "user-agent": "OneSheetResumeBot/1.0",
          accept: "text/html,application/json,text/plain",
        },
      },
      (response) => {
        resolve({
          status: response.statusCode ?? 0,
          headers: response.headers,
          body: response,
        });
      },
    );
    req.on("error", reject);
    signal.addEventListener("abort", () => req.destroy(new Error("The request timed out.")), { once: true });
    req.end();
  });
}

async function readLimited(body: AsyncIterable<Buffer>, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of body) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > maxBytes) throw new Error("That page is too large.");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function htmlToText(rawText: string): string {
  return rawText
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchPublicText(
  raw: string,
  maxBytes = 800_000,
  deps: PublicFetchDeps = {},
): Promise<{ url: string; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    let current = raw;
    for (let hop = 0; hop <= 3; hop += 1) {
      const { url, pinned } = await resolvePublicTarget(current, deps);
      const response = await (deps.request ?? requestPinned)(url, pinned, controller.signal);
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.location;
        if (!location || hop === 3) throw new Error("That page redirected too many times. Paste the content instead.");
        current = new URL(Array.isArray(location) ? location[0] : location, url).toString();
        continue;
      }
      if (response.status < 200 || response.status >= 300) throw new Error("Could not fetch that page.");
      const buffer = await readLimited(response.body, maxBytes);
      return { url: url.toString(), text: htmlToText(buffer.toString("utf8")).slice(0, 20000) };
    }
    throw new Error("That page redirected too many times. Paste the content instead.");
  } finally {
    clearTimeout(timer);
  }
}
