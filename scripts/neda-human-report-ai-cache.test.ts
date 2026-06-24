import assert from "node:assert/strict";
import {
  buildAiNarrativeInput,
  generateNedaHumanReportWithAi,
} from "../lib/neda-human-report/ai-narrative/generator";
import { buildSafeAiNarrativeDebugInfo } from "../lib/neda-human-report/ai-narrative/debug";
import {
  clearMemoryHumanReportAiCache,
  createPrismaHumanReportAiCache,
} from "../lib/neda-human-report/ai-narrative/cache";
import {
  buildHumanReportAiCacheKey,
  stableStringify,
} from "../lib/neda-human-report/ai-narrative/cache-key";
import { NEDA_HUMAN_REPORT_AI_PROMPT_VERSION } from "../lib/neda-human-report/ai-narrative/prompt";
import { NEDA_HUMAN_REPORT_AI_SCHEMA_VERSION } from "../lib/neda-human-report/ai-narrative/schema";
import { generateNedaHumanReport } from "../lib/neda-human-report/generator";
import type { AiNarrativeOutput } from "../lib/neda-human-report/ai-narrative/types";
import type { NedaHumanReportInput } from "../lib/neda-human-report/types";

const TEST_RUN_ID = `cache-${Date.now()}-${process.pid}`;

function baseInput(
  id: string,
  overrides: Partial<NedaHumanReportInput> = {}
): NedaHumanReportInput {
  return {
    applicationId: `${TEST_RUN_ID}-${id}`,
    candidateId: `${TEST_RUN_ID}-${id}-candidate`,
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    overallFit: 91,
    segment: "A",
    evidenceConfidence: "HIGH",
    candidateAnswers: [
      "Permission state için source of truth, rollback ve reconciliation planı gerekir.",
    ],
    strongSignals: [
      "source of truth ve permission contract açık",
      "rollback ve reconciliation üretim planına bağlanıyor",
    ],
    weakSignals: [],
    missingSignals: [],
    detectedRisks: [],
    shortAnswerCalibration: {
      evidenceDensityOverall: "high",
      hardTechnicalAnchorCount: 6,
      overallAnswerClass: "long_strong",
      followUpSeverity: "soft",
    },
    ...overrides,
  };
}

function validAiOutput(overrides: Partial<AiNarrativeOutput> = {}): AiNarrativeOutput {
  return {
    humanSummary:
      "Mevcut cevaplara göre aday permission state problemini sistem ilişkisi üzerinden ele alıyor. Source of truth kararını API contract ve rollback planıyla bağlaması olumlu. Görüşmede bu kararların gerçek incident örneğiyle doğrulanması yeterli olur.",
    thinkingStyle:
      "Aday problemi tek bir UI davranışı olarak değil, backend permission state ve feature flag etkisiyle birlikte okuyor. Kanıt sırası büyük ölçüde anlaşılır.",
    positiveSignals: [
      "Source of truth kararını permission state üzerinden kuruyor.",
      "Rollback ve reconciliation ihtiyacını production riskiyle ilişkilendiriyor.",
    ],
    mainRisks: [
      "Migration/backfill etkisinin gerçek örnekle doğrulanması gerekir.",
      "Monitoring sinyalinin hangi metrikle kurulacağı görüşmede netleşmeli.",
    ],
    firstVerificationPoint:
      "Permission state tutarsızlığında hangi kaydın doğru kabul edileceği ilk doğrulama noktası olmalı.",
    recommendedInterviewQuestions: [
      "Permission state tutarsızlığında hangi kaydı source of truth kabul edersin?",
      "Feature flag açık ama billing plan eski görünüyorsa rollback kararını nasıl verirsin?",
      "Bu hatayı tekrar yaşamamak için hangi contract testini ekip standardı yaparsın?",
    ],
    voiceInterviewContext:
      "İlk soru source of truth kararı üzerinden başlamalı. Aday genel cevap verirse API response, DB kaydı ve correlation id sırası açtırılmalı.",
    segmentReasoning: {
      summary:
        "A segmenti, adayın permission state ve production rollback kararlarını somut kanıtlarla ilişkilendirmesine dayanıyor.",
      interpretation:
        "Firma açısından aday üst öncelikli değerlendirilebilir; kritik kararlar görüşmede örnekle doğrulanmalıdır.",
    },
    selectionReasoning: {
      reason:
        "Bu aday yazılı cevapta source of truth, rollback ve reconciliation kararlarını bağlamsal şekilde kurduğu için mevcut yazılı cevap kanıtlarına göre değerli görünüyor.",
      whyWorthReviewing:
        "Mevcut yazılı cevap kanıtlarına göre production readiness kararlarını somut teknik kanıta bağlıyor.",
    },
    finalRecommendationReasoning:
      "Liste önceliği korunur; sıradaki aksiyon mevcut karar alanları değiştirilmeden görüşmede doğrulama üzerinden ilerlemelidir.",
    doNotOverclaim: [
      "Segment ve görüşme aksiyonunu değiştirme.",
      "Verify Voice yoksa sözlü sahiplenme doğrulanmış gibi konuşma.",
    ],
    ...overrides,
  };
}

