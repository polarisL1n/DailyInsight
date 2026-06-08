import { describe, expect, it } from "vitest";
import { insightItemSchema, rawNewsItemSchema } from "../src/core/schema.js";

const validInsight = {
  id: "abc123",
  title: "OpenAI publishes frontier safety blueprint",
  source: {
    name: "OpenAI",
    type: "official",
    url: "https://openai.com/index/frontier-safety-blueprint/"
  },
  publishedAt: "2026-06-03T00:00:00.000Z",
  language: "en",
  category: "policy",
  eventType: "regulation",
  entities: [{ name: "OpenAI", type: "company" }],
  summary: "OpenAI published a frontier safety governance blueprint for advanced AI oversight.",
  keyFacts: ["OpenAI published the item.", "The item is about AI governance."],
  impactScore: 5,
  sentiment: "mixed",
  riskLevel: "high",
  opportunities: ["Clear policy may reduce deployment uncertainty."],
  risks: ["Advanced model governance remains difficult to operationalize."],
  evidence: [{
    sourceName: "OpenAI",
    url: "https://openai.com/index/frontier-safety-blueprint/",
    quote: "OpenAI outlined a three-part strategy for frontier AI governance."
  }]
};

describe("schema", () => {
  it("accepts valid structured insight items", () => {
    expect(insightItemSchema.safeParse(validInsight).success).toBe(true);
  });

  it("rejects raw news without source name", () => {
    const result = rawNewsItemSchema.safeParse({
      title: "Missing source",
      body: "This has enough body text but no source name.",
      sourceType: "media",
      url: "https://example.com",
      publishedAt: "2026-06-08"
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid enum values and out-of-range impact scores", () => {
    const result = insightItemSchema.safeParse({
      ...validInsight,
      category: "rumor",
      impactScore: 9
    });

    expect(result.success).toBe(false);
  });
});
