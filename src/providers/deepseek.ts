import {
  analysisSchema,
  insightItemSchema,
  type Analysis,
  type InsightItem,
  type NormalizedNewsItem
} from "../core/schema.js";
import { analyzeInsights } from "../stages/analyze.js";
import { extractInsights } from "../stages/extract.js";

export type DeepSeekOptions = {
  apiKey: string;
  model: string;
  baseUrl?: string;
};

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

type ChatResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
};

export async function extractInsightsWithDeepSeek(items: NormalizedNewsItem[], options: DeepSeekOptions): Promise<InsightItem[]> {
  const fallback = extractInsights(items);
  const extracted: InsightItem[] = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    console.log(`[extract:deepseek] (${index + 1}/${items.length}) extracting ${item.title}`);
    const fallbackItem = fallback[index];
    const content = await createJsonCompletion(options, [
      {
        role: "system",
        content: [
          "你是 AI 舆情分析系统中的结构化抽取器。",
          "请只输出 json，不要输出解释文字。",
          "输出必须匹配给定字段，并且所有判断必须基于输入新闻。"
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
      console.log(`[extract:deepseek] (${index + 1}/${items.length}) ${parsed.success ? "done" : "schema fallback"}`);
    } catch {
      extracted.push(fallbackItem);
      console.log(`[extract:deepseek] (${index + 1}/${items.length}) parse fallback`);
    }
  }

  return extracted;
}

export async function analyzeInsightsWithDeepSeek(items: InsightItem[], generatedAt: string, options: DeepSeekOptions): Promise<Analysis> {
  const fallback = analyzeInsights(items, generatedAt);
  const content = await createJsonCompletion(options, [
    {
      role: "system",
      content: [
        "你是中文 AI 行业日报分析师。",
        "请只输出 json，不要输出解释文字。",
        "所有热点、趋势、风险和机会必须基于输入的结构化记录。",
        "写作风格要像安静克制的中文行业日报，而不是 dashboard。",
        "重点是概括发生了什么、背后的逻辑、影响和值得注意的点。"
      ].join("\n")
    },
    {
      role: "user",
      content: [
        "请基于结构化新闻记录生成日报分析 JSON。",
        "必须输出中文。",
        "frontPage 是头版头条。",
        "editorialItems 是按重要程度排列的 5-8 条重点新闻，每条 summary 写 2-3 句简要总结，interpretation 写你自己的二次理解，不要复述。",
        "themeBriefs 是几个主题脉络，每个 story 概括该主题下的内容。",
        "closingCommentary 是最后一段整体评述，说明今天最值得关注的是什么、为什么。",
        "来源、影响力、可信度等信息只放在 tags 或附录，不要让正文被元信息淹没。",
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
      articleBriefs: fallback.articleBriefs,
      sourceAppendix: fallback.sourceAppendix
    });

    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

async function createJsonCompletion(options: DeepSeekOptions, messages: ChatMessage[]): Promise<string> {
  const response = await fetch(`${options.baseUrl ?? "https://api.deepseek.com"}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${options.apiKey}`
    },
    body: JSON.stringify({
      model: options.model,
      messages,
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 8192
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`DeepSeek request failed: ${response.status} ${response.statusText} ${text}`);
  }

  const data = await response.json() as ChatResponse;
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("DeepSeek returned empty content.");
  }
  return content;
}
