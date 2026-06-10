import { describe, expect, it } from "vitest";
import raw from "../../data/raw/ai-news.sample.json" assert { type: "json" };
import { rawNewsItemSchema } from "../../src/core/schema.js";
import { calculateMetrics } from "../../src/harness/metrics.js";
import { analyzeInsights } from "../../src/stages/analyze.js";
import { extractInsights } from "../../src/stages/extract.js";
import { normalizeNewsItems } from "../../src/stages/normalize.js";
import { renderMarkdown } from "../../src/stages/render.js";
import { validateInsightItems } from "../../src/core/validation.js";

describe("report eval", () => {
  it("meets report completeness and grounding thresholds", () => {
    const news = rawNewsItemSchema.array().parse(raw);
    const extracted = extractInsights(normalizeNewsItems(news));
    const validation = validateInsightItems(extracted);
    const analysis = analyzeInsights(validation.valid);
    const markdown = renderMarkdown(analysis, validation.valid, {
      schemaValidity: 1,
      sourceCoverage: 1,
      evidenceCoverage: 1,
      categoryDiversity: 1,
      riskOpportunityCoverage: 1,
      reportCompleteness: 1
    });
    const metrics = calculateMetrics({ extractedCount: extracted.length, validation, analysis, markdown });

    expect(markdown).toContain("## 头版头条");
    expect(markdown).toContain("## 今日重点新闻");
    expect(markdown).toContain("## 整体评述");
    expect(markdown).toContain("## 可视化展示");
    expect(metrics.reportCompleteness).toBeGreaterThanOrEqual(0.9);
  });
});
