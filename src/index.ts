import { runDailyInsight } from "./harness/runner.js";

runDailyInsight().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
