import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { closeDb } from "../src/lib/db";
import { analyzeJobDescription, llmMode } from "../src/lib/llm";
import { runPipeline } from "../src/lib/pipeline/run";
import { profileSchema } from "../src/lib/schema";
import { scoreResume, scorecardHtml, type ScoreCheck, type ScoreThresholds } from "./scorecard";
import { crossJudge } from "../src/lib/pipeline/cross-judge";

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
  const thresholds = JSON.parse(await readFile(path.join(root, "evals/thresholds.json"), "utf8")) as ScoreThresholds;
  if (pairs.length !== 50) throw new Error(`Expected 50 golden pairs, found ${pairs.length}.`);
  const results = [];
  for (const pair of pairs) {
    const profile = profileSchema.parse(pair.profile);
    const started = Date.now();
    const result = await runPipeline(profile, pair.jd);
    const analysis = result.analysis ?? (await analyzeJobDescription(pair.jd));
    const pdf = result.pdfBase64 ? Buffer.from(result.pdfBase64, "base64") : undefined;
    const card =
      result.resume && analysis
        ? await scoreResume({
            profile,
            analysis,
            resume: result.resume,
            pageCount: result.pageCount,
            pdf,
            sectionOrder: result.sectionOrder,
            hiddenSections: result.hiddenSections,
            thresholds,
          })
        : { checks: [] as ScoreCheck[], average: 0, ok: false };
    const judge =
      result.resume && analysis ? await crossJudge(profile, analysis, result.resume) : null;
    const ok = Boolean(result.ok && card.ok && (!judge || judge.average >= 3.5));
    results.push({
      id: pair.id,
      label: pair.label,
      ok,
      pageCount: result.pageCount,
      matchScore: result.matchScore,
      average: card.average,
      checks: card.checks,
      judge,
      gates: result.gates.map((gate) => ({ id: gate.id, ok: gate.ok })),
      ms: Date.now() - started,
      rejected: result.rejected ?? null,
    });
    console.log(`${pair.id} ${ok ? "pass" : "fail"} avg ${card.average} judge ${judge?.average ?? "n/a"} ${result.pageCount}p ${Date.now() - started}ms`);
  }
  const passed = results.filter((item) => item.ok).length;
  const average = results.length ? Math.round(results.reduce((sum, item) => sum + item.average, 0) / results.length) : 0;
  const report = {
    mode: llmMode(),
    generatedAt: new Date().toISOString(),
    total: results.length,
    passed,
    average,
    thresholds,
    results,
  };
  const reports = path.join(root, "evals/reports");
  await mkdir(reports, { recursive: true });
  await writeFile(path.join(reports, "latest.json"), JSON.stringify(report, null, 2));
  await writeFile(path.join(reports, "latest.html"), scorecardHtml(report));
  await appendFile(
    path.join(reports, "history.jsonl"),
    `${JSON.stringify({ generatedAt: report.generatedAt, mode: report.mode, passed, total: report.total, average })}\n`,
  );
  console.log(`Eval ${passed}/${results.length} passed, average ${average}, in ${llmMode()} mode.`);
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
