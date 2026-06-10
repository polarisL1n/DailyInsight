import { describe, expect, it } from "vitest";
import { extractInsightsWithDeepSeek } from "../src/providers/deepseek.js";
import { normalizeNewsItems } from "../src/stages/normalize.js";

describe("deepseek provider", () => {
  it("uses schema fallback when model JSON is invalid", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({
      choices: [{ message: { content: "{\"category\":\"bad\"}" } }]
    }), { status: 200 });

    try {
      const normalized = normalizeNewsItems([{
        title: "OpenAI publishes AI safety update",
        body: "OpenAI published a detailed AI safety and governance update for frontier models.",
        sourceName: "OpenAI",
        sourceType: "official",
        url: "https://openai.com/news/safety",
        publishedAt: "2026-06-09",
        language: "en",
        tags: ["ai", "safety"]
      }]);

      const insights = await extractInsightsWithDeepSeek(normalized, {
        apiKey: "test",
        model: "deepseek-v4-flash"
      });

      expect(insights).toHaveLength(1);
      expect(insights[0].source.name).toBe("OpenAI");
      expect(insights[0].summary).toContain("OpenAI");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
