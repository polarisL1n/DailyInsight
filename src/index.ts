import { runDailyInsight } from "./harness/runner.js";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const useLiveData = process.argv.includes("--live");

runDailyInsight(useLiveData ? {
  runId: `${new Date().toISOString().slice(0, 10)}.live`,
  inputPath: join(rootDir, "data/raw/ai-news.live.json"),
  outputLabel: "live"
} : undefined).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
