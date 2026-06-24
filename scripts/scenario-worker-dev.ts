import { loadEnvConfig } from "@next/env";
import {
  cleanEnv,
  getAiScenarioGenerationConfig,
} from "../lib/ai-scenario-generation/env";
import { processDueScenarioGenerationJobs } from "../lib/scenario-generation-jobs";
import { processDueJobIntelligenceRuns } from "../lib/job-intelligence/runs";
import { prisma } from "../lib/prisma";

loadEnvConfig(process.cwd());

if (process.env.NODE_ENV === "production") {
  console.error("scenario-worker:dev refuses to run in production.");
  process.exit(1);
}

const intervalMs = Number(process.env.SCENARIO_WORKER_DEV_INTERVAL_MS ?? 5_000);
let running = false;
let stopped = false;

async function tick() {
  if (running || stopped) return;
  running = true;
  try {
    const result = await processDueScenarioGenerationJobs({ limit: 5 });
    const jobIntelligence = await processDueJobIntelligenceRuns({ limit: 2 });
    if (
      result.processed > 0 ||
      result.recoveredStale > 0 ||
      jobIntelligence.processed > 0
    ) {
      console.log(
        JSON.stringify({
          event: "scenario_worker_dev_tick",
          processed: result.processed,
          recoveredStale: result.recoveredStale,
          results: result.results.map((item) => ({
            jobId: item.jobId,
            previousStatus: item.previousStatus,
            status: item.status,
            attemptCount: item.attemptCount,
            failureCode: item.failureCode,
              nextAttemptAt: item.nextAttemptAt,
            })),
          jobIntelligenceProcessed: jobIntelligence.processed,
          jobIntelligenceQueued: jobIntelligence.queued,
        })
      );
    }
  } catch (error) {
    console.error("scenario_worker_dev_tick_failed", error);
  } finally {
    running = false;
  }
}

async function shutdown() {
  stopped = true;
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log(
  `scenario-worker:dev started; polling due scenario jobs every ${intervalMs}ms`
);
const aiScenarioConfig = getAiScenarioGenerationConfig();
console.log(
  JSON.stringify({
    event: "scenario_worker_dev_config",
    provider: aiScenarioConfig.provider,
    model: aiScenarioConfig.model,
    hasAiScenarioKey: Boolean(cleanEnv(process.env.AI_SCENARIO_API_KEY)),
    hasOpenAiKey: Boolean(cleanEnv(process.env.OPENAI_API_KEY)),
  })
);
void tick();
setInterval(() => void tick(), intervalMs);
