import mammoth from "mammoth";
import { extractText } from "unpdf";

const MAX_BYTES = 5 * 1024 * 1024;

export async function extractResumeText(file: File): Promise<string> {
  if (file.size > MAX_BYTES) {
    throw new Error("File is larger than 5 MB.");
  }
  const name = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  const pdfMagic = buffer.subarray(0, 5).toString("utf8") === "%PDF-";
  const zipMagic = buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b;
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    if (!pdfMagic) throw new Error("That file is not a PDF.");
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join("\n") : String(result.text ?? "");
    if (!text.trim()) throw new Error("Could not read text from that PDF.");
    return text;
  }
  if (
    name.endsWith(".docx") ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    if (!zipMagic) throw new Error("That file is not a DOCX.");
    const result = await mammoth.extractRawText({ buffer });
    if (!result.value.trim()) throw new Error("Could not read text from that DOCX.");
    return result.value;
  }
  throw new Error("Upload a PDF or DOCX resume.");
}
