import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeInsights } from "../stages/analyze.js";
import { extractInsights } from "../stages/extract.js";
import { ingestNews } from "../stages/ingest.js";
import { normalizeNewsItems } from "../stages/normalize.js";
import { renderHtml, renderMarkdown } from "../stages/render.js";
import { validateAnalysis, validateInsightItems, validateNormalizedNewsItems } from "../core/validation.js";
import { getRuntimeConfig } from "../config/env.js";
import { analyzeInsightsWithDeepSeek, extractInsightsWithDeepSeek } from "../providers/deepseek.js";
import { analyzeInsightsWithOpenRouter, extractInsightsWithOpenRouter } from "../providers/openrouter.js";
import { calculateMetrics } from "./metrics.js";
import { createTrace, finalizeTrace, recordStage } from "./trace.js";

const rootDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

export type RunOptions = {
  runId?: string;
  inputPath?: string;
  outputLabel?: string;
  generatedAt?: string;
};

export async function runDailyInsight(options: RunOptions = {}): Promise<void> {
  const runId = options.runId ?? "2026-06-08.sample";
  const inputPath = options.inputPath ?? join(rootDir, "data/raw/ai-news.sample.json");
  const outputLabel = options.outputLabel ?? "sample";
  const generatedAt = options.generatedAt ?? (outputLabel === "sample"
    ? new Date("2026-06-08T08:00:00.000Z").toISOString()
    : new Date().toISOString());
  const runDir = join(rootDir, "harness/runs", runId);
  const outputDir = join(rootDir, "output");
  const processedDir = join(rootDir, "data/processed");
  const trace = createTrace(runId);
  const config = getRuntimeConfig();
  const llmApiKey = config.llmProvider === "openrouter" ? config.openRouterApiKey : config.deepSeekApiKey;
  const llmModel = config.llmProvider === "openrouter" ? config.openRouterModel : config.deepSeekModel;
  const useLlm = config.useLlm && Boolean(llmApiKey);
  const llmWarnings = config.useLlm && !llmApiKey
    ? [`USE_LLM=true but ${config.llmProvider === "openrouter" ? "OPENROUTER_API_KEY" : "DEEPSEEK_API_KEY"} is missing; falling back to deterministic extraction.`]
    : [];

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
    const output = useLlm ? await extractWithConfiguredLlm(normalized, config) : extractInsights(normalized);
    await writeJson(join(runDir, "extracted.json"), output);
    return {
      output,
      outputCount: output.length,
      warnings: [
        ...llmWarnings,
        ...(useLlm ? [`${config.llmProvider} extraction enabled with model ${llmModel}.`] : [])
      ]
    };
  });

  const validation = await recordStage(trace, "validate", extracted.length, async () => {
    const output = validateInsightItems(extracted);
    await writeJson(join(runDir, "validated.json"), output);
    await writeJson(join(rootDir, `data/processed/structured.${outputLabel}.json`), output.valid);
    await writeJson(join(rootDir, `output/structured-insights.${outputLabel}.json`), output.valid);
    return {
      output,
      outputCount: output.valid.length,
      errors: output.invalid.map((item) => `Invalid insight item ${item.index}: ${item.errors.join("; ")}`)
    };
  });

  const analysis = await recordStage(trace, "analyze", validation.valid.length, async () => {
    const analyzed = useLlm ? await analyzeWithConfiguredLlm(validation.valid, generatedAt, config) : analyzeInsights(validation.valid, generatedAt);
    const output = validateAnalysis(analyzed);
    await writeJson(join(runDir, "analysis.json"), output);
    return {
      output,
      outputCount: output.topHotspots.length,
      warnings: useLlm ? [`${config.llmProvider} analysis enabled with model ${llmModel}.`] : []
    };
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
    await writeFile(join(outputDir, `daily-report.${outputLabel}.md`), finalMarkdown);
    await writeFile(join(outputDir, `daily-report.${outputLabel}.html`), html);
    await writeJson(join(runDir, "metrics.json"), preliminaryMetrics);
    return { output: finalMarkdown, outputCount: 2 };
  });

  await writeJson(join(runDir, "trace.json"), finalizeTrace(trace));
}

async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

type RuntimeConfig = ReturnType<typeof getRuntimeConfig>;

async function extractWithConfiguredLlm(normalized: Awaited<ReturnType<typeof normalizeNewsItems>>, config: RuntimeConfig) {
  if (config.llmProvider === "openrouter") {
    return extractInsightsWithOpenRouter(normalized, {
      apiKey: config.openRouterApiKey!,
      model: config.openRouterModel,
      baseUrl: config.openRouterBaseUrl
    });
  }

  return extractInsightsWithDeepSeek(normalized, {
    apiKey: config.deepSeekApiKey!,
    model: config.deepSeekModel,
    baseUrl: config.deepSeekBaseUrl
  });
}

async function analyzeWithConfiguredLlm(items: Parameters<typeof analyzeInsights>[0], generatedAt: string, config: RuntimeConfig) {
  if (config.llmProvider === "openrouter") {
    return analyzeInsightsWithOpenRouter(items, generatedAt, {
      apiKey: config.openRouterApiKey!,
      model: config.openRouterModel,
      baseUrl: config.openRouterBaseUrl
    });
  }

  return analyzeInsightsWithDeepSeek(items, generatedAt, {
    apiKey: config.deepSeekApiKey!,
    model: config.deepSeekModel,
    baseUrl: config.deepSeekBaseUrl
  });
}
