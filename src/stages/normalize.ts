import { createHash } from "node:crypto";
import type { NormalizedNewsItem, RawNewsItem } from "../core/schema.js";

export function normalizeNewsItems(items: RawNewsItem[]): NormalizedNewsItem[] {
  const seen = new Set<string>();
  const normalized: NormalizedNewsItem[] = [];

  for (const item of items) {
    const duplicateKey = createDuplicateKey(item);
    if (seen.has(duplicateKey)) continue;
    seen.add(duplicateKey);

    const publishedAt = normalizeDate(item.publishedAt);
    const language = item.language ?? detectLanguage(`${item.title} ${item.body}`);
    const id = createId(`${item.sourceName}:${item.title}:${publishedAt}`);

    normalized.push({
      ...item,
      id,
      publishedAt,
      language,
      tags: [...new Set(item.tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))],
      duplicateKey
    });
  }

  return normalized;
}

export function normalizeDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date: ${value}`);
  }
  return date.toISOString();
}

export function detectLanguage(text: string): "zh" | "en" {
  return /[\u4e00-\u9fff]/.test(text) ? "zh" : "en";
}

export function createDuplicateKey(item: Pick<RawNewsItem, "title" | "sourceName">): string {
  return `${slugify(item.sourceName)}:${slugify(item.title).slice(0, 80)}`;
}

function createId(value: string): string {
  return createHash("sha1").update(value).digest("hex").slice(0, 10);
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-|-$/g, "");
}
