import { describe, expect, it } from "vitest";
import type { RawNewsItem } from "../src/core/schema.js";
import { detectLanguage, normalizeDate, normalizeNewsItems } from "../src/stages/normalize.js";

const baseItem: RawNewsItem = {
  title: "Anthropic introduces Claude Opus 4.8",
  body: "Anthropic announced Claude Opus 4.8 for coding and agentic professional work.",
  sourceName: "Anthropic",
  sourceType: "official",
  url: "https://www.anthropic.com/news",
  publishedAt: "2026-05-28",
  language: "en",
  tags: ["Model", "model", " Coding "]
};

describe("normalize", () => {
  it("normalizes dates to ISO strings", () => {
    expect(normalizeDate("2026-06-08")).toBe("2026-06-08T00:00:00.000Z");
  });

  it("detects Chinese text", () => {
    expect(detectLanguage("量子位报道 AI 编程工具")).toBe("zh");
  });

  it("deduplicates repeated source-title pairs and normalizes tags", () => {
    const normalized = normalizeNewsItems([baseItem, { ...baseItem, body: "duplicate" }]);

    expect(normalized).toHaveLength(1);
    expect(normalized[0].tags).toEqual(["model", "coding"]);
  });
});
