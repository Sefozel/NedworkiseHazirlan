import { prisma } from "@/lib/prisma";
import type {
  AiNarrativeCacheProvider,
  AiNarrativeOutput,
  AiNarrativeProvider,
  AiNarrativeResult,
  AiNarrativeStatus,
} from "@/lib/neda-human-report/ai-narrative/types";

export type CachedAiNarrative = {
  cacheKey: string;
  applicationId?: string;
  candidateId?: string;
  provider: AiNarrativeProvider;
  model: string;
  promptVersion: string;
  schemaVersion: string;
  cacheVersion: string;
  inputHash: string;
  status: AiNarrativeStatus;
  output?: AiNarrativeOutput;
  fallbackReason?: string;
  validationWarnings?: string[];
  generatedAt: string;
  cachedAt: string;
  expiresAt?: string;
};

export type HumanReportAiCacheAdapter = {
  provider: AiNarrativeCacheProvider;
  activeProvider?: () => AiNarrativeCacheProvider;
  get(cacheKey: string): Promise<CachedAiNarrative | null>;
  set(record: CachedAiNarrative): Promise<void>;
  delete(cacheKey: string): Promise<void>;
};

const memoryStore = new Map<string, CachedAiNarrative>();

export function createMemoryHumanReportAiCache(): HumanReportAiCacheAdapter {
  return {
    provider: "memory",
    async get(cacheKey) {
      return memoryStore.get(cacheKey) ?? null;
    },
    async set(record) {
      memoryStore.set(record.cacheKey, record);
    },
    async delete(cacheKey) {
      memoryStore.delete(cacheKey);
    },
  };
}

export function clearMemoryHumanReportAiCache() {
  memoryStore.clear();
}

export function createPrismaHumanReportAiCache(): HumanReportAiCacheAdapter {
  return {
    provider: "prisma",
    async get(cacheKey) {
      const model = prismaCacheModel();
      if (!model) return null;
      const row = await model.findUnique({ where: { cacheKey } });
      return row ? rowToCachedAiNarrative(row) : null;
    },
    async set(record) {
      const model = prismaCacheModel();
      if (!model) throw new Error("NedaHumanReportAiCache Prisma model is unavailable.");
      await model.upsert({
        where: { cacheKey: record.cacheKey },
        update: rowFromCachedAiNarrative(record),
        create: rowFromCachedAiNarrative(record),
      });
    },
    async delete(cacheKey) {
      const model = prismaCacheModel();
      if (!model) return;
      await model.deleteMany({ where: { cacheKey } }).catch(() => undefined);
    },
  };
}

export function createDefaultHumanReportAiCacheAdapter(
  env: Partial<NodeJS.ProcessEnv> = process.env
): HumanReportAiCacheAdapter {
  if (env.NEDA_HUMAN_REPORT_AI_CACHE_PROVIDER === "memory") {
    return createMemoryHumanReportAiCache();
  }
  return createFallbackCacheAdapter(createPrismaHumanReportAiCache(), createMemoryHumanReportAiCache());
}

export function createFallbackCacheAdapter(
  primary: HumanReportAiCacheAdapter,
  fallback: HumanReportAiCacheAdapter
): HumanReportAiCacheAdapter {
  let activeProvider: AiNarrativeCacheProvider = primary.provider;
  return {
    provider: primary.provider,
    activeProvider: () => activeProvider,
    async get(cacheKey) {
      try {
        const primaryHit = await primary.get(cacheKey);
        if (primaryHit) {
          activeProvider = primary.provider;
          return primaryHit;
        }
      } catch {
        activeProvider = fallback.provider;
        return fallback.get(cacheKey);
      }
      activeProvider = fallback.provider;
      return fallback.get(cacheKey);
    },
    async set(record) {
      try {
        await primary.set(record);
        activeProvider = primary.provider;
      } catch {
        await fallback.set(record);
        activeProvider = fallback.provider;
      }
    },
    async delete(cacheKey) {
      await Promise.allSettled([primary.delete(cacheKey), fallback.delete(cacheKey)]);
    },
  };
}

