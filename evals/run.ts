import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { closeDb } from "../src/lib/db";
import { llmMode } from "../src/lib/llm/provider";
import { runPipeline } from "../src/lib/pipeline/run";
import { profileSchema } from "../src/lib/schema";

type GoldenPair = {
  id: string;
  label: string;
  kind: string;
  location: string;
  profile: unknown;
  jd: string;
};

async function main() {
  process.env.PGLITE_PATH ??= "memory";
  const root = process.cwd();
  const pairs = JSON.parse(await readFile(path.join(root, "evals/golden.json"), "utf8")) as GoldenPair[];
  if (pairs.length !== 50) throw new Error(`Expected 50 golden pairs, found ${pairs.length}.`);
  const results = [];
  for (const pair of pairs) {
    const profile = profileSchema.parse(pair.profile);
    const started = Date.now();
    const result = await runPipeline(profile, pair.jd);
    results.push({
      id: pair.id,
      label: pair.label,
      ok: result.ok,
      pageCount: result.pageCount,
      matchScore: result.matchScore,
      gates: result.gates.map((gate) => ({ id: gate.id, ok: gate.ok })),
      ms: Date.now() - started,
      rejected: result.rejected ?? null,
    });
    console.log(`${pair.id} ${result.ok ? "pass" : "fail"} ${result.pageCount}p ${Date.now() - started}ms`);
  }
  const passed = results.filter((item) => item.ok).length;
  const report = {
    mode: llmMode(),
    generatedAt: new Date().toISOString(),
    total: results.length,
    passed,
    results,
  };
  await mkdir(path.join(root, "evals/reports"), { recursive: true });
  await writeFile(path.join(root, "evals/reports/latest-run.json"), JSON.stringify(report, null, 2));
  console.log(`Eval ${passed}/${results.length} passed in ${llmMode()} mode.`);
  if (passed !== results.length) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
    process.exit(process.exitCode ?? 0);
  });
