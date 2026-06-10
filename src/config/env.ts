import { config } from "dotenv";

config({ quiet: true });

export type RuntimeConfig = {
  tavilyApiKey?: string;
  openRouterApiKey?: string;
  openRouterModel: string;
  openRouterBaseUrl: string;
  deepSeekApiKey?: string;
  deepSeekModel: string;
  deepSeekBaseUrl: string;
  useLlm: boolean;
  useLlmExtract: boolean;
  llmProvider: "openrouter" | "deepseek";
  newsLimit: number;
  tavilyDays: number;
};

export function getRuntimeConfig(): RuntimeConfig {
  const llmProvider = process.env.LLM_PROVIDER === "deepseek" ? "deepseek" : "openrouter";
  return {
    tavilyApiKey: process.env.TAVILY_API_KEY,
    openRouterApiKey: process.env.OPENROUTER_API_KEY,
    openRouterModel: process.env.OPENROUTER_MODEL ?? "~anthropic/claude-fable-latest",
    openRouterBaseUrl: process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1",
    deepSeekApiKey: process.env.DEEPSEEK_API_KEY,
    deepSeekModel: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
    deepSeekBaseUrl: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
    useLlm: process.env.USE_LLM === "true",
    useLlmExtract: process.env.USE_LLM_EXTRACT === "true",
    llmProvider,
    newsLimit: Number(process.env.NEWS_LIMIT ?? 20),
    tavilyDays: Number(process.env.TAVILY_DAYS ?? 7)
  };
}
