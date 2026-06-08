import { describe, expect, it } from "vitest";
import raw from "../../data/raw/ai-news.sample.json" assert { type: "json" };
import { rawNewsItemSchema } from "../../src/core/schema.js";
import { analyzeInsights } from "../../src/stages/analyze.js";
import { extractInsights } from "../../src/stages/extract.js";
import { normalizeNewsItems } from "../../src/stages/normalize.js";

describe("analysis eval", () => {
  it("identifies multiple grounded hotspots", () => {
    const news = rawNewsItemSchema.array().parse(raw);
    const insights = extractInsights(normalizeNewsItems(news));
    const analysis = analyzeInsights(insights);

    expect(analysis.topHotspots.length).toBeGreaterThanOrEqual(3);
    expect(analysis.topHotspots.every((hotspot) => hotspot.relatedItemIds.length > 0)).toBe(true);
    expect(analysis.trends.length).toBeGreaterThanOrEqual(3);
  });
});
