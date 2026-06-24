import { prisma } from "../lib/prisma";

if (process.env.NODE_ENV === "production") {
  console.error("This repair script refuses to run in production.");
  process.exit(1);
}

const apply = process.argv.includes("--apply");

async function run() {
  const candidates = await prisma.scenarioGenerationJob.findMany({
    where: {
      status: "FALLBACK_READY",
      attemptCount: 0,
      OR: [
        { lastFailureCode: { in: ["MAX_ATTEMPTS_EXCEEDED", "ATTEMPT_LIMIT_REACHED"] } },
        { lastFailureSummary: { contains: "attempt limit" } },
        { lastFailureSummary: { contains: "configured limit" } },
      ],
    },
    orderBy: { createdAt: "asc" },
  });

  const repairable = [];
  for (const job of candidates) {
    const attemptCount = await prisma.aiScenarioGenerationAttempt.count({
      where: { scenarioGenerationJobId: job.id },
    });
    if (attemptCount === 0) repairable.push(job);
  }

  console.log(
    JSON.stringify(
      {
        mode: apply ? "apply" : "dry-run",
        repairableCount: repairable.length,
        jobs: repairable.map((job) => ({
          id: job.id,
          jobAnalysisId: job.jobAnalysisId,
          status: job.status,
          attemptCount: job.attemptCount,
          lastFailureCode: job.lastFailureCode,
          lastFailureSummary: job.lastFailureSummary,
        })),
      },
      null,
      2
    )
  );

  if (!apply || repairable.length === 0) return;

  const now = new Date();
  await prisma.scenarioGenerationJob.updateMany({
    where: { id: { in: repairable.map((job) => job.id) } },
    data: {
      status: "QUEUED",
      lastFailureCode: null,
      lastFailureSummary: null,
      provider: null,
      model: null,
      promptVersion: null,
      schemaVersion: null,
      failedAt: null,
      notifiedAt: null,
      completedAt: null,
      nextAttemptAt: now,
      durationMs: null,
      normalizationOutcome: null,
      generatedScenarioCount: null,
      acceptedScenarioCount: null,
    },
  });
}

run()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
