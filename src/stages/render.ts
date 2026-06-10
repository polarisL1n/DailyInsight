import type { Analysis, InsightItem, Metrics } from "../core/schema.js";

export function renderMarkdown(analysis: Analysis, items: InsightItem[], metrics: Metrics): string {
  const lines = [
    "# AI 舆情分析日报",
    "",
    `生成时间：${analysis.generatedAt}`,
    "",
    "## 执行摘要",
    "",
    `本期日报从 ${items.length} 条 AI 相关新闻中整理出 ${analysis.themeBriefs.length} 个主要主题。正文优先呈现新闻内容、主题脉络和行业含义，来源与结构化指标以标签和附录形式保留。`,
    "",
    "## 头版头条",
    "",
    `### ${analysis.frontPage.headline}`,
    "",
    analysis.frontPage.lead,
    "",
    `为什么重要：${analysis.frontPage.whyItMatters}`,
    "",
    `标签：头版｜相关新闻 ${analysis.frontPage.relatedItemIds.length} 条`,
    "",
    "## 今日重点新闻",
    "",
    ...analysis.editorialItems.flatMap((item, index) => [
      `### ${index + 1}. ${item.title}`,
      "",
      `标签：${item.tags.join("｜")}`,
      "",
      `简要总结：${item.summary}`,
      "",
      `二次理解：${item.interpretation}`,
      ""
    ]),
    "## 主题脉络",
    "",
    ...analysis.themeBriefs.flatMap((brief, index) => [
      `### ${index + 1}. ${brief.title}`,
      "",
      `导语：${brief.dek}`,
      "",
      brief.story,
      "",
      `标签：相关新闻 ${brief.relatedItemIds.length} 条`,
      ""
    ]),
    "## 重点事件深度分析",
    "",
    ...analysis.deepDives.flatMap((dive) => [
      `### ${dive.title}`,
      "",
      dive.analysis,
      ""
    ]),
    "## 整体评述",
    "",
    analysis.closingCommentary,
    "",
    "## 新闻来源内容摘要",
    "",
    ...items.flatMap((item, index) => [
      `### ${index + 1}. ${item.title}`,
      "",
      `标签：${translateCategory(item.category)}｜${translateRiskLevel(item.riskLevel)}｜${item.source.name}｜${item.publishedAt.slice(0, 10)}`,
      "",
      `内容总结：${item.summary}`,
      "",
      "关键事实：",
      ...item.keyFacts.slice(0, 3).map((fact) => `- ${fact}`),
      "",
      `证据片段：${formatEvidence(item.evidence[0]?.quote ?? "无")}`,
      ""
    ]),
    "## 趋势判断",
    "",
    ...analysis.trends.map((trend) => `- ${trend}`),
    "",
    "## 风险提示",
    "",
    ...analysis.risks.map((risk) => `- ${risk}`),
    "",
    "## 机会提示",
    "",
    ...analysis.opportunities.map((opportunity) => `- ${opportunity}`),
    "",
    "## 可视化展示",
    "",
    renderTextChart(items),
    "",
    "## 质量摘要",
    "",
    `Schema 通过率：${toPercent(metrics.schemaValidity)}｜证据覆盖率：${toPercent(metrics.evidenceCoverage)}｜报告完整度：${toPercent(metrics.reportCompleteness)}`,
    "",
    "## 来源附录",
    "",
    ...analysis.sourceAppendix.map((source) => `- [${source.title}](${source.url}) - ${source.sourceName} (${source.id})`),
    ""
  ];

  return lines.join("\n");
}

