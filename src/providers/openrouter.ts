import {
  analysisSchema,
  insightItemSchema,
  type Analysis,
  type InsightItem,
  type NormalizedNewsItem
} from "../core/schema.js";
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
      const parsed = insightItemSchema.safeParse({
        ...JSON.parse(content),
        id: fallbackItem.id,
        title: fallbackItem.title,
        source: fallbackItem.source,
        publishedAt: fallbackItem.publishedAt,
        language: fallbackItem.language
      });
      extracted.push(parsed.success ? parsed.data : fallbackItem);
    } catch {
      extracted.push(fallbackItem);
    }
  }

  return extracted;
}

export async function analyzeInsightsWithOpenRouter(items: InsightItem[], generatedAt: string, options: OpenRouterOptions): Promise<Analysis> {
  const fallback = analyzeInsights(items, generatedAt);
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
        JSON.stringify(items, null, 2)
      ].join("\n")
    }
  ]);

  try {
    const parsed = analysisSchema.safeParse({
      ...JSON.parse(content),
      generatedAt,
      sourceAppendix: fallback.sourceAppendix
    });
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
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
