import { requireViewer, privateJson } from "@/lib/auth";
import { isAdminEmail, listGenerationMetrics } from "@/lib/telemetry";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  if (!isAdminEmail(viewer.email)) {
    return privateJson({ error: "Admins only." }, 403);
  }
  const metrics = await listGenerationMetrics(100);
  const totals = metrics.reduce(
    (sum, row) => ({
      generations: sum.generations + 1,
      tokens: sum.tokens + row.tokensIn + row.tokensOut,
      repairs: sum.repairs + row.repairCount,
      failures: sum.failures + row.gateFailures.length,
    }),
    { generations: 0, tokens: 0, repairs: 0, failures: 0 },
  );
  return privateJson({ totals, metrics });
}
