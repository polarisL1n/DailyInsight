import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { metricsSchema, traceSchema } from "../core/schema.js";

const rootDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

export async function evaluateRun(runId = "2026-06-08.sample"): Promise<void> {
  const runDir = join(rootDir, "harness/runs", runId);
  const metrics = metricsSchema.parse(JSON.parse(await readFile(join(runDir, "metrics.json"), "utf8")));
  const trace = traceSchema.parse(JSON.parse(await readFile(join(runDir, "trace.json"), "utf8")));
  const report = await readFile(join(runDir, "report.md"), "utf8");

  const failures = [
    metrics.schemaValidity < 0.95 ? `schemaValidity below threshold: ${metrics.schemaValidity}` : "",
    metrics.sourceCoverage < 1 ? `sourceCoverage below threshold: ${metrics.sourceCoverage}` : "",
    metrics.evidenceCoverage < 0.8 ? `evidenceCoverage below threshold: ${metrics.evidenceCoverage}` : "",
    metrics.reportCompleteness < 0.9 ? `reportCompleteness below threshold: ${metrics.reportCompleteness}` : "",
    trace.stages.length < 6 ? `trace stage count too low: ${trace.stages.length}` : "",
    !report.includes("## 头版头条") ? "report missing 头版头条" : "",
    !report.includes("## 今日重点新闻") ? "report missing 今日重点新闻" : "",
    !report.includes("## 整体评述") ? "report missing 整体评述" : "",
    !report.includes("## 可视化展示") ? "report missing 可视化展示" : ""
  ].filter(Boolean);

  if (failures.length > 0) {
    throw new Error(`Harness eval failed:\n${failures.join("\n")}`);
  }

  console.log(`Harness eval passed for ${runId}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  evaluateRun().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
