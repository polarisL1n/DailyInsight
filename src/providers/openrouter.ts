import {
  analysisSchema,
  articleBriefSchema,
  insightItemSchema,
  type Analysis,
  type ArticleBrief,
  type InsightItem,
  type NormalizedNewsItem
} from "../core/schema.js";
import { buildArticleBrief } from "../stages/brief.js";
import { analyzeInsights } from "../stages/analyze.js";
import { extractInsights } from "../stages/extract.js";

export type OpenRouterOptions = {
  apiKey: string;
  model: string;
  baseUrl?: string;
};

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
  reasoning_details?: unknown;
};

type ChatResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
      reasoning_details?: unknown;
    };
  }>;
};

export async function extractInsightsWithOpenRouter(items: NormalizedNewsItem[], options: OpenRouterOptions): Promise<InsightItem[]> {
  const fallback = extractInsights(items);
  const extracted: InsightItem[] = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    console.log(`[extract:openrouter] (${index + 1}/${items.length}) extracting ${item.title}`);
    const fallbackItem = fallback[index];
    const content = await createJsonCompletion(options, [
      {
        role: "system",
        content: [
          "你是 AI 舆情分析系统中的结构化抽取器。",
          "请只输出 JSON，不要输出解释文字。",
          "输出必须匹配字段契约，所有判断必须基于输入新闻。",
          "summary、keyFacts、opportunities、risks 必须使用中文。"
        ].join("\n")
      },
      {
        role: "user",
        content: [
          "请把下面新闻抽取为一个结构化 JSON 对象。",
          "字段示例：",
          JSON.stringify({
            id: fallbackItem.id,
            title: fallbackItem.title,
            source: fallbackItem.source,
            publishedAt: fallbackItem.publishedAt,
            language: fallbackItem.language,
            category: "model | product | research | policy | funding | security | infrastructure | application",
            eventType: "release | partnership | benchmark | regulation | controversy | investment | adoption | research | governance",
            entities: [{ name: "OpenAI", type: "company" }],
            summary: "中文摘要",
            keyFacts: ["事实1", "事实2"],
            impactScore: 4,
            sentiment: "positive | neutral | negative | mixed",
            riskLevel: "low | medium | high",
            opportunities: ["机会"],
            risks: ["风险"],
            evidence: fallbackItem.evidence
          }, null, 2),
          "输入新闻：",
          JSON.stringify(item, null, 2)
        ].join("\n")
      }
    ]);

    try {
      const json = parseJsonObject(content);
      const parsed = insightItemSchema.safeParse({
        ...json,
        id: fallbackItem.id,
        title: fallbackItem.title,
        source: fallbackItem.source,
        publishedAt: fallbackItem.publishedAt,
        language: fallbackItem.language
      });
      extracted.push(parsed.success ? parsed.data : fallbackItem);
      console.log(`[extract:openrouter] (${index + 1}/${items.length}) ${parsed.success ? "done" : `schema fallback: ${formatIssues(parsed.error.issues)}`}`);
    } catch (error) {
      extracted.push(fallbackItem);
      console.log(`[extract:openrouter] (${index + 1}/${items.length}) parse fallback: ${error instanceof Error ? error.message : "unknown parse error"}`);
    }
  }

  return extracted;
}

export async function analyzeInsightsWithOpenRouter(items: InsightItem[], generatedAt: string, options: OpenRouterOptions, articleBriefs: ArticleBrief[] = []): Promise<Analysis> {
  const fallback = analyzeInsights(items, generatedAt, articleBriefs);
  const content = await createJsonCompletion(options, [
    {
      role: "system",
      content: [
        "你是中文 AI 行业日报编辑。",
        "请只输出 JSON，不要输出解释文字。",
        "所有内容必须基于输入结构化记录。",
        "语言风格安静克制，像搭档之间的简洁 briefing。",
        "不要写成 dashboard，不要在正文中堆来源、评分、可信度和记录 ID。",
        "正文重点是：发生了什么、背后的逻辑、影响、值得注意的点。"
      ].join("\n")
    },
    {
      role: "user",
      content: [
        "请基于结构化新闻记录生成中文 AI 日报分析 JSON。",
        "frontPage 是头版头条。",
        "editorialItems 是按重要程度排列的 5-8 条重点新闻，每条 summary 写 2-3 句简要总结，interpretation 写二次理解，不要复述。",
        "themeBriefs 是主题脉络，每个 story 概括主题下的内容。",
        "closingCommentary 是最后一段整体评述，说明今天最值得关注的是什么、为什么。",
        "来源、风险、日期等只放在 tags 或附录，不要让正文被元信息淹没。",
        "字段示例：",
        JSON.stringify(fallback, null, 2),
        "输入记录：",
        JSON.stringify(items, null, 2),
        "逐条新闻中文理解稿：",
        JSON.stringify(articleBriefs, null, 2)
      ].join("\n")
    }
  ]);

  try {
    const json = parseJsonObject(content);
    const parsed = analysisSchema.safeParse({
      ...json,
      generatedAt,
      articleBriefs: articleBriefs.length > 0 ? articleBriefs : fallback.articleBriefs,
      sourceAppendix: fallback.sourceAppendix
    });
    if (!parsed.success) {
      console.log(`[analyze:openrouter] schema fallback: ${formatIssues(parsed.error.issues)}`);
    }
    return parsed.success ? parsed.data : fallback;
  } catch (error) {
    console.log(`[analyze:openrouter] parse fallback: ${error instanceof Error ? error.message : "unknown parse error"}`);
    return fallback;
  }
}

