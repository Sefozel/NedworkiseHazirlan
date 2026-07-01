import { prisma } from "@/lib/prisma";
import { getAiPromptRegistry } from "@/lib/admin/ai-prompt-registry";
import {
  dateToIso,
  increment,
  normalizeWorkPackSource,
  parseJsonSafe,
  toDistribution,
} from "@/lib/admin/admin-utils";

export async function getAdminAiPromptsPage() {
  const registry = getAiPromptRegistry();
  const cacheRows = await prisma.openAiCallCache.findMany({
    select: {
      cacheScope: true,
      model: true,
      promptVersion: true,
      schemaVersion: true,
      createdAt: true,
      updatedAt: true,
      lastHitAt: true,
      hitCount: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 250,
  });
  const lastByScope = new Map<string, string>();
  const hitCountByScope = new Map<string, number>();
  for (const row of cacheRows) {
    if (!lastByScope.has(row.cacheScope)) {
      lastByScope.set(row.cacheScope, dateToIso(row.updatedAt) ?? "");
    }
    hitCountByScope.set(row.cacheScope, (hitCountByScope.get(row.cacheScope) ?? 0) + row.hitCount);
  }
  return registry.map((item) => ({
    ...item,
    lastUsedAt: lastByScope.get(item.cacheScope) ?? null,
    cacheHitCount: hitCountByScope.get(item.cacheScope) ?? 0,
  }));
}

export async function getAdminAiOperationsStats() {
  const [cacheRows, attempts, packages] = await Promise.all([
    prisma.openAiCallCache.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    prisma.aiScenarioGenerationAttempt.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.scenarioPackage.findMany({
      select: {
        id: true,
        title: true,
        scenarioDataPackSource: true,
        scenarioDataPackEvaluationJson: true,
        scenarioDataPackGeneratedAt: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
  ]);

  const scopeMap = new Map<string, number>();
  const modelMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();
  const fallbackMap = new Map<string, number>();
  const repairMap = new Map<string, number>();
  const validationErrorMap = new Map<string, number>();

  for (const row of cacheRows) {
    increment(scopeMap, row.cacheScope);
    increment(modelMap, row.model);
  }
  for (const pack of packages) {
    increment(sourceMap, normalizeWorkPackSource(pack.scenarioDataPackSource));
    const evaluation = parseJsonSafe(pack.scenarioDataPackEvaluationJson);
    const metadata =
      evaluation && typeof evaluation === "object"
        ? (evaluation as Record<string, unknown>).generationMetadata
        : null;
    if (metadata && typeof metadata === "object") {
      const raw = metadata as Record<string, unknown>;
      if (typeof raw.fallbackReason === "string" && raw.fallbackReason) {
        increment(fallbackMap, raw.fallbackReason);
      }
      if (typeof raw.repairCount === "number") {
        increment(repairMap, String(raw.repairCount));
      }
      const report = raw.validationReport as Record<string, unknown> | undefined;
      if (Array.isArray(report?.errors)) {
        for (const error of report.errors.slice(0, 5)) increment(validationErrorMap, String(error));
      }
    }
  }

  const lastErrors = attempts
    .filter((attempt) => attempt.status === "FAILED" || attempt.errorMessage)
    .slice(0, 15)
    .map((attempt) => ({
      id: attempt.id,
      jobAnalysisId: attempt.jobAnalysisId,
      model: attempt.model,
      promptVersion: attempt.promptVersion,
      schemaVersion: attempt.schemaVersion,
      status: attempt.status,
      errorMessage: attempt.errorMessage,
      createdAt: dateToIso(attempt.createdAt),
    }));

  return {
    generatedAt: new Date().toISOString(),
    cacheSummary: {
      totalEntries: cacheRows.length,
      totalHits: cacheRows.reduce((sum, row) => sum + row.hitCount, 0),
      scopes: toDistribution(scopeMap),
      models: toDistribution(modelMap),
    },
    workPackSources: toDistribution(sourceMap),
    fallbackReasons: toDistribution(fallbackMap, 10),
    repairCounts: toDistribution(repairMap),
    validationErrors: toDistribution(validationErrorMap, 10),
    lastErrors,
    recentCacheEntries: cacheRows.slice(0, 30).map((row) => ({
      id: row.id,
      cacheScope: row.cacheScope,
      model: row.model,
      promptVersion: row.promptVersion,
      schemaVersion: row.schemaVersion,
      frameworkVersion: row.frameworkVersion,
      createdAt: dateToIso(row.createdAt),
      updatedAt: dateToIso(row.updatedAt),
      lastHitAt: dateToIso(row.lastHitAt),
      hitCount: row.hitCount,
    })),
    recentWorkPacks: packages.slice(0, 30).map((pack) => ({
      id: pack.id,
      title: pack.title,
      source: normalizeWorkPackSource(pack.scenarioDataPackSource),
      generatedAt: dateToIso(pack.scenarioDataPackGeneratedAt),
    })),
  };
}
