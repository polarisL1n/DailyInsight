import type { NormalizedNewsItem, RiskLevel } from "./schema.js";

type ScoreInput = Pick<NormalizedNewsItem, "sourceType" | "tags" | "title" | "body">;

export function calculateImpactScore(item: ScoreInput): number {
  let score = 2;
  const text = `${item.title} ${item.body} ${item.tags.join(" ")}`.toLowerCase();

  if (item.sourceType === "official") score += 1;
  if (/(regulation|policy|governance|safety|cyber|executive order)/.test(text)) score += 1;
  if (/(frontier|advanced model|national safety|public safety)/.test(text)) score += 1;
  if (/(funding|ipo|valuation|partnership|enterprise|compute)/.test(text)) score += 1;
  if (/(release|introduces|model|opus|chatgpt|codex)/.test(text)) score += 1;

  return Math.max(1, Math.min(5, score));
}

export function classifyRiskLevel(item: ScoreInput): RiskLevel {
  const text = `${item.title} ${item.body} ${item.tags.join(" ")}`.toLowerCase();
  if (/(cyber|risk|pause|safety|regulation|executive order|governance)/.test(text)) return "high";
  if (/(funding|ipo|valuation|compute|infrastructure)/.test(text)) return "medium";
  return "low";
}

export function average(values: number[]): number {
  if (values.length === 0) return 0;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2));
}
