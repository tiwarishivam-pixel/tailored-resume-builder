import { takeTryDownload } from "@/lib/try-sandbox";

type Params = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { token } = await params;
  const result = takeTryDownload(token);
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: result.status });
  }
  return new Response(new Uint8Array(result.pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${result.title.replace(/[^\w]+/g, "-")}-preview.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
