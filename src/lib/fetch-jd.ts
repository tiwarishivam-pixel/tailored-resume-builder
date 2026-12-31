import { fetchPublicText } from "./ingest/url-guard";

function htmlToText(html: string): string {
  return html
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchJobDescription(rawUrl: string): Promise<{ url: string; text: string }> {
  try {
    const page = await fetchPublicText(rawUrl, 1_000_000);
    const text = htmlToText(page.text);
    if (text.length < 80) {
      throw new Error("Could not read a job description from that page. Paste it instead.");
    }
    return { url: page.url, text: text.slice(0, 20000) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not fetch that job page.";
    if (message.includes("Paste")) throw error;
    throw new Error("Could not fetch that job page. Paste the description instead.");
  }
}