export function cachedRecordToResult(
  record: CachedAiNarrative,
  cacheStatus: AiNarrativeResult["cacheStatus"],
  cacheKeyPreview: string,
  cacheProvider: AiNarrativeCacheProvider
): AiNarrativeResult {
  return {
    status: record.status,
    provider: record.provider,
    output: record.output,
    fallbackReason: record.fallbackReason,
    validationWarnings: record.validationWarnings,
    model: record.model,
    generatedAt: record.generatedAt,
    cacheStatus,
    cacheKeyPreview,
    cachedAt: record.cachedAt,
    cacheProvider,
  };
}

export function resultToCachedRecord(input: {
  cacheKey: string;
  applicationId?: string;
  candidateId?: string;
  provider: AiNarrativeProvider;
  model: string;
  promptVersion: string;
  schemaVersion: string;
  cacheVersion: string;
  inputHash: string;
  result: AiNarrativeResult;
  now: string;
  expiresAt?: string;
}): CachedAiNarrative {
  return {
    cacheKey: input.cacheKey,
    applicationId: input.applicationId,
    candidateId: input.candidateId,
    provider: input.provider,
    model: input.model,
    promptVersion: input.promptVersion,
    schemaVersion: input.schemaVersion,
    cacheVersion: input.cacheVersion,
    inputHash: input.inputHash,
    status: input.result.status,
    output: input.result.output,
    fallbackReason: input.result.fallbackReason,
    validationWarnings: input.result.validationWarnings,
    generatedAt: input.result.generatedAt ?? input.now,
    cachedAt: input.now,
    expiresAt: input.expiresAt,
  };
}

function prismaCacheModel() {
  return (prisma as unknown as { nedaHumanReportAiCache?: unknown })
    .nedaHumanReportAiCache as
    | {
        findUnique(args: unknown): Promise<unknown>;
        upsert(args: unknown): Promise<unknown>;
        deleteMany(args: unknown): Promise<unknown>;
      }
    | undefined;
}

function rowFromCachedAiNarrative(record: CachedAiNarrative) {
  return {
    cacheKey: record.cacheKey,
    applicationId: record.applicationId,
    candidateId: record.candidateId,
    provider: record.provider,
    model: record.model,
    promptVersion: record.promptVersion,
    schemaVersion: record.schemaVersion,
    cacheVersion: record.cacheVersion,
    inputHash: record.inputHash,
    status: record.status,
    outputJson: record.output ? JSON.stringify(record.output) : undefined,
    fallbackReason: record.fallbackReason,
    validationWarningsJson: record.validationWarnings
      ? JSON.stringify(record.validationWarnings)
      : undefined,
    generatedAt: new Date(record.generatedAt),
    expiresAt: record.expiresAt ? new Date(record.expiresAt) : undefined,
  };
}

function rowToCachedAiNarrative(row: unknown): CachedAiNarrative | null {
  if (!isRecord(row)) return null;
  return {
    cacheKey: String(row.cacheKey),
    applicationId: stringOrUndefined(row.applicationId),
    candidateId: stringOrUndefined(row.candidateId),
    provider: row.provider === "mock" ? "mock" : "openai",
    model: String(row.model),
    promptVersion: String(row.promptVersion),
    schemaVersion: String(row.schemaVersion),
    cacheVersion: String(row.cacheVersion),
    inputHash: String(row.inputHash),
    status: String(row.status) as AiNarrativeStatus,
    output:
      typeof row.outputJson === "string"
        ? safeJsonParse<AiNarrativeOutput>(row.outputJson)
        : undefined,
    fallbackReason: stringOrUndefined(row.fallbackReason),
    validationWarnings:
      typeof row.validationWarningsJson === "string"
        ? safeJsonParse<string[]>(row.validationWarningsJson)
        : undefined,
    generatedAt:
      row.generatedAt instanceof Date
        ? row.generatedAt.toISOString()
        : String(row.generatedAt),
    cachedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : new Date().toISOString(),
    expiresAt:
      row.expiresAt instanceof Date ? row.expiresAt.toISOString() : undefined,
  };
}

function safeJsonParse<T>(value: string): T | undefined {
  try {
    return JSON.parse(value) as T;
  } catch {
    return undefined;
  }
}

function stringOrUndefined(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