function cacheKeyFor(input: NedaHumanReportInput, model = "mock-v1") {
  const report = generateNedaHumanReport(input);
  return buildHumanReportAiCacheKey({
    aiInput: buildAiNarrativeInput(input, report),
    provider: "mock",
    model,
  });
}

async function cleanup(input: NedaHumanReportInput, model = "mock-v1") {
  await createPrismaHumanReportAiCache().delete(cacheKeyFor(input, model).cacheKey);
  clearMemoryHumanReportAiCache();
}

async function assertPrismaCacheMissHitAndRestart() {
  const input = baseInput("prisma-hit");
  const cacheAdapter = createPrismaHumanReportAiCache();
  await cleanup(input);
  let calls = 0;

  const first = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_MODEL: "mock-v1",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_PROVIDER: "prisma",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      humanSummary:
        "Cached AI summary v1. Source of truth görüşmede doğrulanmalı. Rollback kararı örnekle açılmalı.",
    }),
    cacheAdapter,
    onMockGenerate: () => calls++,
    now: () => "2026-05-31T10:00:00.000Z",
  });

  const second = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_MODEL: "mock-v1",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_PROVIDER: "prisma",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      humanSummary: "This should not be used. Source of truth görüşmede doğrulanmalı. Rollback kararı örnekle açılmalı.",
    }),
    cacheAdapter,
    onMockGenerate: () => calls++,
    now: () => "2026-05-31T10:05:00.000Z",
  });

  clearMemoryHumanReportAiCache();
  const afterRestart = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_MODEL: "mock-v1",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_PROVIDER: "prisma",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      humanSummary: "This should not be used after restart either. Source of truth doğrulanmalı.",
    }),
    cacheAdapter: createPrismaHumanReportAiCache(),
    onMockGenerate: () => calls++,
    now: () => "2026-05-31T10:10:00.000Z",
  });

  assert.equal(calls, 1);
  assert.equal(first.aiNarrative.cacheStatus, "miss_generated");
  assert.equal(first.aiNarrative.cacheProvider, "prisma");
  assert.equal(second.aiNarrative.cacheStatus, "hit");
  assert.equal(second.aiNarrative.cacheProvider, "prisma");
  assert.equal(afterRestart.aiNarrative.cacheStatus, "hit");
  assert.equal(afterRestart.aiNarrative.cacheProvider, "prisma");
  assert.equal(second.aiNarrative.generatedAt, first.aiNarrative.generatedAt);
  assert.equal(afterRestart.aiNarrative.generatedAt, first.aiNarrative.generatedAt);
  assert.equal(afterRestart.report.humanSummary, first.report.humanSummary);

  const record = await cacheAdapter.get(cacheKeyFor(input).cacheKey);
  assert.ok(record);
  assert.equal(record.status, "success");
}

function assertCacheKeyStableAndVersioned() {
  const inputA = baseInput("stable", {
    strongSignals: ["source of truth", "rollback"],
    weakSignals: ["monitoring netleşmeli"],
  });
  const inputB = {
    ...baseInput("stable"),
    weakSignals: ["monitoring netleşmeli"],
    strongSignals: ["source of truth", "rollback"],
  };
  const keyA = cacheKeyFor(inputA);
  const keyB = cacheKeyFor(inputB);

  assert.equal(keyA.cacheKey, keyB.cacheKey);
  assert.equal(stableStringify({ b: 1, a: 2 }), stableStringify({ a: 2, b: 1 }));
  assert.match(keyA.cacheKey, new RegExp(NEDA_HUMAN_REPORT_AI_PROMPT_VERSION));
  assert.match(keyA.cacheKey, new RegExp(NEDA_HUMAN_REPORT_AI_SCHEMA_VERSION));
  assert.notEqual(keyA.cacheKey, cacheKeyFor(inputA, "mock-v2").cacheKey);
  assert.notEqual(
    keyA.cacheKey,
    cacheKeyFor(baseInput("stable", { overallFit: 88 })).cacheKey
  );
}

