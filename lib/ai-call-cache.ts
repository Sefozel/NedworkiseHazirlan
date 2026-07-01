import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

export type OpenAiCallCacheScope =
  | "job_intelligence"
  | "evaluation_plan"
  | "scenario_generation"
  | "scenario_work_pack";

export type OpenAiCallCacheIdentity = {
  cacheScope: OpenAiCallCacheScope;
  inputHash: string;
  model: string;
  promptVersion: string;
  schemaVersion: string;
  frameworkVersion?: string | null;
  companyContextHash?: string | null;
  jobTextHash?: string | null;
  payloadHash?: string | null;
};

export type CacheValidation<T> =
  | { success: true; data: T }
  | { success: false; error?: string };

export type OpenAiCallCacheHit<T> = {
  cacheKey: string;
  responseJson: T;
  metadataJson?: unknown;
};

export function sha256Text(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function sha256Json(value: unknown) {
  return sha256Text(stableJsonStringify(value));
}

export function normalizeTextForCache(value: string) {
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

export function stableJsonStringify(value: unknown) {
  return JSON.stringify(stableValue(value));
}

export function buildOpenAiCallCacheKey(identity: OpenAiCallCacheIdentity) {
  return `openai:${identity.cacheScope}:${sha256Json(normalizeIdentity(identity))}`;
}

export function isOpenAiCacheBypass(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  return body.forceRefresh === true || body.bypassCache === true;
}

export function logOpenAiCacheBypass(identity: OpenAiCallCacheIdentity) {
  console.info("[AI CACHE BYPASS]", {
    scope: identity.cacheScope,
    cacheKey: buildOpenAiCallCacheKey(identity).slice(0, 32),
    model: identity.model,
    promptVersion: identity.promptVersion,
    schemaVersion: identity.schemaVersion,
  });
}

export async function readOpenAiCallCache<T>({
  identity,
  validate,
  now = () => new Date(),
}: {
  identity: OpenAiCallCacheIdentity;
  validate: (value: unknown) => CacheValidation<T>;
  now?: () => Date;
}): Promise<OpenAiCallCacheHit<T> | null> {
  const cacheKey = buildOpenAiCallCacheKey(identity);
  const row = await prisma.openAiCallCache.findUnique({
    where: { cacheKey },
  });
  if (!row) {
    console.info("[AI CACHE MISS]", {
      scope: identity.cacheScope,
      cacheKey: cacheKey.slice(0, 32),
      reason: "not_found",
    });
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(row.responseJson);
  } catch {
    console.warn("[AI CACHE MISS]", {
      scope: identity.cacheScope,
      cacheKey: cacheKey.slice(0, 32),
      reason: "cached_response_json_invalid",
    });
    return null;
  }

  const validation = validate(parsed);
  if (!validation.success) {
    console.warn("[AI CACHE MISS]", {
      scope: identity.cacheScope,
      cacheKey: cacheKey.slice(0, 32),
      reason: "cached_response_schema_invalid",
      error: validation.error,
    });
    return null;
  }

  await prisma.openAiCallCache.update({
    where: { cacheKey },
    data: {
      lastHitAt: now(),
      hitCount: { increment: 1 },
    },
  });

  console.info("[AI CACHE HIT]", {
    scope: identity.cacheScope,
    cacheKey: cacheKey.slice(0, 32),
    model: identity.model,
    promptVersion: identity.promptVersion,
    schemaVersion: identity.schemaVersion,
  });

  return {
    cacheKey,
    responseJson: validation.data,
    metadataJson: parseOptionalJson(row.metadataJson),
  };
}

export async function writeOpenAiCallCache({
  identity,
  responseJson,
  metadataJson,
  overwrite = false,
}: {
  identity: OpenAiCallCacheIdentity;
  responseJson: unknown;
  metadataJson?: unknown;
  overwrite?: boolean;
}) {
  const cacheKey = buildOpenAiCallCacheKey(identity);
  const data = {
    cacheKey,
    cacheScope: identity.cacheScope,
    inputHash: identity.inputHash,
    model: identity.model,
    promptVersion: identity.promptVersion,
    schemaVersion: identity.schemaVersion,
    frameworkVersion: identity.frameworkVersion ?? null,
    companyContextHash: identity.companyContextHash ?? null,
    jobTextHash: identity.jobTextHash ?? null,
    payloadHash: identity.payloadHash ?? null,
    responseJson: JSON.stringify(responseJson),
    metadataJson: metadataJson === undefined ? null : JSON.stringify(metadataJson),
  };

  try {
    if (overwrite) {
      await prisma.openAiCallCache.upsert({
        where: { cacheKey },
        create: data,
        update: {
          responseJson: data.responseJson,
          metadataJson: data.metadataJson,
          model: data.model,
          promptVersion: data.promptVersion,
          schemaVersion: data.schemaVersion,
          frameworkVersion: data.frameworkVersion,
          companyContextHash: data.companyContextHash,
          jobTextHash: data.jobTextHash,
          payloadHash: data.payloadHash,
        },
      });
    } else {
      await prisma.openAiCallCache.create({ data });
    }
    console.info("[AI CACHE STORE]", {
      scope: identity.cacheScope,
      cacheKey: cacheKey.slice(0, 32),
      status: overwrite ? "upserted" : "created",
    });
    return { status: overwrite ? "upserted" : "created", cacheKey } as const;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      console.info("[AI CACHE STORE]", {
        scope: identity.cacheScope,
        cacheKey: cacheKey.slice(0, 32),
        status: "skipped_duplicate",
      });
      return { status: "skipped_duplicate", cacheKey } as const;
    }
    throw error;
  }
}

function normalizeIdentity(identity: OpenAiCallCacheIdentity) {
  return {
    cacheScope: identity.cacheScope,
    inputHash: identity.inputHash,
    model: identity.model,
    promptVersion: identity.promptVersion,
    schemaVersion: identity.schemaVersion,
    frameworkVersion: identity.frameworkVersion ?? null,
    companyContextHash: identity.companyContextHash ?? null,
    jobTextHash: identity.jobTextHash ?? null,
    payloadHash: identity.payloadHash ?? null,
  };
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  return Object.keys(record)
    .sort()
    .reduce<Record<string, unknown>>((out, key) => {
      const item = record[key];
      if (item !== undefined) out[key] = stableValue(item);
      return out;
    }, {});
}

function parseOptionalJson(value: string | null) {
  if (!value) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function isUniqueConstraintError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  return "code" in error && (error as { code?: unknown }).code === "P2002";
}
