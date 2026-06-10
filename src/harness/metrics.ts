import type { Analysis, InsightItem, Metrics } from "../core/schema.js";
import type { ValidationResult } from "../core/validation.js";

export function calculateMetrics(params: {
  extractedCount: number;
  validation: ValidationResult<InsightItem>;
  analysis: Analysis;
  markdown: string;
}): Metrics {
  const { extractedCount, validation, analysis, markdown } = params;
  const valid = validation.valid;

  return {
    schemaValidity: ratio(valid.length, extractedCount),
    sourceCoverage: ratio(valid.filter((item) => item.source.url && item.source.name).length, valid.length),
    evidenceCoverage: ratio(valid.filter((item) => item.evidence.length > 0).length, valid.length),
    categoryDiversity: ratio(new Set(valid.map((item) => item.category)).size, 8),
    riskOpportunityCoverage: ratio(valid.filter((item) => item.risks.length > 0 && item.opportunities.length > 0).length, valid.length),
    reportCompleteness: calculateReportCompleteness(analysis, markdown)
  };
}

function calculateReportCompleteness(analysis: Analysis, markdown: string): number {
  const checks = [
    analysis.topHotspots.length >= 3,
    analysis.deepDives.length >= 2,
    analysis.trends.length >= 3,
    analysis.risks.length > 0,
    analysis.opportunities.length > 0,
    markdown.includes("## 头版头条"),
    markdown.includes("## 今日重点新闻"),
    markdown.includes("## 主题脉络"),
    markdown.includes("## 整体评述"),
    markdown.includes("## 新闻来源内容摘要"),
    markdown.includes("## 可视化展示"),
    markdown.includes("## 来源附录")
  ];
  return ratio(checks.filter(Boolean).length, checks.length);
}

function ratio(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Number((numerator / denominator).toFixed(2));
}
