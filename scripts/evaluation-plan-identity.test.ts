import assert from "node:assert/strict";
import {
  requestEvaluationPlanDraftWithCache,
  type EvaluationPlanCacheDependencies,
} from "../lib/evaluation-framework/cache";
import { getEvaluationPlanConfig } from "../lib/evaluation-framework/env";
import { applyCanonicalEvaluationPlanIdentity } from "../lib/evaluation-framework/identity";
import {
  buildEvaluationPlanInput,
  buildEvaluationPlanInputHash,
  type EvaluationPlanSourceInput,
} from "../lib/evaluation-framework/input";
import { requestEvaluationPlanDraft } from "../lib/evaluation-framework/openai-client";
import {
  approveEvaluationPlanDraft,
  buildManualEvaluationPlanDraft,
  isEvaluationPlanStale,
} from "../lib/evaluation-framework/plan";
import { requestReliableEvaluationPlanDraft } from "../lib/evaluation-framework/reliable-plan";
import {
  EVALUATION_PLAN_STALE_CODE,
  EVALUATION_PLAN_STALE_MESSAGE,
} from "../lib/evaluation-framework/stale-error";
import {
  AI_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_PLAN_PROMPT_VERSION,
  type EvaluationPlanConfig,
  type EvaluationPlanInput,
  type EvaluationPlanOpenAiResult,
} from "../lib/evaluation-framework/types";

type ProviderPlan = Extract<
  EvaluationPlanOpenAiResult,
  { ok: true }
>["plan"];

const resolvedConfig = getEvaluationPlanConfig({
  OPENAI_API_KEY: "offline-placeholder",
  EVALUATION_PLAN_MODEL: "__FORBIDDEN_LEGACY_MODEL__",
});
const MODEL = resolvedConfig.model;
const config: EvaluationPlanConfig = {
  ...resolvedConfig,
  timeoutMs: 1_000,
  apiKey: "test-key-never-sent",
};

async function main() {
  assert.equal(MODEL, "gpt-5.6-terra");
  assert.equal(config.reasoningEffort, "medium");
  const input = buildEvaluationPlanInput(sourceInput());
  testCanonicalIdentityHelper(input);
  testCanonicalInputNormalization();
  await testFreshProviderBoundary(input);
  await testCacheReadWriteBoundaries(input);
  await testReliableProviderRetryFallbackAndManualPaths(input);
  testStaleContract(input);
  testPublicErrorContract();

  console.log("evaluation-plan-identity tests passed");
}

function testCanonicalIdentityHelper(input: EvaluationPlanInput) {
  const expectedHash = buildEvaluationPlanInputHash(input, MODEL);
  const reportedHashes = [
    "pending-job-analysis",
    "f".repeat(64),
    expectedHash,
  ];

  for (const reportedHash of reportedHashes) {
    const providerPlan = providerPlanFor(input, reportedHash, {
      roleFamilyUsed: "backend_api",
      seniorityUsed: "senior",
      industryOverlayUsed: "fintech_payments",
    });
    const original = structuredClone(providerPlan);
    const canonical = applyCanonicalEvaluationPlanIdentity(
      providerPlan,
      input,
      MODEL
    );

    assert.notEqual(canonical, providerPlan);
    assert.deepEqual(providerPlan, original);
    assert.equal(canonical.inputHash, expectedHash);
    assert.equal(canonical.roleFamilyUsed, input.role.canonicalRoleFamily);
    assert.equal(canonical.seniorityUsed, input.role.seniority);
    assert.equal(
      canonical.industryOverlayUsed,
      input.companyContext.industryOverlay
    );
  }

  assert.equal(
    buildEvaluationPlanInputHash(input, MODEL),
    buildEvaluationPlanInputHash(input, MODEL)
  );
}

function testCanonicalInputNormalization() {
  const withUndefined = buildEvaluationPlanInput({
    ...sourceInput(),
    approvedJobAnalysisId: " pending-job-analysis ",
    jobTitle: " Mid Frontend Developer ",
    roleFamily: " Frontend ",
    specialization: undefined,
    seniority: " Mid ",
    sector: " Liman Operasyonları ve Deniz Taşımacılığı Teknolojileri ",
    sectorCatalogId: undefined,
    productType: undefined,
    targetUsers: [" Liman operasyon ekipleri ", "Liman operasyon ekipleri"],
    realJobProblem: " Tenant ve application eşleşmesini düzelt. ",
    coreSkills: [" React ", "TypeScript"],
  });
  const withNulls = buildEvaluationPlanInput({
    ...sourceInput(),
    specialization: null,
    sectorCatalogId: null,
    productType: null,
    targetUsers: ["Liman operasyon ekipleri"],
    realJobProblem: "Tenant ve application eşleşmesini düzelt.",
    coreSkills: ["React", "TypeScript"],
  });

  assert.deepEqual(withUndefined, withNulls);
  assert.equal(
    buildEvaluationPlanInputHash(withUndefined, MODEL),
    buildEvaluationPlanInputHash(withNulls, MODEL)
  );
}