export async function briefArticlesWithOpenRouter(items: InsightItem[], options: OpenRouterOptions, extraContext = new Map<string, string>()): Promise<ArticleBrief[]> {
  const briefs: ArticleBrief[] = [];

  for (const [index, item] of items.entries()) {
    console.log(`[brief:openrouter] (${index + 1}/${items.length}) briefing ${item.title}`);
    const fallback = buildArticleBrief(item);
    const content = await createJsonCompletion(options, [
      {
        role: "system",
        content: [
          "你是中文 AI 新闻日报的单条新闻编辑。",
          "请只输出 JSON，不要输出解释文字。",
          "任务是读懂一条新闻，写出中文标题、2-3 句具体总结、背景和二次理解。",
          "不要写泛泛的分类判断，不要说“这条新闻主要涉及……”。",
          "必须回答：这条新闻具体发生了什么。"
        ].join("\n")
      },
      {
        role: "user",
        content: [
          "请为下面这条新闻生成 ArticleBrief JSON。",
          "字段示例：",
          JSON.stringify(fallback, null, 2),
          "结构化新闻：",
          JSON.stringify(item, null, 2),
          "补充上下文：",
          extraContext.get(item.id) ?? "无"
        ].join("\n")
      }
    ]);

    try {
      const json = parseJsonObject(content);
      const parsed = articleBriefSchema.safeParse({
        ...json,
        id: fallback.id,
        sourceTitle: fallback.sourceTitle,
        sourceName: fallback.sourceName,
        url: fallback.url,
        publishedAt: fallback.publishedAt
      });
      briefs.push(parsed.success ? parsed.data : fallback);
      console.log(`[brief:openrouter] (${index + 1}/${items.length}) ${parsed.success ? "done" : `schema fallback: ${formatIssues(parsed.error.issues)}`}`);
    } catch (error) {
      briefs.push(fallback);
      console.log(`[brief:openrouter] (${index + 1}/${items.length}) parse fallback: ${error instanceof Error ? error.message : "unknown parse error"}`);
    }
  }

  return briefs;
}

async function createJsonCompletion(options: OpenRouterOptions, messages: ChatMessage[]): Promise<string> {
  const response = await fetch(`${options.baseUrl ?? "https://openrouter.ai/api/v1"}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${options.apiKey}`
    },
    body: JSON.stringify({
      model: options.model,
      messages,
      reasoning: { enabled: true },
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 8192
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenRouter request failed: ${response.status} ${response.statusText} ${text}`);
  }

  const data = await response.json() as ChatResponse;
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenRouter returned empty content.");
  }
  return content;
}

function parseJsonObject(content: string): Record<string, unknown> {
  const trimmed = content.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? extractBalancedJson(trimmed);
  const parsed = JSON.parse(candidate) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Parsed JSON is not an object.");
  }
  return parsed as Record<string, unknown>;
}

function extractBalancedJson(content: string): string {
  const start = content.indexOf("{");
  if (start < 0) throw new Error(`No JSON object found. Preview: ${content.slice(0, 120)}`);

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < content.length; index += 1) {
    const char = content[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === "\"") {
        inString = false;
      }
      continue;
    }

    if (char === "\"") inString = true;
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    if (depth === 0) return content.slice(start, index + 1);
  }

  throw new Error(`Unbalanced JSON object. Preview: ${content.slice(0, 120)}`);
}

function formatIssues(issues: Array<{ path: Array<string | number>; message: string }>): string {
  return issues
    .slice(0, 3)
    .map((issue) => `${issue.path.join(".") || "(root)"} ${issue.message}`)
    .join("; ");
}
