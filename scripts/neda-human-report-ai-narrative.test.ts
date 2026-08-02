import assert from "node:assert/strict";
import {
  generateNedaHumanReportWithAi,
  buildAiNarrativeInput,
} from "../lib/neda-human-report/ai-narrative/generator";
import {
  buildSafeAiNarrativeDebugInfo,
  shouldShowHumanReportAiDebug,
} from "../lib/neda-human-report/ai-narrative/debug";
import { generateNedaHumanReport } from "../lib/neda-human-report/generator";
import { formatHumanReportForCompanyDisplay } from "../lib/neda-human-report/display";
import { validateAiNarrativeOutput } from "../lib/neda-human-report/ai-narrative/validator";
import { generateAiNarrativeWithOpenAI } from "../lib/neda-human-report/ai-narrative/openai-client";
import { buildHumanReportAiCacheKey } from "../lib/neda-human-report/ai-narrative/cache-key";
import { getNedaOpenAiLanePolicy } from "../lib/openai-model-policy";
import type { AiNarrativeOutput } from "../lib/neda-human-report/ai-narrative/types";
import type { NedaHumanReportInput } from "../lib/neda-human-report/types";

function baseInput(
  overrides: Partial<NedaHumanReportInput> = {}
): NedaHumanReportInput {
  return {
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    overallFit: 91,
    segment: "A",
    evidenceConfidence: "HIGH",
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
        "Bu aday yazılı cevapta source of truth, rollback ve reconciliation kararlarını bağlamsal şekilde kurduğu için shortlist içinde değerli görünüyor.",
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

async function assertAiDisabledFallback() {
  const input = baseInput();
  const deterministic = generateNedaHumanReport(input);
  const result = await generateNedaHumanReportWithAi(input, {
    env: { NEDA_HUMAN_REPORT_AI_ENABLED: "false" },
  });
  assert.equal(result.aiNarrative.status, "disabled");
  assert.equal(result.report.humanSummary, deterministic.humanSummary);
  assert.equal(
    result.report.finalRecommendation.listPriority,
    deterministic.finalRecommendation.listPriority
  );

  const display = formatHumanReportForCompanyDisplay(result.report, {
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
  });
  assert.doesNotMatch(
    JSON.stringify(display),
    /narrative lens|anchor|cap applied|weak mixed generic|long generic/i
  );
}

async function assertMissingApiKeyFallback() {
  const input = baseInput();
  const deterministic = generateNedaHumanReport(input);
  const result = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_PROVIDER: "openai",
    },
  });
  assert.equal(result.aiNarrative.status, "skipped_missing_api_key");
  assert.equal(result.report.humanSummary, deterministic.humanSummary);
}

async function assertMockAiSuccessMerge() {
  const input = baseInput();
  const deterministic = generateNedaHumanReport(input);
  const result = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "false",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      humanSummary: "AI narrative daha doğal bir firma yorumu üretti. Mevcut karar alanları korunur. Görüşmede source of truth kararı örnekle doğrulanmalıdır.",
    }),
  });

  assert.equal(result.aiNarrative.status, "success");
  assert.match(result.report.humanSummary, /AI narrative daha doğal/i);
  assert.equal(
    result.report.finalRecommendation.listPriority,
    deterministic.finalRecommendation.listPriority
  );
  assert.equal(
    result.report.finalRecommendation.interviewAction,
    deterministic.finalRecommendation.interviewAction
  );
  assert.equal(result.report.segmentReasoning.segment, deterministic.segmentReasoning.segment);
}

async function assertForbiddenLanguageFallback() {
  const input = baseInput();
  const deterministic = generateNedaHumanReport(input);
  const result = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "false",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      humanSummary: "Aday kesinlikle güçlü senior ve AI kullanmış olabilir.",
    }),
  });
  assert.equal(result.aiNarrative.status, "fallback_validation_failed");
  assert.equal(result.report.humanSummary, deterministic.humanSummary);
}

async function assertWeakGenericOverclaimFallback() {
  const input = baseInput({
    overallFit: 57,
    segment: "C",
    evidenceConfidence: "LOW",
    weakMixedGenericCapApplied: true,
    shortAnswerCalibration: {
      evidenceDensityOverall: "low",
      hardTechnicalAnchorCount: 1,
      scoreCapReason: "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP",
      followUpSeverity: "required",
    },
    strongSignals: ["frontend/backend etkisini birlikte düşünmeye çalışıyor"],
    weakSignals: ["source of truth ve rollback somutlaşmıyor"],
  });
  const result = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "false",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      humanSummary: "Teknik sinyal güçlü, hemen görüşülmeli.",
    }),
  });
  assert.equal(result.aiNarrative.status, "fallback_validation_failed");
  assert.doesNotMatch(result.report.humanSummary, /hemen görüşülmeli/i);
}

