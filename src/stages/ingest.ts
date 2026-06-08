import { readFile } from "node:fs/promises";
import type { RawNewsItem } from "../core/schema.js";
import { validateRawNewsItems } from "../core/validation.js";

export async function ingestNews(path: string): Promise<RawNewsItem[]> {
  const content = await readFile(path, "utf8");
  const parsed = JSON.parse(content) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("Raw news file must contain a JSON array.");
  }

  const result = validateRawNewsItems(parsed);
  if (result.invalid.length > 0) {
    throw new Error(`Raw news validation failed for ${result.invalid.length} item(s).`);
  }

  return result.valid;
}
