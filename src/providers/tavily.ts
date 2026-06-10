import { z } from "zod";
import type { RawNewsItem } from "../core/schema.js";
import { dedupeByUrlAndTitle, inferSourceName, inferSourceType, isLikelyAiNews, scoreSourceCandidate } from "./source-policy.js";

const searchResultSchema = z.object({
  title: z.string().optional(),
  url: z.string().url(),
  content: z.string().optional(),
  raw_content: z.string().nullable().optional(),
  published_date: z.string().nullable().optional(),
  score: z.number().optional()
});

const searchResponseSchema = z.object({
  results: z.array(searchResultSchema).default([])
});

const extractResultSchema = z.object({
  url: z.string().url(),
  raw_content: z.string().nullable().optional(),
  content: z.string().nullable().optional()
});

const extractResponseSchema = z.object({
  results: z.array(extractResultSchema).default([])
});

export type TavilyIngestOptions = {
  apiKey: string;
  maxItems?: number;
  days?: number;
  queries?: string[];
};

type TavilySearchResult = z.infer<typeof searchResultSchema>;

export async function fetchTavilyNews(options: TavilyIngestOptions): Promise<RawNewsItem[]> {
  const maxItems = options.maxItems ?? 20;
  const days = options.days ?? 7;
  const queries = options.queries ?? buildDefaultQueries(days);
  const searchResults: TavilySearchResult[] = [];

  for (const query of queries) {
    searchResults.push(...await searchTavily(options.apiKey, query, Math.ceil(maxItems / 2)));
  }

  const dedupedResults = dedupeSearchResults(searchResults)
    .filter((result) => result.title && result.url)
    .slice(0, Math.max(maxItems * 2, maxItems));
  const extractedContent = await extractTavily(options.apiKey, dedupedResults.map((result) => result.url));

  const rawItems = dedupedResults
    .map((result) => toRawNewsItem(result, extractedContent.get(result.url)))
    .filter((item): item is RawNewsItem => Boolean(item))
    .filter((item) => isLikelyAiNews(`${item.title} ${item.body}`))
    .sort((a, b) => scoreSourceCandidate(b) - scoreSourceCandidate(a));

  return dedupeByUrlAndTitle(rawItems).slice(0, maxItems);
}

export async function fetchTavilyArticleContext(apiKey: string, title: string, sourceName: string): Promise<string> {
  const results = await searchTavily(apiKey, `${title} ${sourceName}`, 3);
  const urls = results.map((result) => result.url).slice(0, 3);
  const extracted = await extractTavily(apiKey, urls);
  const snippets = results
    .map((result) => cleanBody(extracted.get(result.url) || result.raw_content || result.content || ""))
    .filter((content) => content.length > 80)
    .slice(0, 2);

  return snippets.join("\n\n").slice(0, 6000);
}

async function searchTavily(apiKey: string, query: string, maxResults: number): Promise<TavilySearchResult[]> {
  const response = await callTavily("https://api.tavily.com/search", apiKey, {
    query,
    topic: "news",
    search_depth: "advanced",
    max_results: maxResults,
    include_answer: false,
    include_raw_content: true
  });
  return searchResponseSchema.parse(response).results;
}

async function extractTavily(apiKey: string, urls: string[]): Promise<Map<string, string>> {
  if (urls.length === 0) return new Map();

  const content = new Map<string, string>();
  for (const batch of chunk(urls, 20)) {
    const response = await callTavily("https://api.tavily.com/extract", apiKey, {
      urls: batch,
      extract_depth: "basic"
    });
    const parsed = extractResponseSchema.parse(response);
    for (const result of parsed.results) {
      content.set(result.url, result.raw_content ?? result.content ?? "");
    }
  }

  return content;
}

async function callTavily(endpoint: string, apiKey: string, body: unknown): Promise<unknown> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Tavily request failed: ${response.status} ${response.statusText} ${text}`);
  }

  return response.json();
}

function toRawNewsItem(result: TavilySearchResult, extractedBody?: string): RawNewsItem | null {
  const title = result.title?.trim();
  const body = cleanBody(extractedBody || result.raw_content || result.content || "");
  if (!title || body.length < 80) return null;

  return {
    title,
    body,
    sourceName: inferSourceName(result.url),
    sourceType: inferSourceType(result.url),
    url: result.url,
    publishedAt: normalizePublishedDate(result.published_date),
    language: detectLanguage(`${title} ${body}`),
    tags: inferTags(`${title} ${body}`)
  };
}

function buildDefaultQueries(days: number): string[] {
  return [
    `AI model release last ${days} days OpenAI Anthropic Google`,
    `AI regulation safety policy last ${days} days`,
    `AI funding startup IPO valuation last ${days} days`,
    `AI coding agent enterprise adoption last ${days} days`,
    `人工智能 大模型 智能体 企业应用 最近 ${days} 天`
  ];
}

function dedupeSearchResults(results: TavilySearchResult[]): TavilySearchResult[] {
  const seen = new Set<string>();
  return results.filter((result) => {
    const key = result.url.replace(/[?#].*$/, "");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }
  return batches;
}

function cleanBody(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, 4000);
}

function normalizePublishedDate(value: string | null | undefined): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10);
}

function detectLanguage(text: string): "zh" | "en" {
  return /[\u4e00-\u9fff]/.test(text) ? "zh" : "en";
}

function inferTags(text: string): string[] {
  const normalized = text.toLowerCase();
  const tags = new Set<string>(["ai"]);
  if (/(model|模型|claude|chatgpt|gemini|llm)/.test(normalized)) tags.add("model");
  if (/(policy|regulation|safety|governance|监管|治理|安全)/.test(normalized)) tags.add("policy");
  if (/(funding|ipo|valuation|融资|估值|投资)/.test(normalized)) tags.add("funding");
  if (/(agent|coding|codex|智能体|编程)/.test(normalized)) tags.add("agent");
  if (/(enterprise|business|企业|商业化)/.test(normalized)) tags.add("enterprise");
  if (/(compute|gpu|infrastructure|算力|基础设施)/.test(normalized)) tags.add("infrastructure");
  return [...tags];
}