async function assertLowSegmentGuardrailCannotBeOverriddenByAi() {
  const input = baseInput({
    overallFit: 45,
    segment: "D",
    evidenceConfidence: "LOW",
    strongSignals: [],
    weakSignals: ["Genel kontrol dışında somut teknik kanıt yok"],
    shortAnswerCalibration: {
      evidenceDensityOverall: "low",
      hardTechnicalAnchorCount: 0,
      followUpSeverity: "required",
    },
  });
  const result = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "false",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      humanSummary:
        "Aday hemen görüşülmeli ve incelenmeye değer üst öncelikli bir aday gibi ele alınmalı.",
    }),
  });

  assert.equal(result.aiNarrative.status, "fallback_validation_failed");
  assert.ok(
    ["low_priority", "reserve_pool"].includes(
      result.report.finalRecommendation.listPriority
    )
  );
  assert.ok(
    ["hold", "request_more_evidence"].includes(
      result.report.finalRecommendation.interviewAction
    )
  );
  assert.notEqual(result.report.finalRecommendation.listPriority, "worth_reviewing");
  assert.notEqual(result.report.finalRecommendation.interviewAction, "verify_in_interview");
}

async function assertStrongCandidateUnderclaimFallback() {
  const input = baseInput();
  const result = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "false",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      humanSummary: "Adayda teknik kanıt sınırlı; karar derinliği sınırlı kalıyor.",
    }),
  });
  assert.equal(result.aiNarrative.status, "fallback_validation_failed");
}

async function assertPoolComparisonFallback() {
  const input = baseInput();
  const result = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "false",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      selectionReasoning: {
        reason:
          "Benzer puandaki adaylara kıyasla shortlist için değerlidir.",
        whyWorthReviewing:
          "Diğer adaylara kıyasla daha güçlü teknik sinyal veriyor.",
      },
    }),
  });

  assert.equal(result.aiNarrative.status, "fallback_validation_failed");
  assert.doesNotMatch(
    JSON.stringify(result.report),
    /benzer puandaki adaylara kıyasla|diğer adaylara kıyasla/i
  );
}

async function assertHumanSummaryLengthGuard() {
  const input = baseInput();
  const longSummary = [
    "Aday mevcut cevaplarda source of truth kararına temas ediyor.",
    "Permission state ve feature flag ilişkisini açıklıyor.",
    "Rollback kararını production etkisiyle ilişkilendiriyor.",
    "Reconciliation ihtiyacını da kısa şekilde belirtiyor.",
    "Ancak bu özet gereğinden fazla uzuyor.",
    "Bu cümle üst özet için gereksiz ayrıntı oluşturuyor.",
  ].join(" ");
  const result = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "false",
    },
    provider: "mock",
    mockOutput: validAiOutput({ humanSummary: longSummary }),
  });

  assert.equal(result.aiNarrative.status, "fallback_validation_failed");
}

async function assertAbstractPositiveSignalFallback() {
  const input = baseInput();
  const result = await generateNedaHumanReportWithAi(input, {
    env: {
      NEDA_HUMAN_REPORT_AI_ENABLED: "true",
      NEDA_HUMAN_REPORT_AI_CACHE_ENABLED: "false",
    },
    provider: "mock",
    mockOutput: validAiOutput({
      positiveSignals: [
        "Rol bağlamıyla uyumlu teknik kararlar güçlü şekilde mevcut.",
        "Uygun teknik kanıtlar bulunmakta.",
      ],
    }),
  });

  assert.equal(result.aiNarrative.status, "fallback_validation_failed");
}

function assertStrongFeedbackRiskReorderedByValidator() {
  const input = baseInput();
  const context = buildAiNarrativeInput(input, generateNedaHumanReport(input));
  const validation = validateAiNarrativeOutput(
    validAiOutput({
      mainRisks: [
        "Feedback öğretici; ancak junior/mid geliştiricinin sonraki adımı daha somut tarif edilmeli.",
        "Rollback koşulu gerçek proje örneğiyle doğrulanmalı.",
        "Source of truth kararının hangi kayıt üzerinden verileceği görüşmede açılmalı.",
        "Feedback öğretici; ancak junior/mid geliştiricinin sonraki adımı daha somut tarif edilmeli.",
      ],
    }),
    context
  );

  assert.equal(validation.valid, true);
  assert.ok(validation.sanitizedOutput);
  assert.match(validation.sanitizedOutput!.mainRisks[0], /source of truth|doğru kabul/i);
  assert.match(validation.sanitizedOutput!.mainRisks[1], /rollback/i);
  assert.equal(
    validation.sanitizedOutput!.mainRisks.filter((risk) => /Feedback öğretici/i.test(risk))
      .length,
    1
  );
}