async function testFreshProviderBoundary(input: EvaluationPlanInput) {
  const providerPlan = providerPlanFor(input, "pending-job-analysis");
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = (async (url, init) => {
    requestCount += 1;
    assert.equal(String(url), "https://api.openai.com/v1/responses");
    assert.equal(init?.method, "POST");
    const requestBody = JSON.parse(String(init?.body));
    assert.equal(requestBody.model, MODEL);
    assert.deepEqual(requestBody.reasoning, { effort: "medium" });
    return new Response(
      JSON.stringify({
        output_text: JSON.stringify(providerPlan),
        usage: { input_tokens: 10, output_tokens: 20 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const result = await requestEvaluationPlanDraft(input, config);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(requestCount, 1);
    assert.equal(
      result.plan.inputHash,
      buildEvaluationPlanInputHash(input, MODEL)
    );
    assert.equal(
      (result.rawOutput as ProviderPlan).inputHash,
      "pending-job-analysis"
    );
    assert.equal(providerPlan.inputHash, "pending-job-analysis");
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testCacheReadWriteBoundaries(input: EvaluationPlanInput) {
  const expectedHash = buildEvaluationPlanInputHash(input, MODEL);
  const providerPlan = providerPlanFor(input, "pending-job-analysis");
  let capturedWrite:
    | Parameters<EvaluationPlanCacheDependencies["writeCache"]>[0]
    | undefined;
  let providerCalls = 0;
  const freshDependencies: EvaluationPlanCacheDependencies = {
    readCache: async () => null,
    writeCache: async (args) => {
      capturedWrite = args;
      return { status: "created", cacheKey: "fresh-cache-key" } as const;
    },
    requestProvider: async () => {
      providerCalls += 1;
      return successfulProviderResult(providerPlan);
    },
  };

  const fresh = await requestEvaluationPlanDraftWithCache({
    input,
    config,
    dependencies: freshDependencies,
  });
  assert.equal(fresh.ok, true);
  assert.equal(providerCalls, 1);
  assert.ok(capturedWrite);
  assert.equal(
    (capturedWrite.responseJson as ProviderPlan).inputHash,
    expectedHash
  );
  assert.deepEqual(capturedWrite.metadataJson, {
    tokenUsage: undefined,
    catalogVersion: "evaluation-framework-v1",
    canonicalInputHashSource: "server",
    providerInputHashIgnored: true,
  });
  assert.equal(providerPlan.inputHash, "pending-job-analysis");

  const legacyPlan = providerPlanFor(input, "pending-job-analysis");
  const legacyContent = contentSnapshot(legacyPlan);
  let legacyProviderCalls = 0;
  let legacyWriteCalls = 0;
  const legacyDependencies: EvaluationPlanCacheDependencies = {
    readCache: async ({ validate }) => {
      const validation = validate(legacyPlan);
      assert.equal(validation.success, true);
      if (!validation.success) return null;
      return {
        cacheKey: "legacy-cache-key",
        responseJson: validation.data,
      };
    },
    writeCache: async () => {
      legacyWriteCalls += 1;
      return { status: "created", cacheKey: "unexpected-write" } as const;
    },
    requestProvider: async () => {
      legacyProviderCalls += 1;
      return successfulProviderResult(legacyPlan);
    },
  };

  const legacyHit = await requestEvaluationPlanDraftWithCache({
    input,
    config,
    dependencies: legacyDependencies,
  });
  assert.equal(legacyHit.ok, true);
  if (!legacyHit.ok) return;
  assert.equal(legacyHit.cacheStatus, "hit");
  assert.equal(legacyHit.plan.inputHash, expectedHash);
  assert.deepEqual(contentSnapshot(legacyHit.plan), legacyContent);
  assert.equal(legacyPlan.inputHash, "pending-job-analysis");
  assert.equal(legacyProviderCalls, 0);
  assert.equal(legacyWriteCalls, 0);
}

async function testReliableProviderRetryFallbackAndManualPaths(
  input: EvaluationPlanInput
) {
  const expectedHash = buildEvaluationPlanInputHash(input, MODEL);
  const wrongPlan = providerPlanFor(input, "e".repeat(64));
  const noCacheWrite: EvaluationPlanCacheDependencies["writeCache"] =
    async () => ({ status: "created", cacheKey: "test-cache-key" }) as const;

  const providerSuccess = await requestReliableEvaluationPlanDraft({
    input,
    config,
    cacheDependencies: {
      readCache: async () => null,
      writeCache: noCacheWrite,
      requestProvider: async () => successfulProviderResult(wrongPlan),
    },
  });
  assert.equal(providerSuccess.source, "openai_evaluation_plan");
  assert.equal(providerSuccess.draft.inputHash, expectedHash);

  let retryCalls = 0;
  const retrySuccess = await requestReliableEvaluationPlanDraft({
    input,
    config,
    cacheDependencies: {
      readCache: async () => null,
      writeCache: noCacheWrite,
      requestProvider: async (_input, retryConfig) => {
        retryCalls += 1;
        assert.equal(retryConfig.model, MODEL);
        assert.equal(retryConfig.reasoningEffort, "medium");
        return retryCalls === 1
          ? { ok: false, errorMessage: "temporary provider failure" }
          : successfulProviderResult(wrongPlan);
      },
    },
  });
  assert.equal(retryCalls, 2);
  assert.equal(retrySuccess.source, "openai_evaluation_plan_retry");
  assert.equal(retrySuccess.draft.inputHash, expectedHash);

  let fallbackCalls = 0;
  const fallback = await requestReliableEvaluationPlanDraft({
    input,
    config,
    bypassCache: true,
    cacheDependencies: {
      writeCache: noCacheWrite,
      requestProvider: async (_input, retryConfig) => {
        fallbackCalls += 1;
        assert.equal(retryConfig.model, MODEL);
        assert.equal(retryConfig.reasoningEffort, "medium");
        return { ok: false, errorMessage: "provider unavailable" };
      },
    },
  });
  assert.equal(fallbackCalls, 2);
  assert.equal(fallback.source, "deterministic_catalog_fallback");
  assert.equal(fallback.draft.inputHash, expectedHash);

  const manual = applyCanonicalEvaluationPlanIdentity(
    buildManualEvaluationPlanDraft({
      input,
      model: MODEL,
      planRunId: "manual-identity-test",
    }),
    input,
    MODEL
  );
  assert.equal(manual.inputHash, expectedHash);

  let cacheHitProviderCalls = 0;
  let cacheHitWriteCalls = 0;
  const legacyPlan = providerPlanFor(input, "pending-job-analysis");
  const cacheHit = await requestReliableEvaluationPlanDraft({
    input,
    config,
    cacheDependencies: {
      readCache: async ({ validate }) => {
        const validation = validate(legacyPlan);
        assert.equal(validation.success, true);
        if (!validation.success) return null;
        return {
          cacheKey: "legacy-reliable-cache-key",
          responseJson: validation.data,
        };
      },
      writeCache: async () => {
        cacheHitWriteCalls += 1;
        return { status: "created", cacheKey: "unexpected-write" } as const;
      },
      requestProvider: async () => {
        cacheHitProviderCalls += 1;
        return successfulProviderResult(legacyPlan);
      },
    },
  });
  assert.equal(cacheHit.cacheStatus, "hit");
  assert.equal(cacheHit.draft.inputHash, expectedHash);
  assert.equal(cacheHitProviderCalls, 0);
  assert.equal(cacheHitWriteCalls, 0);

  const approvedCacheHit = approveEvaluationPlanDraft({
    draft: cacheHit.draft,
    approvedJobAnalysisId: input.approvedJobAnalysisId,
    approvedBy: "identity-test",
  });
  assert.equal(
    isEvaluationPlanStale({ plan: approvedCacheHit, input, model: MODEL }),
    false
  );
}

function testStaleContract(input: EvaluationPlanInput) {
  const draft = buildManualEvaluationPlanDraft({
    input,
    model: MODEL,
    planRunId: "stale-contract-test",
  });
  const approved = approveEvaluationPlanDraft({
    draft,
    approvedJobAnalysisId: input.approvedJobAnalysisId,
    approvedBy: "identity-test",
  });
  assert.equal(isEvaluationPlanStale({ plan: approved, input, model: MODEL }), false);

  const editedPlan = {
    ...approved,
    measurementAreaIds: [
      "ui_component_behavior",
      "state_management",
      "responsive_accessibility",
      "api_service_behavior",
    ],
    priorityIds: [
      "correctness_quality",
      "validation_testing",
      "product_business_logic",
      "ux_accessibility",
    ],
    approachId: "code_review",
    durationMinutes: 75,
  };
  assert.equal(
    isEvaluationPlanStale({ plan: editedPlan, input, model: MODEL }),
    false
  );

  const changedInputs = [
    buildEvaluationPlanInput(sourceInput({ sector: "Denizcilik Yazılımları" })),
    buildEvaluationPlanInput(sourceInput({ roleFamily: "Backend" })),
    buildEvaluationPlanInput(sourceInput({ seniority: "Senior" })),
    buildEvaluationPlanInput(
      sourceInput({ realJobProblem: "Farklı bir iş problemi." })
    ),
    buildEvaluationPlanInput(sourceInput({ coreSkills: ["React", "GraphQL"] })),
  ];
  for (const changedInput of changedInputs) {
    assert.equal(
      isEvaluationPlanStale({ plan: editedPlan, input: changedInput, model: MODEL }),
      true
    );
  }
}

function testPublicErrorContract() {
  assert.equal(EVALUATION_PLAN_STALE_CODE, "EVALUATION_PLAN_STALE");
  assert.equal(
    EVALUATION_PLAN_STALE_MESSAGE,
    "İlan veya rol bilgileriniz değerlendirme planı oluşturulduktan sonra değişmiş. Planı yeniden oluşturup onaylayın."
  );
  assert.doesNotMatch(EVALUATION_PLAN_STALE_MESSAGE, /sektör değişti/i);
  assert.doesNotMatch(EVALUATION_PLAN_STALE_MESSAGE, /\b[a-f0-9]{64}\b/i);
}

function sourceInput(
  overrides: Partial<EvaluationPlanSourceInput> = {}
): EvaluationPlanSourceInput {
  return {
    approvedJobAnalysisId: "pending-job-analysis",
    jobTitle: "Mid Frontend Developer",
    roleFamily: "Frontend",
    specialization: null,
    seniority: "Mid",
    sector: "Liman Operasyonları ve Deniz Taşımacılığı Teknolojileri",
    sectorCatalogId: null,
    productType: null,
    targetUsers: ["Liman operasyon ekipleri"],
    realJobProblem: "Tenant ve application eşleşmesini düzelt.",
    responsibilities: ["Frontend eşleştirme akışını incele"],
    coreSkills: ["React", "TypeScript"],
    supportingSkills: ["Testing"],
    preferredSkills: ["Observability"],
    evaluationIntent: "balanced_evidence",
    model: MODEL,
    ...overrides,
  };
}

function providerPlanFor(
  input: EvaluationPlanInput,
  inputHash: string,
  identityOverrides: Partial<
    Pick<
      ProviderPlan,
      "roleFamilyUsed" | "seniorityUsed" | "industryOverlayUsed"
    >
  > = {}
): ProviderPlan {
  const draft = buildManualEvaluationPlanDraft({
    input,
    model: MODEL,
    planRunId: "provider-plan-fixture",
  });
  const {
    planRunId: _planRunId,
    model: _model,
    promptVersion: _promptVersion,
    generatedAt: _generatedAt,
    ...providerPlan
  } = draft;
  return {
    ...providerPlan,
    ...identityOverrides,
    inputHash,
  };
}

function successfulProviderResult(
  plan: ProviderPlan
): EvaluationPlanOpenAiResult {
  return {
    ok: true,
    plan,
    rawOutput: plan,
  };
}

function contentSnapshot(plan: ProviderPlan) {
  return {
    evaluationIntent: plan.evaluationIntent,
    measurementAreaCandidates: plan.measurementAreaCandidates,
    priorityCandidates: plan.priorityCandidates,
    approachCandidates: plan.approachCandidates,
    suggestedDurationMinutes: plan.suggestedDurationMinutes,
    suggestedDepth: plan.suggestedDepth,
    expectedEvidence: plan.expectedEvidence,
    avoidAsPrimary: plan.avoidAsPrimary,
    clarificationWarnings: plan.clarificationWarnings,
    decisionTrace: plan.decisionTrace,
    requiresCompanyApproval: plan.requiresCompanyApproval,
  };
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