async function assertValidationFailureCachedInPrisma() {
  const input = baseInput("validation-failure");
  const cacheAdapter = createPrismaHumanReportAiCache();
  await cleanup(input);
  let calls = 0;

  const first = await generateNedaHumanReportWithAi(input, {
    env: { NEDA_HUMAN_REPORT_AI_ENABLED: "true", NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true" },
    provider: "mock",
    mockOutput: validAiOutput({
      humanSummary: "Aday kesinlikle güçlü senior ve işe alınmalı.",
    }),
    cacheAdapter,
    onMockGenerate: () => calls++,
  });
  const second = await generateNedaHumanReportWithAi(input, {
    env: { NEDA_HUMAN_REPORT_AI_ENABLED: "true", NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true" },
    provider: "mock",
    mockOutput: validAiOutput(),
    cacheAdapter: createPrismaHumanReportAiCache(),
    onMockGenerate: () => calls++,
  });

  assert.equal(calls, 1);
  assert.equal(first.aiNarrative.status, "fallback_validation_failed");
  assert.equal(second.aiNarrative.status, "fallback_validation_failed");
  assert.equal(second.aiNarrative.cacheStatus, "failure_cached");
  assert.equal(second.aiNarrative.cacheProvider, "prisma");

  const record = await cacheAdapter.get(cacheKeyFor(input, "mock").cacheKey);
  assert.ok(record);
  assert.equal(record.output, undefined);
}

async function assertProviderErrorNegativeCachedInPrisma() {
  const input = baseInput("provider-error");
  const cacheAdapter = createPrismaHumanReportAiCache();
  await cleanup(input);
  let calls = 0;

  const first = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_FAILURE_TTL_MS: "300000",
    },
    provider: "mock",
    mockProviderError: true,
    cacheAdapter,
    onMockGenerate: () => calls++,
  });
  const second = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_FAILURE_TTL_MS: "300000",
    },
    provider: "mock",
    mockOutput: validAiOutput(),
    cacheAdapter: createPrismaHumanReportAiCache(),
    onMockGenerate: () => calls++,
  });

  assert.equal(calls, 1);
  assert.equal(first.aiNarrative.status, "fallback_provider_error");
  assert.equal(second.aiNarrative.status, "fallback_provider_error");
  assert.equal(second.aiNarrative.cacheStatus, "failure_cached");
}

async function assertSensitiveDataNotCachedOrDebugged() {
  const input = baseInput("sensitive", {
    candidateAnswers: [
      "Aday e-posta test@example.com yazdı ama cache raw cevap saklamamalı.",
    ],
  });
  const cacheAdapter = createPrismaHumanReportAiCache();
  await cleanup(input);

  await generateNedaHumanReportWithAi(input, {
    env: { NEDA_HUMAN_REPORT_AI_ENABLED: "true", NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true" },
    provider: "mock",
    mockOutput: validAiOutput(),
    cacheAdapter,
  });

  const key = cacheKeyFor(input, "mock");
  const record = await cacheAdapter.get(key.cacheKey);
  const text = JSON.stringify(record);

  assert.ok(record);
  assert.doesNotMatch(text, /OPENAI_API_KEY|sk-|rawPrompt|rawProviderResponse|test@example.com/i);
  assert.doesNotMatch(text, /Aday e-posta/i);

  const debug = buildSafeAiNarrativeDebugInfo(
    {
      status: "success",
      provider: "openai",
      model: "gpt-4.1-mini",
      cacheStatus: "hit",
      cacheKeyPreview: key.cacheKey,
      generatedAt: "2026-05-31T10:00:00.000Z",
      cachedAt: "2026-05-31T10:00:00.000Z",
      cacheProvider: "prisma",
    },
    {
      NODE_ENV: "development",
      NEXT_PUBLIC_NEDA_HUMAN_REPORT_DEBUG: "true",
    }
  );
  assert.equal(debug?.cacheStatus, "hit");
  assert.equal(debug?.cacheProvider, "prisma");
  assert.notEqual(debug?.cacheKeyPreview, key.cacheKey);
  assert.ok((debug?.cacheKeyPreview ?? "").length <= 16);
}

async function assertDecisionImmutabilityWithCachedAi() {
  const input = baseInput("immutability");
  const cacheAdapter = createPrismaHumanReportAiCache();
  await cleanup(input);
  const deterministic = generateNedaHumanReport(input);

  await generateNedaHumanReportWithAi(input, {
    env: { NEDA_HUMAN_REPORT_AI_ENABLED: "true", NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true" },
    provider: "mock",
    mockOutput: validAiOutput(),
    cacheAdapter,
  });
  const cached = await generateNedaHumanReportWithAi(input, {
    env: { NEDA_HUMAN_REPORT_AI_ENABLED: "true", NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "true" },
    provider: "mock",
    mockOutput: validAiOutput({ humanSummary: "Different output should not be used." }),
    cacheAdapter: createPrismaHumanReportAiCache(),
  });

  assert.equal(cached.report.segmentReasoning.segment, deterministic.segmentReasoning.segment);
  assert.equal(
    cached.report.finalRecommendation.listPriority,
    deterministic.finalRecommendation.listPriority
  );
  assert.equal(
    cached.report.finalRecommendation.interviewAction,
    deterministic.finalRecommendation.interviewAction
  );
}

async function main() {
  await assertPrismaCacheMissHitAndRestart();
  assertCacheKeyStableAndVersioned();
  await assertValidationFailureCachedInPrisma();
  await assertProviderErrorNegativeCachedInPrisma();
  await assertSensitiveDataNotCachedOrDebugged();
  await assertDecisionImmutabilityWithCachedAi();

  console.log("neda-human-report-ai-cache.test.ts passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
