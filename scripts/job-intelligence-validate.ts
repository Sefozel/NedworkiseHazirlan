import { prisma } from "../lib/prisma";
import {
  getLatestValidationReport,
  validateJobIntelligenceRun,
  validationSummary,
} from "../lib/job-intelligence/validation";

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const runId = argString(args["run-id"], "");
  const allCompleted = Boolean(args["all-completed"]);
  const limit = positiveNumberArg(args.limit, 10);
  const dryRun = Boolean(args["dry-run"]);

  if (!runId && !allCompleted) {
    throw new Error(
      "Usage: npm run job-intelligence:validate -- --run-id <run-id> OR --all-completed --limit 10 [--dry-run]"
    );
  }

  if (runId) {
    if (dryRun) {
      console.log(JSON.stringify({ dryRun, runId }, null, 2));
      return;
    }
    const row = await validateJobIntelligenceRun({ runId, forceNew: true });
    const report = await getLatestValidationReport(runId);
    console.log(JSON.stringify({ validationRun: row, summary: validationSummary(report) }, null, 2));
    return;
  }

  const runs = await prisma.jobIntelligenceRun.findMany({
    where: { status: "completed", outputJson: { not: null } },
    orderBy: { completedAt: "desc" },
    take: limit,
  });
  const results = [];
  for (const run of runs) {
    if (dryRun) {
      results.push({ runId: run.id, dryRun: true });
      continue;
    }
    const validationRun = await validateJobIntelligenceRun({ runId: run.id });
    results.push({
      runId: run.id,
      validationRunId: validationRun.id,
      status: validationRun.status,
    });
  }
  console.log(JSON.stringify({ dryRun, processed: results.length, results }, null, 2));
}

function parseArgs(argv: string[]) {
  const args: Record<string, string | boolean> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
      continue;
    }
    args[key] = next;
    index += 1;
  }
  return args;
}

function argString(value: string | boolean | undefined, fallback: string) {
  return typeof value === "string" ? value : fallback;
}

function positiveNumberArg(value: string | boolean | undefined, fallback: number) {
  if (typeof value !== "string") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