export function renderHtml(analysis: Analysis, items: InsightItem[], metrics: Metrics): string {
  const categoryBars = renderCategoryBars(items);
  const impactBars = renderImpactBars(items);
  const riskMatrix = renderRiskMatrix(items);
  const themeBriefs = analysis.themeBriefs.map((brief) => `
    <section class="panel">
      <h3>${escapeHtml(brief.title)}</h3>
      <div class="badge-row">
        <span class="badge">相关新闻 ${brief.relatedItemIds.length} 条</span>
      </div>
      <p class="dek">${escapeHtml(brief.dek)}</p>
      <p>${escapeHtml(brief.story)}</p>
    </section>
  `).join("");
  const editorialItems = analysis.editorialItems.map((item, index) => `
    <article class="panel">
      <h3>${index + 1}. ${escapeHtml(item.title)}</h3>
      <div class="badge-row">
        ${item.tags.map((tag) => `<span class="badge">${escapeHtml(tag)}</span>`).join("")}
      </div>
      <p><strong>简要总结：</strong>${escapeHtml(item.summary)}</p>
      <p><strong>二次理解：</strong>${escapeHtml(item.interpretation)}</p>
    </article>
  `).join("");

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AI 舆情分析日报</title>
  <style>
    :root { color-scheme: light; --ink:#17212b; --muted:#5b6875; --line:#d7dde3; --panel:#f7f9fb; --accent:#0b6b61; --warn:#a34800; --risk:#9a1c31; }
    body { margin:0; font-family: Inter, "PingFang SC", "Microsoft YaHei", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color:var(--ink); background:#ffffff; }
    main { max-width: 1120px; margin: 0 auto; padding: 32px 20px 56px; }
    header { border-bottom: 1px solid var(--line); padding-bottom: 24px; margin-bottom: 28px; }
    h1 { font-size: 34px; margin: 0 0 10px; letter-spacing: 0; }
    h2 { font-size: 22px; margin: 34px 0 14px; }
    h3 { font-size: 17px; margin: 0 0 8px; }
    p, li { line-height: 1.55; }
    .meta { color: var(--muted); font-size: 14px; }
    .grid { display:grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
    .panel { border: 1px solid var(--line); background: var(--panel); border-radius: 8px; padding: 16px; }
    .front-page { background:#f4f8f5; border-color:#b9cec8; }
    .dek { color: var(--muted); font-weight: 600; }
    .metric { font-size: 28px; font-weight: 700; }
    .charts { display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
    .news-list { display:grid; grid-template-columns: 1fr; gap: 14px; }
    .badge-row { display:flex; flex-wrap:wrap; gap:8px; margin: 8px 0 12px; }
    .badge { border:1px solid var(--line); border-radius: 999px; padding: 4px 8px; font-size: 12px; color: var(--muted); background:#fff; }
    .evidence { border-left: 3px solid var(--accent); padding-left: 12px; color: var(--muted); font-size: 14px; }
    .bar { display:flex; align-items:center; gap:10px; margin: 9px 0; }
    .label { width: 128px; font-size: 13px; color: var(--muted); }
    .track { flex:1; height: 12px; background:#e6eaee; border-radius: 4px; overflow:hidden; }
    .fill { height:100%; background: var(--accent); }
    .fill.warn { background: var(--warn); }
    .fill.risk { background: var(--risk); }
    table { width:100%; border-collapse: collapse; font-size: 14px; }
    th, td { text-align:left; border-bottom: 1px solid var(--line); padding: 10px 8px; vertical-align: top; }
    a { color: var(--accent); }
    @media (max-width: 820px) { .grid, .charts { grid-template-columns: 1fr; } .label { width: 104px; } }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>AI 舆情分析日报</h1>
      <p class="meta">生成时间：${escapeHtml(analysis.generatedAt)}；样本规模：${items.length} 条已校验 AI 新闻。</p>
    </header>

    <h2>头版头条</h2>
    <section class="panel front-page">
      <h3>${escapeHtml(analysis.frontPage.headline)}</h3>
      <div class="badge-row">
        <span class="badge">头版</span>
        <span class="badge">相关新闻 ${analysis.frontPage.relatedItemIds.length} 条</span>
      </div>
      <p>${escapeHtml(analysis.frontPage.lead)}</p>
      <p><strong>为什么重要：</strong>${escapeHtml(analysis.frontPage.whyItMatters)}</p>
    </section>

    <h2>今日重点新闻</h2>
    <section class="news-list">
      ${editorialItems}
    </section>

    <h2>主题脉络</h2>
    ${themeBriefs}

    <h2>重点事件深度分析</h2>
    ${analysis.deepDives.map((dive) => `<section class="panel"><h3>${escapeHtml(dive.title)}</h3><p>${escapeHtml(dive.analysis)}</p></section>`).join("")}

    <h2>整体评述</h2>
    <section class="panel">
      <p>${escapeHtml(analysis.closingCommentary)}</p>
    </section>

    <h2>新闻来源内容摘要</h2>
    <section class="news-list">
      ${items.map((item, index) => `
        <article class="panel">
          <h3>${index + 1}. ${escapeHtml(item.title)}</h3>
          <div class="badge-row">
            <span class="badge">来源：${escapeHtml(item.source.name)}</span>
            <span class="badge">时间：${escapeHtml(item.publishedAt.slice(0, 10))}</span>
            <span class="badge">类别：${escapeHtml(translateCategory(item.category))}</span>
            <span class="badge">风险：${escapeHtml(translateRiskLevel(item.riskLevel))}</span>
          </div>
          <p><strong>内容总结：</strong>${escapeHtml(item.summary)}</p>
          <p><strong>关键事实：</strong></p>
          <ul>${item.keyFacts.slice(0, 3).map((fact) => `<li>${escapeHtml(fact)}</li>`).join("")}</ul>
          <p class="evidence">证据片段：${escapeHtml(formatEvidence(item.evidence[0]?.quote ?? "无"))}</p>
        </article>
      `).join("")}
    </section>

    <h2>趋势判断</h2>
    <ul>${analysis.trends.map((trend) => `<li>${escapeHtml(trend)}</li>`).join("")}</ul>

    <h2>风险与机会</h2>
    <section class="charts">
      <div class="panel"><h3>风险提示</h3><ul>${analysis.risks.map((risk) => `<li>${escapeHtml(risk)}</li>`).join("")}</ul></div>
      <div class="panel"><h3>机会提示</h3><ul>${analysis.opportunities.map((opportunity) => `<li>${escapeHtml(opportunity)}</li>`).join("")}</ul></div>
    </section>

    <h2>可视化展示</h2>
    <section class="charts">
      <div class="panel"><h3>类别分布</h3>${categoryBars}</div>
      <div class="panel"><h3>影响力排行</h3>${impactBars}</div>
      <div class="panel"><h3>风险态势</h3>${riskMatrix}</div>
    </section>

    <h2>质量摘要</h2>
    <section class="grid">
      <div class="panel"><div class="metric">${toPercent(metrics.schemaValidity)}</div><div class="meta">Schema 通过率</div></div>
      <div class="panel"><div class="metric">${toPercent(metrics.evidenceCoverage)}</div><div class="meta">证据覆盖率</div></div>
      <div class="panel"><div class="metric">${toPercent(metrics.reportCompleteness)}</div><div class="meta">报告完整度</div></div>
    </section>

    <h2>来源附录</h2>
    <table>
      <thead><tr><th>ID</th><th>标题</th><th>来源</th></tr></thead>
      <tbody>
        ${analysis.sourceAppendix.map((source) => `<tr><td>${escapeHtml(source.id)}</td><td><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a></td><td>${escapeHtml(source.sourceName)}</td></tr>`).join("")}
      </tbody>
    </table>
  </main>
</body>
</html>`;
}

function renderTextChart(items: InsightItem[]): string {
  const counts = countBy(items.map((item) => item.category));
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => `- ${translateCategory(category as InsightItem["category"])}：${"#".repeat(count)}（${count}）`)
    .join("\n");
}

function renderCategoryBars(items: InsightItem[]): string {
  const counts = countBy(items.map((item) => item.category));
  const max = Math.max(...counts.values(), 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => bar(translateCategory(category as InsightItem["category"]), count, max, ""))
    .join("");
}

function renderImpactBars(items: InsightItem[]): string {
  return [...items]
    .sort((a, b) => b.impactScore - a.impactScore)
    .slice(0, 6)
    .map((item) => bar(item.title.slice(0, 42), item.impactScore, 5, "warn"))
    .join("");
}

function renderRiskMatrix(items: InsightItem[]): string {
  const counts = countBy(items.map((item) => item.riskLevel));
  return ["high", "medium", "low"]
    .map((level) => bar(translateRiskLevel(level as InsightItem["riskLevel"]), counts.get(level) ?? 0, Math.max(...counts.values(), 1), level === "high" ? "risk" : ""))
    .join("");
}

function bar(label: string, value: number, max: number, className: string): string {
  const width = Math.round((value / max) * 100);
  return `<div class="bar"><div class="label">${escapeHtml(label)}</div><div class="track"><div class="fill ${className}" style="width:${width}%"></div></div><span class="meta">${value}</span></div>`;
}

function countBy(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

function toPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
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

function formatEvidence(value: string): string {
  const cleaned = value
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[[^\]]+]\([^)]*\)/g, (match) => match.replace(/^\[|\]\([^)]*\)$/g, ""))
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b(Menu|Advertisement|Subscribe|Newsletter|Skip to main content|TOP STORIES|SECTIONS)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > 220 ? `${cleaned.slice(0, 219)}…` : cleaned;
}
