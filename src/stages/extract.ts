import type { InsightItem, NormalizedNewsItem } from "../core/schema.js";
import { calculateImpactScore, classifyRiskLevel } from "../core/scoring.js";

export function extractInsights(items: NormalizedNewsItem[]): InsightItem[] {
  return items.map((item) => {
    const category = inferCategory(item);
    const eventType = inferEventType(item);
    const impactScore = calculateImpactScore(item);
    const riskLevel = classifyRiskLevel(item);
    const entities = inferEntities(item);

    return {
      id: item.id,
      title: item.title,
      source: {
        name: item.sourceName,
        type: item.sourceType,
        url: item.url
      },
      publishedAt: item.publishedAt,
      language: item.language,
      category,
      eventType,
      entities,
      summary: buildSummary(item, category, eventType),
      keyFacts: buildKeyFacts(item, category, eventType),
      impactScore,
      sentiment: inferSentiment(item, riskLevel),
      riskLevel,
      opportunities: buildOpportunities(item, category),
      risks: buildRisks(item, category, riskLevel),
      evidence: [
        {
          sourceName: item.sourceName,
          url: item.url,
          quote: item.body.slice(0, 220)
        }
      ]
    };
  });
}

function inferCategory(item: NormalizedNewsItem): InsightItem["category"] {
  const text = compactText(item);
  if (/(funding|ipo|valuation|series)/.test(text)) return "funding";
  if (/(policy|governance|regulation|executive order|safety)/.test(text)) return "policy";
  if (/(compute|infrastructure|tpu|broadcom|gpu)/.test(text)) return "infrastructure";
  if (/(release|model|opus|chatgpt|claude|gemini)/.test(text)) return "model";
  if (/(enterprise|codex|workspace|android|search|product)/.test(text)) return "product";
  if (/(cyber|security)/.test(text)) return "security";
  if (/(research|benchmark|arxiv)/.test(text)) return "research";
  return "application";
}

function inferEventType(item: NormalizedNewsItem): InsightItem["eventType"] {
  const text = compactText(item);
  if (/(partner|partnership|collaboration)/.test(text)) return "partnership";
  if (/(funding|ipo|valuation|series)/.test(text)) return "investment";
  if (/(executive order|regulation|policy)/.test(text)) return "regulation";
  if (/(pause|governance|safety)/.test(text)) return "governance";
  if (/(release|introduces|announced|launch)/.test(text)) return "release";
  if (/(enterprise|adoption|deployment)/.test(text)) return "adoption";
  if (/(research|benchmark)/.test(text)) return "research";
  return "adoption";
}

function inferEntities(item: NormalizedNewsItem): InsightItem["entities"] {
  const candidates: Array<[RegExp, string, InsightItem["entities"][number]["type"]]> = [
    [/openai/i, "OpenAI", "company"],
    [/anthropic/i, "Anthropic", "company"],
    [/google/i, "Google", "company"],
    [/broadcom/i, "Broadcom", "company"],
    [/dell/i, "Dell Technologies", "company"],
    [/claude/i, "Claude", "product"],
    [/opus/i, "Claude Opus", "model"],
    [/chatgpt/i, "ChatGPT", "product"],
    [/codex/i, "Codex", "product"],
    [/executive order/i, "US AI Executive Order", "policy"],
    [/机器之心/, "机器之心", "institution"],
    [/量子位/, "量子位", "institution"]
  ];
  const text = `${item.title} ${item.body}`;
  const entities = candidates
    .filter(([pattern]) => pattern.test(text))
    .map(([, name, type]) => ({ name, type }));

  return entities.length > 0 ? dedupeEntities(entities) : [{ name: item.sourceName, type: "institution" }];
}

function buildSummary(item: NormalizedNewsItem, category: InsightItem["category"], eventType: InsightItem["eventType"]): string {
  return `${item.sourceName} 发布的信息被归类为「${translateCategory(category)} / ${translateEventType(eventType)}」。核心内容：${summarizeBody(item.body, item.title)}`;
}

function buildKeyFacts(item: NormalizedNewsItem, category: InsightItem["category"], eventType: InsightItem["eventType"]): string[] {
  return [
    `${item.sourceName} 于 ${item.publishedAt.slice(0, 10)} 发布或报道该信息。`,
    `该信息被归类为「${translateCategory(category)}」，事件类型为「${translateEventType(eventType)}」。`,
    `新闻正文要点：${summarizeBody(item.body, item.title)}`
  ];
}

function inferSentiment(item: NormalizedNewsItem, riskLevel: InsightItem["riskLevel"]): InsightItem["sentiment"] {
  const text = compactText(item);
  if (riskLevel === "high" && /(risk|pause|cyber|regulation)/.test(text)) return "mixed";
  if (/(funding|partner|stronger|demand|enterprise|adoption|accelerating)/.test(text)) return "positive";
  return "neutral";
}

