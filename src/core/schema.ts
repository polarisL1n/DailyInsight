import { z } from "zod";

export const sourceTypeSchema = z.enum(["official", "media", "social", "aggregator", "research"]);
export const languageSchema = z.enum(["zh", "en"]);
export const categorySchema = z.enum([
  "model",
  "product",
  "research",
  "policy",
  "funding",
  "security",
  "infrastructure",
  "application"
]);
export const eventTypeSchema = z.enum([
  "release",
  "partnership",
  "benchmark",
  "regulation",
  "controversy",
  "investment",
  "adoption",
  "research",
  "governance"
]);
export const sentimentSchema = z.enum(["positive", "neutral", "negative", "mixed"]);
export const riskLevelSchema = z.enum(["low", "medium", "high"]);
export const entityTypeSchema = z.enum(["company", "model", "person", "institution", "product", "policy"]);

export const rawNewsItemSchema = z.object({
  title: z.string().min(5),
  body: z.string().min(20),
  sourceName: z.string().min(2),
  sourceType: sourceTypeSchema,
  url: z.string().url(),
  publishedAt: z.string().min(8),
  language: languageSchema.optional(),
  tags: z.array(z.string())
});

export const normalizedNewsItemSchema = rawNewsItemSchema.extend({
  id: z.string().min(4),
  publishedAt: z.string().datetime(),
  language: languageSchema,
  duplicateKey: z.string().min(8)
});

export const entitySchema = z.object({
  name: z.string().min(1),
  type: entityTypeSchema
});

export const evidenceSchema = z.object({
  sourceName: z.string().min(2),
  url: z.string().url(),
  quote: z.string().min(10)
});

export const insightItemSchema = z.object({
  id: z.string().min(4),
  title: z.string().min(5),
  source: z.object({
    name: z.string().min(2),
    type: sourceTypeSchema,
    url: z.string().url()
  }),
  publishedAt: z.string().datetime(),
  language: languageSchema,
  category: categorySchema,
  eventType: eventTypeSchema,
  entities: z.array(entitySchema).min(1),
  summary: z.string().min(20),
  keyFacts: z.array(z.string().min(8)).min(2),
  impactScore: z.number().int().min(1).max(5),
  sentiment: sentimentSchema,
  riskLevel: riskLevelSchema,
  opportunities: z.array(z.string().min(8)),
  risks: z.array(z.string().min(8)),
  evidence: z.array(evidenceSchema).min(1)
});

export const hotspotSchema = z.object({
  theme: z.string().min(3),
  summary: z.string().min(20),
  relatedItemIds: z.array(z.string()).min(1),
  averageImpact: z.number().min(1).max(5)
});

export const frontPageSchema = z.object({
  headline: z.string().min(5),
  lead: z.string().min(30),
  whyItMatters: z.string().min(20),
  relatedItemIds: z.array(z.string()).min(1)
});

export const themeBriefSchema = z.object({
  title: z.string().min(5),
  dek: z.string().min(20),
  story: z.string().min(50),
  relatedItemIds: z.array(z.string()).min(1)
});

export const editorialItemSchema = z.object({
  title: z.string().min(5),
  summary: z.string().min(40),
  interpretation: z.string().min(30),
  tags: z.array(z.string()).min(1),
  relatedItemIds: z.array(z.string()).min(1)
});

export const articleBriefSchema = z.object({
  id: z.string().min(4),
  titleZh: z.string().min(5),
  sourceTitle: z.string().min(5),
  sourceName: z.string().min(2),
  url: z.string().url(),
  publishedAt: z.string().datetime(),
  tags: z.array(z.string()).min(1),
  whatHappened: z.string().min(40),
  background: z.string().min(20),
  whyItMatters: z.string().min(30)
});

export const analysisSchema = z.object({
  generatedAt: z.string().datetime(),
  frontPage: frontPageSchema,
  editorialItems: z.array(editorialItemSchema).min(1).max(8),
  articleBriefs: z.array(articleBriefSchema).min(1).max(8),
  topHotspots: z.array(hotspotSchema).min(1),
  themeBriefs: z.array(themeBriefSchema).min(1),
  deepDives: z.array(z.object({
    title: z.string().min(5),
    analysis: z.string().min(30),
    relatedItemIds: z.array(z.string()).min(1)
  })),
  trends: z.array(z.string().min(20)).min(1),
  closingCommentary: z.string().min(40),
  risks: z.array(z.string().min(10)),
  opportunities: z.array(z.string().min(10)),
  sourceAppendix: z.array(z.object({
    id: z.string(),
    title: z.string(),
    sourceName: z.string(),
    url: z.string().url()
  }))
});

export const metricsSchema = z.object({
  schemaValidity: z.number().min(0).max(1),
  sourceCoverage: z.number().min(0).max(1),
  evidenceCoverage: z.number().min(0).max(1),
  categoryDiversity: z.number().min(0).max(1),
  riskOpportunityCoverage: z.number().min(0).max(1),
  reportCompleteness: z.number().min(0).max(1)
});

export const traceStageSchema = z.object({
  name: z.string(),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
  durationMs: z.number().nonnegative(),
  inputCount: z.number().int().nonnegative(),
  outputCount: z.number().int().nonnegative(),
  warnings: z.array(z.string()),
  errors: z.array(z.string())
});

export const traceSchema = z.object({
  runId: z.string(),
  stages: z.array(traceStageSchema)
});

export type RawNewsItem = z.infer<typeof rawNewsItemSchema>;
export type NormalizedNewsItem = z.infer<typeof normalizedNewsItemSchema>;
export type InsightItem = z.infer<typeof insightItemSchema>;
export type ArticleBrief = z.infer<typeof articleBriefSchema>;
export type Analysis = z.infer<typeof analysisSchema>;
export type Metrics = z.infer<typeof metricsSchema>;
export type TraceStage = z.infer<typeof traceStageSchema>;
export type Trace = z.infer<typeof traceSchema>;
export type RiskLevel = z.infer<typeof riskLevelSchema>;