function assertSectorLeakageGuard() {
  const saasInput = baseInput({ sector: "SaaS", roleFamily: "Fullstack" });
  const saasContext = buildAiNarrativeInput(saasInput, generateNedaHumanReport(saasInput));
  assert.equal(
    validateAiNarrativeOutput(
      validAiOutput({ humanSummary: "CRM webhook ve subscription package kontrol edilmeli." }),
      saasContext
    ).valid,
    false
  );

  const fintechInput = baseInput({ sector: "Fintech", roleFamily: "Backend" });
  const fintechContext = buildAiNarrativeInput(
    fintechInput,
    generateNedaHumanReport(fintechInput)
  );
  assert.equal(
    validateAiNarrativeOutput(
      validAiOutput({ humanSummary: "CRM ve abonelik paketi takip edilmeli." }),
      fintechContext
    ).valid,
    false
  );

  const logisticsInput = baseInput({ sector: "Logistics", roleFamily: "Backend" });
  const logisticsContext = buildAiNarrativeInput(
    logisticsInput,
    generateNedaHumanReport(logisticsInput)
  );
  assert.equal(
    validateAiNarrativeOutput(
      validAiOutput({ humanSummary: "Billing plan ve permission contract kontrol edilmeli." }),
      logisticsContext
    ).valid,
    false
  );

  const telecomInput = baseInput({
    sector: "Telecom",
    roleFamily: "Backend",
    scenarioMetadata: {
      problemContext: "Servis state ve API yanıtı arasında tutarsızlık var.",
    } as NedaHumanReportInput["scenarioMetadata"],
    strongSignals: ["service state ve API yanıtı ilişkisini inceliyor"],
  });
  const telecomContext = buildAiNarrativeInput(
    telecomInput,
    generateNedaHumanReport(telecomInput)
  );
  assert.equal(
    validateAiNarrativeOutput(
      validAiOutput({ humanSummary: "CRM ve payment kayıtları kontrol edilmeli." }),
      telecomContext
    ).valid,
    false
  );
}

function assertDisplaySummaryNaturalButSafe() {
  const input = baseInput();
  const report = generateNedaHumanReport(input);
  const display = formatHumanReportForCompanyDisplay(
    {
      ...report,
      humanSummary:
        "Aday, Senior Full-stack rolü için güçlü teknik sinyaller göstermektedir. Rol bağlamıyla uyumlu teknik kararlar güçlü şekilde mevcut. Diğer adaylara kıyasla daha değerli görünmektedir. Görüşmede source of truth kararı doğrulanmalıdır. Bu fazla uzun cümle de kırpılmalıdır.",
    },
    { roleFamily: "Fullstack", sector: "SaaS", seniority: "Senior" }
  );

  assert.doesNotMatch(display.humanSummary, /göstermektedir|diğer adaylara kıyasla/i);
  assert.ok(display.humanSummary.split(/[.!?]+/).filter(Boolean).length <= 4);
  assert.match(display.humanSummary, /yazılı cevapta|mevcut cevaplarda|source of truth/i);
}

function assertOutputCompleteness() {
  const input = baseInput();
  const context = buildAiNarrativeInput(input, generateNedaHumanReport(input));
  const validation = validateAiNarrativeOutput(validAiOutput(), context);
  assert.equal(validation.valid, true);
  assert.ok(validation.sanitizedOutput);
}

function assertDebugFlagOff() {
  assert.equal(
    shouldShowHumanReportAiDebug({
      NODE_ENV: "development",
      NEXT_PUBLIC_NEDA_HUMAN_REPORT_DEBUG: "false",
    }),
    false
  );
  assert.equal(
    buildSafeAiNarrativeDebugInfo(
      { status: "success", provider: "openai", model: "gpt-4.1-mini" },
      { NODE_ENV: "development" }
    ),
    null
  );
}

function assertDebugProductionOff() {
  assert.equal(
    shouldShowHumanReportAiDebug({
      NODE_ENV: "production",
      NEXT_PUBLIC_NEDA_HUMAN_REPORT_DEBUG: "true",
    }),
    false
  );
  assert.equal(
    buildSafeAiNarrativeDebugInfo(
      { status: "success", provider: "openai", model: "gpt-4.1-mini" },
      {
        NODE_ENV: "production",
        NEXT_PUBLIC_NEDA_HUMAN_REPORT_DEBUG: "true",
      }
    ),
    null
  );
}

