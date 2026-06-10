import type { ArticleBrief, InsightItem } from "../core/schema.js";

export function selectBriefCandidates(items: InsightItem[], limit = 8): InsightItem[] {
  return [...items]
    .sort((a, b) => storyScore(b) - storyScore(a))
    .slice(0, limit);
}

export function buildArticleBriefs(items: InsightItem[], limit = 8): ArticleBrief[] {
  return selectBriefCandidates(items, limit).map(buildArticleBrief);
}

export function buildArticleBrief(item: InsightItem): ArticleBrief {
  return {
    id: item.id,
    titleZh: buildChineseTitle(item),
    sourceTitle: item.title,
    sourceName: item.source.name,
    url: item.source.url,
    publishedAt: item.publishedAt,
    tags: [
      translateCategory(item.category),
      translateRiskLevel(item.riskLevel),
      item.source.name,
      item.publishedAt.slice(0, 10)
    ],
    whatHappened: buildWhatHappened(item),
    background: buildBackground(item),
    whyItMatters: buildWhyItMatters(item)
  };
}

function storyScore(item: InsightItem): number {
  const riskWeight = item.riskLevel === "high" ? 1 : item.riskLevel === "medium" ? 0.5 : 0;
  const sourceWeight = item.source.type === "official" ? 0.5 : item.source.type === "media" ? 0.25 : 0;
  return item.impactScore + riskWeight + sourceWeight;
}

function buildChineseTitle(item: InsightItem): string {
  const subject = entityNames(item).slice(0, 2).join("、") || sourceLabel(item.source.name);
  const titles = {
    model: `${subject}释放模型能力新信号`,
    product: `${subject}推进 AI 产品化落地`,
    research: `${subject}相关研究影响后续路线`,
    policy: `${subject}相关治理议题升温`,
    funding: `${subject}相关资本与上市预期继续发酵`,
    security: `${subject}相关安全议题进入高关注区`,
    infrastructure: `${subject}相关算力与基础设施动作值得关注`,
    application: `${subject}推动 AI 应用进入业务流程`
  } satisfies Record<InsightItem["category"], string>;
  return titles[item.category];
}

function buildWhatHappened(item: InsightItem): string {
  const subject = entityNames(item).join("、") || sourceLabel(item.source.name);
  const cleanFact = item.keyFacts.find((fact) => !fact.includes("被归类为")) ?? stripPrefix(item.summary);
  return `${subject}相关消息显示，${themeMeaning(item.category)}正在成为这条新闻的核心。具体来看，${cleanFact} 这说明该事件不只是一个标题，而是对当前 AI 产业节奏释放了可观察信号。`;
}

function buildBackground(item: InsightItem): string {
  const backgrounds = {
    model: "前沿模型竞争正在从单纯参数和跑分，延伸到智能体能力、工具使用和安全边界。",
    product: "AI 产品化正在进入企业流程，真正的难点从能力展示转向部署、权限和组织采用。",
    research: "研究进展往往会先影响模型路线和评测标准，再逐步传导到产品与监管讨论。",
    policy: "监管和治理议题升温，背景是模型能力推进速度快于制度、审计和责任划分的成熟速度。",
    funding: "资本持续押注前沿 AI，但高估值也要求公司更快证明商业化和基础设施能力。",
    security: "高级模型进入网络安全场景后，攻防双方都会重新评估自动化能力和滥用风险。",
    infrastructure: "算力、云平台和关键基础设施正在成为 AI 竞争中越来越硬的约束。",
    application: "AI 应用进入具体业务场景后，价值判断会从新奇感转向稳定性、成本和流程适配。"
  } satisfies Record<InsightItem["category"], string>;
  return backgrounds[item.category];
}

function buildWhyItMatters(item: InsightItem): string {
  const meanings = {
    model: "值得注意的是，模型能力提升本身已经不是唯一看点，关键在于它会怎样改变开发者工具、企业流程和风险控制。",
    product: "这类消息的重点在于 AI 是否真的进入可持续使用场景，而不是停留在演示和试点。",
    research: "它的意义在于给后续产品、安全评估或监管框架提供新的依据。",
    policy: "它说明行业正在被迫回答一个更现实的问题：能力可以继续扩张，但发布和部署是否需要更清晰的边界。",
    funding: "它反映资本仍相信规模、算力和人才密度会形成壁垒，但估值压力也会倒逼更快商业化。",
    security: "它提醒我们，高级模型既是生产力工具，也可能成为安全风险放大器。",
    infrastructure: "它说明 AI 竞争正在从模型本身延伸到供应链、部署位置和成本结构。",
    application: "它的价值在于观察 AI 是否能从单点效率提升，进入稳定、可复用的工作流。"
  } satisfies Record<InsightItem["category"], string>;
  return meanings[item.category];
}

function entityNames(item: InsightItem): string[] {
  return [...new Set(item.entities.map((entity) => entity.name))].filter((name) => !name.includes("."));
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

function translateRiskLevel(riskLevel: InsightItem["riskLevel"]): string {
  const labels = {
    low: "低风险",
    medium: "中风险",
    high: "高风险"
  } satisfies Record<InsightItem["riskLevel"], string>;
  return labels[riskLevel];
}

function themeMeaning(category: InsightItem["category"]): string {
  const meanings = {
    model: "前沿模型发布、能力提升和智能体化竞争",
    product: "AI 从能力展示走向产品化和企业工作流",
    research: "研究进展对模型路线、安全路线的影响",
    policy: "监管、安全评估和治理框架的集中讨论",
    funding: "资本、估值和上市预期对 AI 竞争的推动",
    security: "高级模型带来的网络安全和滥用风险",
    infrastructure: "算力、平台和关键基础设施的重要性上升",
    application: "AI 应用进入实际业务场景的趋势"
  } satisfies Record<InsightItem["category"], string>;
  return meanings[category];
}

function sourceLabel(sourceName: string): string {
  return sourceName
    .replace(/^www\./, "")
    .replace(/\.(com|org|net|io|ai|au|uz)$/i, "")
    .replace(/[-.]/g, " ");
}

function stripPrefix(summary: string): string {
  return summary.replace(/^.+?核心内容：/, "");
}
