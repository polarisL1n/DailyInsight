import type { RawNewsItem } from "../core/schema.js";

const OFFICIAL_DOMAINS = [
  "openai.com",
  "anthropic.com",
  "deepmind.google",
  "blog.google",
  "microsoft.com",
  "github.blog",
  "meta.com",
  "nvidia.com"
];

const RESEARCH_DOMAINS = ["arxiv.org", "nature.com", "science.org"];

const MEDIA_DOMAINS = [
  "reuters.com",
  "apnews.com",
  "techcrunch.com",
  "theverge.com",
  "wired.com",
  "bloomberg.com",
  "wsj.com",
  "washingtonpost.com",
  "jiqizhixin.com",
  "qbitai.com"
];

const AI_KEYWORDS = [
  "ai",
  "artificial intelligence",
  "llm",
  "model",
  "agent",
  "openai",
  "anthropic",
  "claude",
  "chatgpt",
  "gemini",
  "机器学习",
  "人工智能",
  "大模型",
  "智能体",
  "模型"
];

export function inferSourceName(url: string): string {
  const hostname = safeHostname(url);
  return hostname.replace(/^www\./, "");
}

export function inferSourceType(url: string): RawNewsItem["sourceType"] {
  const hostname = safeHostname(url);
  if (matchesDomain(hostname, OFFICIAL_DOMAINS)) return "official";
  if (matchesDomain(hostname, RESEARCH_DOMAINS)) return "research";
  if (matchesDomain(hostname, MEDIA_DOMAINS)) return "media";
  return "aggregator";
}

export function scoreSourceCandidate(item: Pick<RawNewsItem, "title" | "body" | "url" | "publishedAt">): number {
  const hostname = safeHostname(item.url);
  let score = 0;
  if (matchesDomain(hostname, OFFICIAL_DOMAINS)) score += 4;
  if (matchesDomain(hostname, RESEARCH_DOMAINS)) score += 3;
  if (matchesDomain(hostname, MEDIA_DOMAINS)) score += 3;
  if (isLikelyAiNews(`${item.title} ${item.body}`)) score += 3;
  if (item.body.length > 500) score += 2;
  if (item.publishedAt) score += 1;
  return score;
}

export function isLikelyAiNews(text: string): boolean {
  const normalized = text.toLowerCase();
  return AI_KEYWORDS.some((keyword) => normalized.includes(keyword.toLowerCase()));
}

export function dedupeByUrlAndTitle(items: RawNewsItem[]): RawNewsItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${normalizeUrl(item.url)}:${item.title.toLowerCase().replace(/\s+/g, " ").trim()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    parsed.search = "";
    return parsed.toString();
  } catch {
    return url;
  }
}

function matchesDomain(hostname: string, domains: string[]): boolean {
  return domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}
