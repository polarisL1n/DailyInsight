import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeInsights } from "../stages/analyze.js";
import { buildArticleBriefs, selectBriefCandidates } from "../stages/brief.js";
import { extractInsights } from "../stages/extract.js";
import { ingestNews } from "../stages/ingest.js";
import { normalizeNewsItems } from "../stages/normalize.js";
import { renderHtml, renderMarkdown } from "../stages/render.js";
import { validateAnalysis, validateInsightItems, validateNormalizedNewsItems } from "../core/validation.js";
import { getRuntimeConfig } from "../config/env.js";
import { analyzeInsightsWithDeepSeek, extractInsightsWithDeepSeek } from "../providers/deepseek.js";
import { analyzeInsightsWithOpenRouter, extractInsightsWithOpenRouter } from "../providers/openrouter.js";
import { briefArticlesWithOpenRouter } from "../providers/openrouter.js";
import { fetchTavilyArticleContext } from "../providers/tavily.js";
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
  const useLlmExtract = useLlm && config.useLlmExtract;
  const llmWarnings = config.useLlm && !llmApiKey
    ? [`USE_LLM=true but ${config.llmProvider === "openrouter" ? "OPENROUTER_API_KEY" : "DEEPSEEK_API_KEY"} is missing; falling back to deterministic extraction.`]
    : [];

  await mkdir(runDir, { recursive: true });
  await mkdir(outputDir, { recursive: true });
  await mkdir(processedDir, { recursive: true });

  const raw = await recordStage(trace, "ingest", 0, async () => {
    console.log(`[ingest] loading raw news from ${inputPath}`);
    const output = await ingestNews(inputPath);
    await writeJson(join(runDir, "input.raw.json"), output);
    console.log(`[ingest] loaded ${output.length} raw item(s)`);
    return { output, outputCount: output.length };
  });

  const normalized = await recordStage(trace, "normalize", raw.length, async () => {
    console.log(`[normalize] normalizing ${raw.length} item(s)`);
    const output = normalizeNewsItems(raw);
    const validation = validateNormalizedNewsItems(output);
    await writeJson(join(runDir, "normalized.json"), output);
    console.log(`[normalize] produced ${output.length} normalized item(s)`);
    return {
      output,
      outputCount: output.length,
      warnings: validation.invalid.map((item) => `Invalid normalized item ${item.index}: ${item.errors.join("; ")}`)
    };
  });

  const extracted = await recordStage(trace, "extract", normalized.length, async () => {
    console.log(`[extract] ${useLlmExtract ? `using ${config.llmProvider}/${llmModel}` : "using deterministic extractor"} for ${normalized.length} item(s)`);
    const output = useLlmExtract ? await extractWithConfiguredLlm(normalized, config) : extractInsights(normalized);
    await writeJson(join(runDir, "extracted.json"), output);
    console.log(`[extract] produced ${output.length} structured insight item(s)`);
    return {
      output,
      outputCount: output.length,
      warnings: [
        ...llmWarnings,
        ...(useLlmExtract ? [`${config.llmProvider} extraction enabled with model ${llmModel}.`] : [])
      ]
    };
  });

  const validation = await recordStage(trace, "validate", extracted.length, async () => {
    console.log(`[validate] validating ${extracted.length} insight item(s)`);
    const output = validateInsightItems(extracted);
    await writeJson(join(runDir, "validated.json"), output);
    await writeJson(join(rootDir, `data/processed/structured.${outputLabel}.json`), output.valid);
    await writeJson(join(rootDir, `output/structured-insights.${outputLabel}.json`), output.valid);
    console.log(`[validate] valid=${output.valid.length}, invalid=${output.invalid.length}`);
    return {
      output,
      outputCount: output.valid.length,
      errors: output.invalid.map((item) => `Invalid insight item ${item.index}: ${item.errors.join("; ")}`)
    };
  });

  const articleBriefs = await recordStage(trace, "brief", validation.valid.length, async () => {
    const candidates = selectBriefCandidates(validation.valid, 8);
    console.log(`[brief] selected ${candidates.length} candidate story item(s)`);
    const context = useLlm && config.tavilyApiKey
      ? await buildBriefContext(candidates, config.tavilyApiKey)
      : new Map<string, string>();
    if (useLlm && !config.tavilyApiKey) {
      console.log("[brief] skipping per-article Tavily refresh because TAVILY_API_KEY is missing");
    }
    const output = useLlm && config.llmProvider === "openrouter"
      ? await briefArticlesWithOpenRouter(candidates, {
        apiKey: config.openRouterApiKey!,
        model: config.openRouterModel,
        baseUrl: config.openRouterBaseUrl
      }, context)
      : buildArticleBriefs(candidates, 8);
    await writeJson(join(runDir, "article-briefs.json"), output);
    console.log(`[brief] produced ${output.length} article brief(s)`);
    return {
      output,
      outputCount: output.length,
      warnings: [
        ...(useLlm && config.llmProvider === "openrouter" ? [`OpenRouter article briefing enabled with model ${config.openRouterModel}.`] : []),
        ...(useLlm && !config.tavilyApiKey ? ["No TAVILY_API_KEY available for per-article context refresh; using existing extracted content."] : [])
      ]
    };
  });

  const analysis = await recordStage(trace, "analyze", validation.valid.length, async () => {
    console.log(`[analyze] ${useLlm ? `using ${config.llmProvider}/${llmModel}` : "using deterministic analyzer"}`);
    const analyzed = useLlm ? await analyzeWithConfiguredLlm(validation.valid, generatedAt, config, articleBriefs) : analyzeInsights(validation.valid, generatedAt, articleBriefs);
    const output = validateAnalysis(analyzed);
    await writeJson(join(runDir, "analysis.json"), output);
    console.log(`[analyze] produced ${output.editorialItems.length} editorial item(s) and ${output.themeBriefs.length} theme brief(s)`);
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
    console.log("[render] writing markdown/html reports");
    await writeFile(join(runDir, "report.md"), finalMarkdown);
    await writeFile(join(runDir, "report.html"), html);
    await writeFile(join(outputDir, `daily-report.${outputLabel}.md`), finalMarkdown);
    await writeFile(join(outputDir, `daily-report.${outputLabel}.html`), html);
    await writeJson(join(runDir, "metrics.json"), preliminaryMetrics);
    console.log(`[render] wrote output/daily-report.${outputLabel}.md and output/daily-report.${outputLabel}.html`);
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

async function analyzeWithConfiguredLlm(items: Parameters<typeof analyzeInsights>[0], generatedAt: string, config: RuntimeConfig, articleBriefs: Parameters<typeof analyzeInsights>[2]) {
  if (config.llmProvider === "openrouter") {
    return analyzeInsightsWithOpenRouter(items, generatedAt, {
      apiKey: config.openRouterApiKey!,
      model: config.openRouterModel,
      baseUrl: config.openRouterBaseUrl
    }, articleBriefs);
  }

  return analyzeInsightsWithDeepSeek(items, generatedAt, {
    apiKey: config.deepSeekApiKey!,
    model: config.deepSeekModel,
    baseUrl: config.deepSeekBaseUrl
  });
}

async function buildBriefContext(items: Parameters<typeof selectBriefCandidates>[0], tavilyApiKey: string): Promise<Map<string, string>> {
  const context = new Map<string, string>();
  for (const [index, item] of items.entries()) {
    console.log(`[brief:tavily] (${index + 1}/${items.length}) refreshing context for ${item.title}`);
    try {
      context.set(item.id, await fetchTavilyArticleContext(tavilyApiKey, item.title, item.source.name));
      console.log(`[brief:tavily] (${index + 1}/${items.length}) done`);
    } catch {
      context.set(item.id, "");
      console.log(`[brief:tavily] (${index + 1}/${items.length}) failed, continuing with existing extracted content`);
    }
  }
  return context;
}
