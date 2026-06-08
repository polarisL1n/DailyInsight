import { describe, expect, it } from "vitest";
import raw from "../../data/raw/ai-news.sample.json" assert { type: "json" };
import { rawNewsItemSchema } from "../../src/core/schema.js";
import { validateInsightItems } from "../../src/core/validation.js";
import { extractInsights } from "../../src/stages/extract.js";
import { normalizeNewsItems } from "../../src/stages/normalize.js";

describe("extraction eval", () => {
  it("produces schema-valid, sourced, evidence-backed insights", () => {
    const news = rawNewsItemSchema.array().parse(raw);
    const insights = extractInsights(normalizeNewsItems(news));
    const validation = validateInsightItems(insights);

    expect(validation.invalid).toHaveLength(0);
    expect(validation.valid.every((item) => item.source.url && item.evidence.length > 0)).toBe(true);
    expect(new Set(validation.valid.map((item) => item.category)).size).toBeGreaterThanOrEqual(4);
  });
});