function assertDebugSuccessVisible() {
  const debugInfo = buildSafeAiNarrativeDebugInfo(
    {
      status: "success",
      provider: "openai",
      model: "gpt-4.1-mini",
      generatedAt: "2026-05-31T12:00:00.000Z",
    },
    {
      NODE_ENV: "development",
      NEXT_PUBLIC_NEDA_HUMAN_REPORT_DEBUG: "true",
    }
  );
  assert.equal(debugInfo?.status, "success");
  assert.equal(debugInfo?.provider, "openai");
  assert.equal(debugInfo?.model, "gpt-4.1-mini");
  assert.equal(debugInfo?.validationWarningCount, 0);
}

function assertDebugSensitiveFieldsNotIncluded() {
  const debugInfo = buildSafeAiNarrativeDebugInfo(
    {
      status: "fallback_provider_error",
      provider: "openai",
      model: "gpt-4.1-mini",
      fallbackReason: "Provider failed with sk-secret123 and Bearer token-value",
      validationWarnings: ["api_key: sk-warning should not leak"],
      rawResponse: "{secret}",
      prompt: "full prompt",
      apiKey: "sk-raw",
      output: validAiOutput(),
    },
    {
      NODE_ENV: "development",
      NEXT_PUBLIC_NEDA_HUMAN_REPORT_DEBUG: "true",
    }
  );
  const text = JSON.stringify(debugInfo);
  assert.equal(debugInfo?.status, "fallback_provider_error");
  assert.doesNotMatch(text, /sk-secret123|token-value|sk-warning|rawResponse|full prompt|sk-raw|humanSummary/i);
  assert.match(text, /redacted/);
}

function assertFallbackStatusesVisible() {
  for (const status of [
    "skipped_missing_api_key",
    "fallback_validation_failed",
    "fallback_provider_error",
  ] as const) {
    const debugInfo = buildSafeAiNarrativeDebugInfo(
      {
        status,
        provider: "openai",
        validationWarnings:
          status === "fallback_validation_failed"
            ? ["forbidden language detected", "sector leakage detected"]
            : undefined,
      },
      {
        NODE_ENV: "development",
        NEXT_PUBLIC_NEDA_HUMAN_REPORT_DEBUG: "true",
      }
    );
    assert.equal(debugInfo?.status, status);
    if (status === "fallback_validation_failed") {
      assert.equal(debugInfo?.validationWarningCount, 2);
    }
  }
}

async function assertOpenAiRequestUsesHumanNarrativeLane() {
  const input = baseInput();
  const aiInput = buildAiNarrativeInput(
    input,
    generateNedaHumanReport(input)
  );
  const originalFetch = globalThis.fetch;
  let requestBody: Record<string, unknown> | null = null;
  globalThis.fetch = (async (url, init) => {
    assert.equal(String(url), "https://api.openai.com/v1/responses");
    requestBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ error: { message: "offline" } }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  try {
    await generateAiNarrativeWithOpenAI(aiInput, {
      OPENAI_API_KEY: "offline-placeholder",
      NEDA_HUMAN_REPORT_AI_MODEL: "must-not-route",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
  // TS'in akış analizi fetch stub'ındaki atamayı göremiyor ve değişkeni null'a
  // daraltıyor; ?. sonrası dal never oluyor. Bildirilen tipi geri veriyoruz.
  const captured = requestBody as Record<string, unknown> | null;
  assert.equal(captured?.model, "gpt-4.1-mini-2025-04-14");
  assert.equal("reasoning" in (captured ?? {}), false);
  const policyModel = getNedaOpenAiLanePolicy("HUMAN_NARRATIVE").model;
  const cacheIdentity = buildHumanReportAiCacheKey({
    aiInput,
    provider: "openai",
    model: policyModel,
  });
  assert.match(cacheIdentity.cacheKey, new RegExp(policyModel));
}

async function main() {
  await assertAiDisabledFallback();
  await assertMissingApiKeyFallback();
  await assertMockAiSuccessMerge();
  await assertForbiddenLanguageFallback();
  await assertWeakGenericOverclaimFallback();
  await assertLowSegmentGuardrailCannotBeOverriddenByAi();
  await assertStrongCandidateUnderclaimFallback();
  await assertPoolComparisonFallback();
  await assertHumanSummaryLengthGuard();
  await assertAbstractPositiveSignalFallback();
  assertStrongFeedbackRiskReorderedByValidator();
  assertSectorLeakageGuard();
  assertDisplaySummaryNaturalButSafe();
  assertOutputCompleteness();
  assertDebugFlagOff();
  assertDebugProductionOff();
  assertDebugSuccessVisible();
  assertDebugSensitiveFieldsNotIncluded();
  assertFallbackStatusesVisible();
  await assertOpenAiRequestUsesHumanNarrativeLane();

  console.log("neda-human-report-ai-narrative.test.ts passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
