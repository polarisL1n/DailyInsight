import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getRuntimeConfig } from "../config/env.js";
import { fetchTavilyNews } from "../providers/tavily.js";

const rootDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

export async function ingestLiveNews(): Promise<void> {
  const config = getRuntimeConfig();
  if (!config.tavilyApiKey) {
    throw new Error("Missing TAVILY_API_KEY. Set it before running npm run ingest:live.");
  }

  const outputPath = join(rootDir, "data/raw/ai-news.live.json");
  const items = await fetchTavilyNews({
    apiKey: config.tavilyApiKey,
    maxItems: config.newsLimit,
    days: config.tavilyDays
  });

  if (items.length < 10) {
    throw new Error(`Tavily returned only ${items.length} usable AI news item(s). Adjust queries or source policy before submitting.`);
  }

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(items, null, 2)}\n`);
  console.log(`Wrote ${items.length} live AI news item(s) to ${outputPath}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  ingestLiveNews().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
