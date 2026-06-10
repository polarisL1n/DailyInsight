import { describe, expect, it } from "vitest";
import raw from "../data/raw/ai-news.sample.json" assert { type: "json" };
import { rawNewsItemSchema } from "../src/core/schema.js";
import { analyzeInsights } from "../src/stages/analyze.js";
import { extractInsights } from "../src/stages/extract.js";
import { normalizeNewsItems } from "../src/stages/normalize.js";
import { renderHtml, renderMarkdown } from "../src/stages/render.js";

const metrics = {
  schemaValidity: 1,
  sourceCoverage: 1,
  evidenceCoverage: 1,
  categoryDiversity: 1,
  riskOpportunityCoverage: 1,
  reportCompleteness: 1
};

describe("render", () => {
  it("renders required markdown sections", () => {
    const news = rawNewsItemSchema.array().parse(raw);
    const insights = extractInsights(normalizeNewsItems(news));
    const analysis = analyzeInsights(insights);
    const markdown = renderMarkdown(analysis, insights, metrics);

    expect(markdown).toContain("## 头版头条");
    expect(markdown).toContain("## 今日重点新闻");
    expect(markdown).toContain("## 整体评述");
    expect(markdown).toContain("## 新闻来源内容摘要");
    expect(markdown).toContain("## 趋势判断");
    expect(markdown).toContain("## 可视化展示");
    expect(markdown).toContain("## 来源附录");
  });

  it("renders html visualizations", () => {
    const news = rawNewsItemSchema.array().parse(raw);
    const insights = extractInsights(normalizeNewsItems(news));
    const analysis = analyzeInsights(insights);
    const html = renderHtml(analysis, insights, metrics);

    expect(html).toContain("类别分布");
    expect(html).toContain("新闻来源内容摘要");
    expect(html).toContain("影响力排行");
    expect(html).toContain("风险态势");
  });
});