function buildOpportunities(item: NormalizedNewsItem, category: InsightItem["category"]): string[] {
  const base = {
    model: "模型能力提升有机会扩展代码、智能体和专业工作流等高价值场景。",
    product: "产品集成能把 AI 能力转化为更可复制的企业采用路径。",
    research: "研究进展可以为后续产品路线和安全路线提供信号。",
    policy: "更清晰的政策框架有助于降低负责任部署的不确定性。",
    funding: "资本流入可能加速算力、人才和商业化扩张。",
    security: "安全审查会带来更强的安全部署、评测和治理工具需求。",
    infrastructure: "算力合作有机会改善模型供给能力和训练容量。",
    application: "应用落地正在推动 AI 从实验阶段进入业务流程。"
  } satisfies Record<InsightItem["category"], string>;
  return [base[category], `关注 ${item.sourceName} 的团队可将该信号用于产品、技术或风险路线规划。`];
}

function buildRisks(item: NormalizedNewsItem, category: InsightItem["category"], riskLevel: InsightItem["riskLevel"]): string[] {
  const risks = [`风险等级为「${translateRiskLevel(riskLevel)}」；下游使用者应结合引用来源复核关键判断。`];
  if (category === "policy" || category === "security") {
    risks.push("治理或安全相关变化可能带来合规、部署节奏和责任边界的不确定性。");
  }
  if (category === "funding" || category === "infrastructure") {
    risks.push("资本和算力集中可能带来成本、访问门槛和市场力量过度集中的问题。");
  }
  return risks;
}

function compactText(item: NormalizedNewsItem): string {
  return `${item.title} ${item.body} ${item.tags.join(" ")}`.toLowerCase();
}

function dedupeEntities(entities: InsightItem["entities"]): InsightItem["entities"] {
  const seen = new Set<string>();
  return entities.filter((entity) => {
    const key = `${entity.type}:${entity.name}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function summarizeBody(body: string, title: string): string {
  const cleaned = selectArticleSnippet(cleanNewsText(body), title);
  const sentence = cleaned.split(/(?<=[.!?。！？])\s+/).find((part) => part.length >= 60) ?? cleaned;
  return truncate(sentence, 260);
}

function cleanNewsText(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[[^\]]+]\([^)]*\)/g, (match) => match.replace(/^\[|\]\([^)]*\)$/g, ""))
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b(Menu|Advertisement|Subscribe|Newsletter|Skip to main content|TOP STORIES|SECTIONS|Latest News|Related Topics)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function selectArticleSnippet(cleaned: string, title: string): string {
  const titleCore = title
    .replace(/\s+-\s+[^-]+$/, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const normalized = cleaned.replace(/\s+/g, " ");
  const titleIndex = titleCore.length > 20
    ? normalized.toLowerCase().indexOf(titleCore.toLowerCase().slice(0, 60))
    : -1;

  const candidate = titleIndex >= 0 ? normalized.slice(titleIndex) : pickBestHeadingSegment(normalized);
  return candidate
    .split(/\s(?:\* World|\* U\.S\.|\* Politics|Add .*? on Google|Got a news tip|Read more|Sign up|Share this article)\s/i)[0]
    .replace(/^#+\s*/, "")
    .trim();
}

function pickBestHeadingSegment(value: string): string {
  const segments = value
    .replace(/#{1,3}\s+/g, " # ")
    .split(/\s#\s/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 80);

  if (segments.length === 0) return value;

  return segments
    .map((segment) => ({ segment, score: scoreArticleSegment(segment) }))
    .sort((a, b) => b.score - a.score)[0].segment;
}

function scoreArticleSegment(segment: string): number {
  const lower = segment.toLowerCase();
  let score = 0;
  if (/(ai|artificial intelligence|anthropic|openai|claude|model|agent|人工智能|大模型|智能体)/.test(lower)) score += 3;
  if (/(by\s+[a-z]|jun\s+\d|2026|mins?|hours?)/i.test(segment)) score += 1;
  if (/(menu|newsletter|advertisement|latest news|related topics)/i.test(segment)) score -= 2;
  return score + Math.min(segment.length / 1000, 2);
}

function truncate(value: string, maxLength: number): string {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}

function translateCategory(category: InsightItem["category"]): string {
  const labels = {
    model: "模型",
    product: "产品",
    research: "研究",
    policy: "政策",
    funding: "融资",
    security: "安全",
    infrastructure: "基础设施",
    application: "应用"
  } satisfies Record<InsightItem["category"], string>;
  return labels[category];
}

function translateEventType(eventType: InsightItem["eventType"]): string {
  const labels = {
    release: "发布",
    partnership: "合作",
    benchmark: "评测",
    regulation: "监管",
    controversy: "争议",
    investment: "投资",
    adoption: "采用",
    research: "研究",
    governance: "治理"
  } satisfies Record<InsightItem["eventType"], string>;
  return labels[eventType];
}

function translateRiskLevel(riskLevel: InsightItem["riskLevel"]): string {
  const labels = {
    low: "低",
    medium: "中",
    high: "高"
  } satisfies Record<InsightItem["riskLevel"], string>;
  return labels[riskLevel];
}
