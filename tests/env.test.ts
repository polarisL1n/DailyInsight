import { describe, expect, it } from "vitest";
import { getRuntimeConfig } from "../src/config/env.js";

describe("runtime config", () => {
  it("provides safe defaults for optional providers", () => {
    const previousProvider = process.env.LLM_PROVIDER;
    delete process.env.LLM_PROVIDER;
    const config = getRuntimeConfig();

    try {
      expect(config.openRouterModel).toBeTruthy();
      expect(config.openRouterBaseUrl).toBe("https://openrouter.ai/api/v1");
      expect(config.deepSeekModel).toBeTruthy();
      expect(config.deepSeekBaseUrl).toBe("https://api.deepseek.com");
      expect(config.llmProvider).toBe("openrouter");
      expect(config.newsLimit).toBeGreaterThan(0);
    } finally {
      if (previousProvider) process.env.LLM_PROVIDER = previousProvider;
    }
  });
});
