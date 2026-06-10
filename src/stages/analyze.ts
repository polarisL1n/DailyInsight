import type { Analysis, ArticleBrief, InsightItem } from "../core/schema.js";
import { average } from "../core/scoring.js";

export function analyzeInsights(items: InsightItem[], generatedAt = new Date().toISOString(), articleBriefs: ArticleBrief[] = []): Analysis {
  const grouped = groupByCategory(items);
  const topHotspots = [...grouped.entries()]
    .map(([category, categoryItems]) => ({
      theme: themeForCategory(category),
      summary: summarizeCategory(category, categoryItems),
      relatedItemIds: categoryItems.map((item) => item.id),
      averageImpact: average(categoryItems.map((item) => item.impactScore))
    }))
    .sort((a, b) => hotspotScore(b) - hotspotScore(a))
    .slice(0, 5);
  const frontPage = buildFrontPage(items, topHotspots[0]);
  const selectedBriefs = articleBriefs.length > 0 ? articleBriefs : [];
  const editorialItems = selectedBriefs.length > 0 ? buildEditorialItemsFromBriefs(selectedBriefs) : buildEditorialItems(items);
  const themeBriefs = topHotspots.slice(0, 5).map((hotspot) => buildThemeBrief(hotspot, items));

  const deepDives = topHotspots.slice(0, 3).map((hotspot) => ({
    title: hotspot.theme,
    analysis: buildDeepDive(hotspot, items),
    relatedItemIds: hotspot.relatedItemIds
  }));

  return {
    generatedAt,
    frontPage,
    editorialItems,
    articleBriefs: selectedBriefs.length > 0 ? selectedBriefs : buildArticleBriefsFromEditorial(items, editorialItems),
    topHotspots,
    themeBriefs,
    deepDives,
    trends: buildTrends(items, topHotspots),
    closingCommentary: buildClosingCommentary(topHotspots, items),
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

function buildEditorialItemsFromBriefs(briefs: ArticleBrief[]): Analysis["editorialItems"] {
  return briefs.slice(0, 8).map((brief) => ({
    title: brief.titleZh,
    summary: brief.whatHappened,
    interpretation: brief.whyItMatters,
    tags: brief.tags,
    relatedItemIds: [brief.id]
  }));
}

function buildArticleBriefsFromEditorial(items: InsightItem[], editorialItems: Analysis["editorialItems"]): ArticleBrief[] {
  return editorialItems.map((editorial) => {
    const item = items.find((candidate) => candidate.id === editorial.relatedItemIds[0]) ?? items[0];
    return {
      id: item.id,
      titleZh: editorial.title,
      sourceTitle: item.title,
      sourceName: item.source.name,
      url: item.source.url,
      publishedAt: item.publishedAt,
      tags: editorial.tags,
      whatHappened: editorial.summary,
      background: stripPrefix(item.summary),
      whyItMatters: editorial.interpretation
    };
  });
}

function buildEditorialItems(items: InsightItem[]): Analysis["editorialItems"] {
  return rankEditorialItems(items).slice(0, 8).map((item) => ({
    title: buildChineseEditorialTitle(item),
    summary: buildEditorialSummary(item),
    interpretation: buildEditorialInterpretation(item),
    tags: [
      translateCategory(item.category),
      translateRiskLevel(item.riskLevel),
      item.source.name,
      item.publishedAt.slice(0, 10)
    ],
    relatedItemIds: [item.id]
  }));
}

function rankEditorialItems(items: InsightItem[]): InsightItem[] {
  return [...items].sort((a, b) => {
    const riskWeight = (risk: InsightItem["riskLevel"]) => risk === "high" ? 1 : risk === "medium" ? 0.5 : 0;
    return (b.impactScore + riskWeight(b.riskLevel)) - (a.impactScore + riskWeight(a.riskLevel));
  });
}

function buildEditorialSummary(item: InsightItem): string {
  return `${describeNewsItem(item)} 从结构化信息看，这条新闻主要涉及${themeMeaning(item.category)}，事件性质偏向${translateEventType(item.eventType)}。它值得放进今日重点，是因为它不只是单条消息，而是反映了当前 AI 行业在能力释放、商业化和治理边界之间的拉扯。`;
}

function buildEditorialInterpretation(item: InsightItem): string {
  const interpretations = {
    model: "值得注意的是，模型能力提升本身已经不是唯一看点，真正需要观察的是它会如何改变开发者工具、企业流程和安全边界。",
    product: "这类消息说明 AI 正在从演示能力转向可部署产品，后续竞争会更多体现在分发、权限控制和组织采用成本上。",
    research: "它的价值不只在论文或指标，而在于是否会成为下一轮产品能力、安全评测或监管讨论的依据。",
    policy: "背后的逻辑是监管正在追赶模型能力扩张，企业需要在创新速度和可解释、可审计的部署之间寻找平衡。",
    funding: "资本继续进入前沿 AI，说明市场仍相信规模、算力和人才密度会形成壁垒，但估值压力也会倒逼更快商业化。",
    security: "安全议题的升温意味着高级模型不再只是生产力工具，也会成为攻防两端都必须重新评估的能力变量。",
    infrastructure: "算力和基础设施成为核心变量，意味着 AI 竞争正在从模型参数延伸到供应链、部署位置和成本结构。",
    application: "应用侧的信号更贴近真实落地，它反映的是 AI 能否进入稳定流程，而不是停留在单点效率提升。"
  } satisfies Record<InsightItem["category"], string>;
  return interpretations[item.category];
}

function buildFrontPage(items: InsightItem[], leadHotspot: Analysis["topHotspots"][number] | undefined): Analysis["frontPage"] {
  const related = leadHotspot ? relatedItems(leadHotspot, items) : [...items].sort((a, b) => b.impactScore - a.impactScore);
  const leadItem = related[0];
  const relatedItemIds = leadHotspot?.relatedItemIds ?? [leadItem.id];
  return {
    headline: leadHotspot?.theme ?? leadItem.title,
    lead: `今日 AI 舆情的头版主线是「${leadHotspot?.theme ?? leadItem.title}」。${describeNewsItem(leadItem)} 这条线索反映出 AI 行业正在从单纯的能力竞赛，转向能力发布、部署边界和治理约束并行演进。`,
    whyItMatters: relatedItemIds.length > 1
      ? "它的重要性不只在于单个产品或单家公司，而在于多条报道共同指向同一组问题：更强的模型如何发布、谁来评估风险、企业如何采用，以及监管是否会改变产业节奏。"
      : "它的重要性在于，这类单点事件往往会成为后续产品发布、监管讨论或企业采用的前置信号，值得继续观察是否扩散成更大的行业议题。",
    relatedItemIds
  };
}

function buildThemeBrief(hotspot: Analysis["topHotspots"][number], items: InsightItem[]): Analysis["themeBriefs"][number] {
  const related = relatedItems(hotspot, items);
  const storyLines = related
    .slice(0, 4)
    .map((item) => describeNewsItem(item));
  const followUp = related.length > 4 ? `另外还有 ${related.length - 4} 条相关新闻提供了补充信号。` : "";
  const mainEntities = collectUnique(related.flatMap((item) => item.entities.map((entity) => entity.name)))
    .slice(0, 3)
    .join("、");

  return {
    title: hotspot.theme,
    dek: `本版块围绕 ${mainEntities || "AI 行业参与者"} 的近期动作展开，概括 ${related.length} 条相关新闻的共同指向。`,
    story: `${storyLines.join(" ")} ${followUp}综合来看，这个主题的关键不在于某一条新闻本身，而在于它显示出产业正在围绕能力边界、商业化速度和安全治理重新排序。`,
    relatedItemIds: hotspot.relatedItemIds
  };
}

function buildDeepDive(hotspot: Analysis["topHotspots"][number], items: InsightItem[]): string {
  const related = relatedItems(hotspot, items);
  return `${related.slice(0, 3).map((item) => describeNewsItem(item)).join(" ")} 这些报道放在一起看，说明该主题已经进入需要持续跟踪的阶段：短期看影响产品发布和企业采用，中期看可能改变监管沟通、安全评估和资本预期。`;
}

function relatedItems(hotspot: Analysis["topHotspots"][number], items: InsightItem[]): InsightItem[] {
  return hotspot.relatedItemIds
    .map((id) => items.find((item) => item.id === id))
    .filter((item): item is InsightItem => Boolean(item))
    .sort((a, b) => b.impactScore - a.impactScore);
}

function hotspotScore(hotspot: Analysis["topHotspots"][number]): number {
  return hotspot.averageImpact + Math.min(hotspot.relatedItemIds.length, 6) * 0.35;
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
  return `${themeForCategory(category)}是今日样本中的一个重要主题，相关报道集中呈现了${themeMeaning(category)}。`;
}

function buildTrends(items: InsightItem[], hotspots: Analysis["topHotspots"]): string[] {
  const officialShare = items.filter((item) => item.source.type === "official").length / Math.max(items.length, 1);
  const highRiskCount = items.filter((item) => item.riskLevel === "high").length;
  return [
    `今日 AI 新闻不是单一技术发布驱动，而是由 ${hotspots.length} 条主题线索共同构成：模型能力、治理安全、企业采用和资本预期互相交织。`,
    `治理与安全议题明显升温，说明前沿模型发布正在从“能不能做”转向“如何安全发布、谁来验证、部署边界在哪里”。`,
    `${highRiskCount} 条记录涉及较高风险，主要集中在高级模型能力外溢、网络安全、关键基础设施和监管边界。`,
    "企业落地、代码智能体、部署控制和中英文技术社区讨论，是当前 AI 应用侧的连续信号。"
  ];
}

function buildClosingCommentary(hotspots: Analysis["topHotspots"], items: InsightItem[]): string {
  const lead = hotspots[0]?.theme ?? "AI 行业结构变化";
  const highRiskCount = items.filter((item) => item.riskLevel === "high").length;
  return `整体来看，今天最值得关注的是「${lead}」。这些新闻共同说明，AI 行业正在进入一个更克制但更复杂的阶段：能力仍在推进，但每一次推进都会同时触发安全、监管、资本和企业采用的问题。相比单条新闻本身，更重要的是 ${highRiskCount} 条高风险信号背后的共同趋势，也就是前沿 AI 正在从技术竞赛变成系统工程和社会治理问题。`;
}

function collectUnique(values: string[]): string[] {
  return [...new Set(values)];
}

function stripPrefix(summary: string): string {
  return summary.replace(/^.+?核心内容：/, "");
}

function describeNewsItem(item: InsightItem): string {
  const entities = collectUnique(item.entities.map((entity) => entity.name)).slice(0, 3).join("、") || "相关机构";
  const action = categoryAction(item);
  return `${entities}${action}`;
}

function buildChineseEditorialTitle(item: InsightItem): string {
  const entities = collectUnique(item.entities.map((entity) => entity.name)).slice(0, 2).join("、");
  const subject = entities || sourceLabel(item.source.name);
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

function sourceLabel(sourceName: string): string {
  return sourceName
    .replace(/^www\./, "")
    .replace(/\.(com|org|net|io|ai|au|uz)$/i, "")
    .replace(/[-.]/g, " ");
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

function categoryAction(item: InsightItem): string {
  const category = item.category;
  const eventType = item.eventType;
  const actions = {
    model: `围绕模型能力和智能体能力释放新信号，事件类型偏向${translateEventType(eventType)}。`,
    product: `正在把 AI 能力推进到更具体的产品和企业使用场景中。`,
    research: `释放了影响后续模型路线和安全评估的研究信号。`,
    policy: `相关报道聚焦治理框架、安全评估和监管边界，显示政策讨论正在加速。`,
    funding: `相关动态体现资本继续围绕前沿 AI、算力和商业化能力下注。`,
    security: `相关内容指向模型能力外溢、网络安全和防护体系升级。`,
    infrastructure: `相关动作集中在算力、关键基础设施和大规模部署能力建设上。`,
    application: `相关报道显示 AI 正在从实验性工具进入更稳定的业务流程。`
  } satisfies Record<InsightItem["category"], string>;
  return actions[category];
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
