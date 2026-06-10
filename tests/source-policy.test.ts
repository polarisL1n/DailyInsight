import { describe, expect, it } from "vitest";
import type { RawNewsItem } from "../src/core/schema.js";
import { dedupeByUrlAndTitle, inferSourceName, inferSourceType, isLikelyAiNews } from "../src/providers/source-policy.js";

describe("source policy", () => {
  it("infers source names and source types from domains", () => {
    expect(inferSourceName("https://openai.com/index/frontier-safety-blueprint/")).toBe("openai.com");
    expect(inferSourceType("https://openai.com/index/frontier-safety-blueprint/")).toBe("official");
    expect(inferSourceType("https://arxiv.org/abs/2601.00001")).toBe("research");
    expect(inferSourceType("https://techcrunch.com/2026/06/09/ai-news/")).toBe("media");
  });

  it("detects likely AI news in English and Chinese", () => {
    expect(isLikelyAiNews("OpenAI released a new model for coding agents")).toBe(true);
    expect(isLikelyAiNews("人工智能大模型进入企业智能体场景")).toBe(true);
    expect(isLikelyAiNews("A local sports team wins the final")).toBe(false);
  });

  it("deduplicates by normalized url and title", () => {
    const item: RawNewsItem = {
      title: "OpenAI releases a model",
      body: "OpenAI released a new model for coding agents and enterprise workflows.",
      sourceName: "openai.com",
      sourceType: "official",
      url: "https://openai.com/news/model?utm_source=test",
      publishedAt: "2026-06-09",
      language: "en",
      tags: ["ai"]
    };

    const deduped = dedupeByUrlAndTitle([
      item,
      { ...item, url: "https://openai.com/news/model" }
    ]);

    expect(deduped).toHaveLength(1);
  });
});
