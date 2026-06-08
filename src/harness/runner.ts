import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeInsights } from "../stages/analyze.js";
import { extractInsights } from "../stages/extract.js";
import { ingestNews } from "../stages/ingest.js";
import { normalizeNewsItems } from "../stages/normalize.js";
import { renderHtml, renderMarkdown } from "../stages/render.js";
import { validateAnalysis, validateInsightItems, validateNormalizedNewsItems } from "../core/validation.js";
import { calculateMetrics } from "./metrics.js";
import { createTrace, finalizeTrace, recordStage } from "./trace.js";

const rootDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

export type RunOptions = {
  runId?: string;
  inputPath?: string;
};

export async function runDailyInsight(options: RunOptions = {}): Promise<void> {
  const runId = options.runId ?? "2026-06-08.sample";
  const inputPath = options.inputPath ?? join(rootDir, "data/raw/ai-news.sample.json");
  const runDir = join(rootDir, "harness/runs", runId);
  const outputDir = join(rootDir, "output");
  const processedDir = join(rootDir, "data/processed");
  const trace = createTrace(runId);

  await mkdir(runDir, { recursive: true });
  await mkdir(outputDir, { recursive: true });
  await mkdir(processedDir, { recursive: true });

  const raw = await recordStage(trace, "ingest", 0, async () => {
    const output = await ingestNews(inputPath);
    await writeJson(join(runDir, "input.raw.json"), output);
    return { output, outputCount: output.length };
  });

  const normalized = await recordStage(trace, "normalize", raw.length, async () => {
    const output = normalizeNewsItems(raw);
    const validation = validateNormalizedNewsItems(output);
    await writeJson(join(runDir, "normalized.json"), output);
    return {
      output,
      outputCount: output.length,
      warnings: validation.invalid.map((item) => `Invalid normalized item ${item.index}: ${item.errors.join("; ")}`)
    };
  });

  const extracted = await recordStage(trace, "extract", normalized.length, async () => {
    const output = extractInsights(normalized);
    await writeJson(join(runDir, "extracted.json"), output);
    return { output, outputCount: output.length };
  });

  const validation = await recordStage(trace, "validate", extracted.length, async () => {
    const output = validateInsightItems(extracted);
    await writeJson(join(runDir, "validated.json"), output);
    await writeJson(join(rootDir, "data/processed/structured.sample.json"), output.valid);
    await writeJson(join(rootDir, "output/structured-insights.sample.json"), output.valid);
    return {
      output,
      outputCount: output.valid.length,
      errors: output.invalid.map((item) => `Invalid insight item ${item.index}: ${item.errors.join("; ")}`)
    };
  });

  const analysis = await recordStage(trace, "analyze", validation.valid.length, async () => {
    const output = validateAnalysis(analyzeInsights(validation.valid, new Date("2026-06-08T08:00:00.000Z").toISOString()));
    await writeJson(join(runDir, "analysis.json"), output);
    return { output, outputCount: output.topHotspots.length };
  });

  const markdown = renderMarkdown(analysis, validation.valid, {
    schemaValidity: 0,
    sourceCoverage: 0,
    evidenceCoverage: 0,
    categoryDiversity: 0,
    riskOpportunityCoverage: 0,
    reportCompleteness: 0
  });
  const preliminaryMetrics = calculateMetrics({ extractedCount: extracted.length, validation, analysis, markdown });
  const finalMarkdown = renderMarkdown(analysis, validation.valid, preliminaryMetrics);
  const html = renderHtml(analysis, validation.valid, preliminaryMetrics);

  await recordStage(trace, "render", analysis.topHotspots.length, async () => {
    await writeFile(join(runDir, "report.md"), finalMarkdown);
    await writeFile(join(runDir, "report.html"), html);
    await writeFile(join(outputDir, "daily-report.sample.md"), finalMarkdown);
    await writeFile(join(outputDir, "daily-report.sample.html"), html);
    await writeJson(join(runDir, "metrics.json"), preliminaryMetrics);
    return { output: finalMarkdown, outputCount: 2 };
  });

  await writeJson(join(runDir, "trace.json"), finalizeTrace(trace));
}

async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}
