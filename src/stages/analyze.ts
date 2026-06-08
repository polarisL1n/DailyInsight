import type { Analysis, InsightItem } from "../core/schema.js";
import { average } from "../core/scoring.js";

export function analyzeInsights(items: InsightItem[], generatedAt = new Date().toISOString()): Analysis {
  const grouped = groupByCategory(items);
  const topHotspots = [...grouped.entries()]
    .map(([category, categoryItems]) => ({
      theme: themeForCategory(category),
      summary: summarizeCategory(category, categoryItems),
      relatedItemIds: categoryItems.map((item) => item.id),
      averageImpact: average(categoryItems.map((item) => item.impactScore))
    }))
    .sort((a, b) => b.averageImpact - a.averageImpact || b.relatedItemIds.length - a.relatedItemIds.length)
    .slice(0, 5);

  const deepDives = topHotspots.slice(0, 3).map((hotspot) => ({
    title: hotspot.theme,
    analysis: `${hotspot.summary} 该信号由 ${hotspot.relatedItemIds.length} 条结构化记录支撑，因此报告将其视为跨来源趋势，而不是孤立新闻标题。`,
    relatedItemIds: hotspot.relatedItemIds
  }));

  return {
    generatedAt,
    topHotspots,
    deepDives,
    trends: buildTrends(items, topHotspots),
    risks: collectUnique(items.flatMap((item) => item.risks)).slice(0, 6),
    opportunities: collectUnique(items.flatMap((item) => item.opportunities)).slice(0, 6),
    sourceAppendix: items.map((item) => ({
      id: item.id,
      title: item.title,
      sourceName: item.source.name,
      url: item.source.url
    }))
  };
}

function groupByCategory(items: InsightItem[]): Map<InsightItem["category"], InsightItem[]> {
  const grouped = new Map<InsightItem["category"], InsightItem[]>();
  for (const item of items) {
    grouped.set(item.category, [...(grouped.get(item.category) ?? []), item]);
  }
  return grouped;
}

function themeForCategory(category: InsightItem["category"]): string {
  const themes = {
    model: "前沿模型与智能体能力竞争加速",
    product: "AI 正在进入企业级产品界面",
    research: "研究信号影响下一阶段模型路线",
    policy: "AI 治理与安全监管持续升温",
    funding: "资本市场继续押注前沿 AI 规模化",
    security: "高级模型能力带来更强安全压力",
    infrastructure: "算力基础设施成为战略杠杆",
    application: "AI 应用从试点走向业务流程"
  } satisfies Record<InsightItem["category"], string>;
  return themes[category];
}

function summarizeCategory(category: InsightItem["category"], items: InsightItem[]): string {
  const sources = collectUnique(items.map((item) => item.source.name)).join(", ");
  return `${themeForCategory(category)}共出现在 ${items.length} 条新闻中，来源包括 ${sources}。该主题的平均影响力评分为 ${average(items.map((item) => item.impactScore))}。`;
}

function buildTrends(items: InsightItem[], hotspots: Analysis["topHotspots"]): string[] {
  const officialShare = items.filter((item) => item.source.type === "official").length / Math.max(items.length, 1);
  const highRiskCount = items.filter((item) => item.riskLevel === "high").length;
  return [
    `官方来源占样本的 ${Math.round(officialShare * 100)}%，产品发布、政策声明和企业合作类信息具备较好的可追溯性。`,
    `本次识别出 ${hotspots.length} 个热点主题，说明当日 AI 舆情并非由单一事件驱动，而是由模型、资本、治理、企业应用等多条线索共同推动。`,
    `${highRiskCount} 条记录被标记为高风险，风险主要集中在治理、安全、网络安全和高级模型能力外溢等方向。`,
    "企业落地、代码智能体、部署控制和中英文技术社区讨论，是当前 AI 应用侧的连续信号。"
  ];
}

function collectUnique(values: string[]): string[] {
  return [...new Set(values)];
}
