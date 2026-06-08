import {
  analysisSchema,
  insightItemSchema,
  normalizedNewsItemSchema,
  rawNewsItemSchema,
  type Analysis,
  type InsightItem,
  type NormalizedNewsItem,
  type RawNewsItem
} from "./schema.js";
import type { z } from "zod";

export type ValidationResult<T> = {
  valid: T[];
  invalid: Array<{ index: number; errors: string[]; value: unknown }>;
};

export function validateRawNewsItems(items: unknown[]): ValidationResult<RawNewsItem> {
  return validateList(items, rawNewsItemSchema);
}

export function validateNormalizedNewsItems(items: unknown[]): ValidationResult<NormalizedNewsItem> {
  return validateList(items, normalizedNewsItemSchema);
}

export function validateInsightItems(items: unknown[]): ValidationResult<InsightItem> {
  return validateList(items, insightItemSchema);
}

export function validateAnalysis(value: unknown): Analysis {
  return analysisSchema.parse(value);
}

function validateList<T>(items: unknown[], schema: z.ZodType<T>): ValidationResult<T> {
  const valid: T[] = [];
  const invalid: ValidationResult<T>["invalid"] = [];

  items.forEach((value, index) => {
    const result = schema.safeParse(value);
    if (result.success) {
      valid.push(result.data);
      return;
    }

    invalid.push({
      index,
      value,
      errors: result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    });
  });

  return { valid, invalid };
}
