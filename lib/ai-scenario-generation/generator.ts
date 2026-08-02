import { getAiScenarioGenerationConfig } from "@/lib/ai-scenario-generation/env";
import {
  normalizeAiScenarioOutputSignals,
  normalizeAiScenarioSuggestions,
} from "@/lib/ai-scenario-generation/normalizer";
import { requestAiScenarioGeneration } from "@/lib/ai-scenario-generation/openai-client";
import { evaluationPlanSummary } from "@/lib/evaluation-framework/summary";
import { recordAiDebugPayloadEvent } from "@/lib/ai-debug-payloads";
import {
  logOpenAiCacheBypass,
  normalizeTextForCache,
  readOpenAiCallCache,
  sha256Json,
  sha256Text,
  writeOpenAiCallCache,
  type OpenAiCallCacheIdentity,
} from "@/lib/ai-call-cache";
import type {
  AiScenarioOpenAiResult,
  AiScenarioGenerationContext,
  AiScenarioGenerationResult,
  AiScenarioOutput,
  AiScenarioInputSnapshot,
} from "@/lib/ai-scenario-generation/types";
import { validateAiScenarioOutput } from "@/lib/ai-scenario-generation/validator";
import {
  ROLE_CAPABILITY_TAXONOMY_VERSION,
  SCENARIO_CASE_SPEC_VERSION,
  SCENARIO_WORK_PACK_CONTEXT_VERSION,
  SCENARIO_WORK_PACK_PROMPT_VERSION,
  SCENARIO_WORK_PACK_VERSION,
} from "@/lib/scenario-work-pack";
import { buildEvaluationApproachSnapshotFromApprovedPlan } from "@/lib/evaluation-approach-material-contract";

export const AI_SCENARIO_CONTEXT_VERSION =
  SCENARIO_WORK_PACK_CONTEXT_VERSION;

export async function generateAiScenarioDrafts({
  analysis,
  deterministicDrafts,
  repairInstructions,
  env = process.env,
  bypassCache = false,
}: AiScenarioGenerationContext): Promise<AiScenarioGenerationResult> {
  const config = getAiScenarioGenerationConfig(env);
  const inputSnapshot = buildAiScenarioInputSnapshot(analysis, repairInstructions);
  const inputHash = hashJson(inputSnapshot);
  const cacheIdentity = buildAiScenarioCacheIdentity({
    inputSnapshot,
    analysis,
    config,
  });

  const base = {
    provider: config.provider,
    model: config.model,
    promptVersion: config.promptVersion,
    schemaVersion: config.schemaVersion,
    inputSnapshot,
    inputHash,
    validationWarnings: [],
    validationErrors: [],
  };

  if (config.provider !== "openai") {
    return {
      ...base,
      status: "skipped_disabled",
      errorMessage: "AI scenario provider is disabled.",
    };
  }

  if (!config.apiKey) {
    return {
      ...base,
      status: "skipped_missing_api_key",
      errorMessage:
        "AI scenario provider API key is not configured. Set AI_SCENARIO_API_KEY or OPENAI_API_KEY.",
    };
  }

  let ai: AiScenarioOpenAiResult;
  let cacheStatus: "hit" | "miss" | "bypass" = "miss";
  if (!bypassCache) {
    const hit = await readOpenAiCallCache<AiScenarioOutput>({
      identity: cacheIdentity,
      validate: (value) => validateCachedScenarioOutput(value, inputSnapshot),
    });
    if (hit) {
      cacheStatus = "hit";
      ai = {
        ok: true,
        rawOutput: hit.responseJson,
        output: hit.responseJson,
      };
      recordAiDebugPayloadEvent({
        stage: "scenario_suggestions",
        provider: "openai",
        model: config.model,
        jobAnalysisId: analysis.id,
        status: "success",
        requestPayload: inputSnapshot,
        responseParsed: hit.responseJson,
        normalizedOutput: hit.responseJson,
        completedAt: new Date().toISOString(),
        metadata: {
          companyName: analysis.companyName,
          sectorCatalogId: analysis.sectorCatalogId ?? null,
          sectorSource: analysis.sectorSource ?? null,
          roleTitle: analysis.jobTitle,
          roleFamily: analysis.roleFamily,
          source: "persisted_openai_output",
        },
      });
    } else {
      ai = await requestAiScenarioGeneration(inputSnapshot, config);
    }
  } else {
    cacheStatus = "bypass";
    logOpenAiCacheBypass(cacheIdentity);
    ai = await requestAiScenarioGeneration(inputSnapshot, config);
  }
  if (!ai.ok) {
    return {
      ...base,
      status: "failed",
      rawOutput: ai.rawOutput,
      debugError: ai.debugError,
      errorMessage: ai.errorMessage,
      tokenUsage: ai.tokenUsage,
    };
  }

  const signalNormalization = normalizeAiScenarioOutputSignals(
    ai.output,
    inputSnapshot
  );
  const validation = validateAiScenarioOutput(
    signalNormalization.output,
    inputSnapshot
  );
  const validationWarnings = [
    ...signalNormalization.warnings,
    ...validation.warnings,
  ];
  if (!validation.ok || !validation.output) {
    return {
      ...base,
      status: "validation_failed",
      rawOutput: ai.rawOutput,
      validationWarnings,
      validationErrors: validation.errors,
      debugError: {
        stage: "validation_failed",
        message: "AI scenario output failed validation.",
        model: config.model,
        promptVersion: config.promptVersion,
        schemaVersion: config.schemaVersion,
      },
      tokenUsage: ai.tokenUsage,
      errorMessage: "AI scenario output failed validation.",
    };
  }

  const drafts = normalizeAiScenarioSuggestions(validation.output, analysis);
  if (drafts.length !== deterministicDrafts.length) {
    recordAiDebugPayloadEvent({
      stage: "scenario_suggestions",
      provider: "internal",
      model: config.model,
      jobAnalysisId: analysis.id,
      status: "failed",
      requestPayload: inputSnapshot,
      responseParsed: ai.output,
      normalizedOutput: validation.output,
      completedAt: new Date().toISOString(),
      error: {
        message: "AI scenario normalization failed.",
        code: "normalization_failed",
        details: validation.errors,
      },
      metadata: {
        companyName: analysis.companyName,
        sectorCatalogId: analysis.sectorCatalogId ?? null,
        sectorSource: analysis.sectorSource ?? null,
        roleTitle: analysis.jobTitle,
        roleFamily: analysis.roleFamily,
        warningCount: validationWarnings.length,
        warnings: validationWarnings,
      },
    });
    return {
      ...base,
      status: "validation_failed",
      rawOutput: ai.rawOutput,
      normalizedOutput: validation.output,
      validationWarnings,
      validationErrors: [
        ...validation.errors,
        "Normalized AI output did not produce exactly 3 drafts.",
      ],
      debugError: {
        stage: "normalization_failed",
        message: "Normalized AI output did not produce exactly 3 drafts.",
        model: config.model,
        promptVersion: config.promptVersion,
        schemaVersion: config.schemaVersion,
      },
      tokenUsage: ai.tokenUsage,
      errorMessage: "AI scenario normalization failed.",
    };
  }

  if (cacheStatus !== "hit") {
    await writeOpenAiCallCache({
      identity: cacheIdentity,
      responseJson: ai.rawOutput,
      metadataJson: {
        tokenUsage: ai.tokenUsage,
        normalizedScenarioCount: validation.output.scenarioOptions.length,
        acceptedDraftCount: drafts.length,
      },
      overwrite: cacheStatus === "bypass",
    });
  }

  recordAiDebugPayloadEvent({
    stage: "scenario_suggestions",
    provider: "internal",
    model: config.model,
    jobAnalysisId: analysis.id,
    status: "success",
    requestPayload: inputSnapshot,
    responseParsed: ai.output,
    normalizedOutput: {
      aiOutput: validation.output,
      drafts,
    },
    completedAt: new Date().toISOString(),
    metadata: {
      companyName: analysis.companyName,
      sectorCatalogId: analysis.sectorCatalogId ?? null,
      sectorSource: analysis.sectorSource ?? null,
      roleTitle: analysis.jobTitle,
      roleFamily: analysis.roleFamily,
      warningCount: validationWarnings.length,
      warnings: validationWarnings,
    },
  });

  return {
    ...base,
    status: "success",
    rawOutput: ai.rawOutput,
    normalizedOutput: validation.output,
    validationWarnings,
    validationErrors: validation.errors,
    tokenUsage: ai.tokenUsage,
    drafts,
  };
}

export function buildAiScenarioCacheIdentity({
  inputSnapshot,
  analysis,
  config,
}: {
  inputSnapshot: AiScenarioInputSnapshot;
  analysis: AiScenarioGenerationContext["analysis"];
  config: ReturnType<typeof getAiScenarioGenerationConfig>;
}): OpenAiCallCacheIdentity {
  return {
    cacheScope: "scenario_generation",
    inputHash: sha256Json(inputSnapshot),
    model: config.model,
    promptVersion: config.promptVersion,
    schemaVersion: config.schemaVersion,
    frameworkVersion: analysis.approvedEvaluationPlan?.catalogVersion ?? null,
    companyContextHash: sha256Json({
      contextVersion: AI_SCENARIO_CONTEXT_VERSION,
      companyName: analysis.companyName,
      sector: analysis.sector,
      sectorCatalogId: analysis.sectorCatalogId ?? null,
      productType: analysis.productType,
      targetUsers: analysis.targetUsers,
    }),
    jobTextHash: sha256Text(normalizeTextForCache(analysis.jobPostText)),
    payloadHash: sha256Json({
      inputSnapshot,
      contextVersion: AI_SCENARIO_CONTEXT_VERSION,
      roleCapabilityTaxonomyVersion: ROLE_CAPABILITY_TAXONOMY_VERSION,
      caseSpecVersion: SCENARIO_CASE_SPEC_VERSION,
      workPackVersion: SCENARIO_WORK_PACK_VERSION,
      workPackPromptVersion: SCENARIO_WORK_PACK_PROMPT_VERSION,
      deterministicEngine: "scenario-engine-v2",
      approvedEvaluationPlanSchema:
        analysis.approvedEvaluationPlan?.schemaVersion ?? null,
    }),
  };
}

function validateCachedScenarioOutput(
  value: unknown,
  inputSnapshot: AiScenarioInputSnapshot
): { success: true; data: AiScenarioOutput } | { success: false; error: string } {
  try {
    const normalized = normalizeAiScenarioOutputSignals(value, inputSnapshot);
    const validation = validateAiScenarioOutput(normalized.output, inputSnapshot);
    if (validation.ok && validation.output) {
      return { success: true, data: value as AiScenarioOutput };
    }
    return {
      success: false,
      error: validation.errors.slice(0, 5).join("; ") || "scenario output invalid",
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "scenario cache validation failed",
    };
  }
}

export function buildAiScenarioInputSnapshot(
  analysis: AiScenarioGenerationContext["analysis"],
  repairInstructions?: string[]
): AiScenarioInputSnapshot {
  if (!analysis.approvedEvaluationPlan) {
    throw new Error("Approved evaluation plan is required for AI scenario generation.");
  }
  const planSummary = evaluationPlanSummary(analysis.approvedEvaluationPlan);
  return {
    contextVersion: AI_SCENARIO_CONTEXT_VERSION,
    jobAnalysisId: analysis.id,
    companyName: analysis.companyName,
    sector: analysis.sector,
    sectorCatalogId: analysis.sectorCatalogId ?? null,
    sectorSource: analysis.sectorSource ?? null,
    productType: analysis.productType,
    targetUsers: analysis.targetUsers,
    companyDescription: analysis.companyDescription,
    realBusinessProblems: analysis.realBusinessProblems,
    jobTitle: analysis.jobTitle,
    roleFamily: analysis.roleFamily,
    seniority: analysis.seniority,
    jobDescription: analysis.jobPostText,
    firstMonthResponsibilities: analysis.firstMonthResponsibilities,
    successfulCandidateDescription: analysis.successDefinition,
    techStack: analysis.techStack,
    mustHaveSkills: analysis.mustHaveSkills,
    niceToHaveSkills: analysis.niceToHaveSkills,
    selectedSkillAtlasAreas: planSummary.measurementAreaLabels,
    evaluationPriorities: planSummary.priorityLabels,
    evaluationPreference: analysis.approvedEvaluationPlan.depth,
    candidateDuration: `${analysis.approvedEvaluationPlan.durationMinutes} dakika`,
    scenarioPreference: planSummary.approachLabel,
    deterministicSummary: {
      companyContextSummary: analysis.analysisOutput.companyContextSummary,
      scenarioBriefText: analysis.analysisOutput.scenarioBriefText,
      recommendedScenarioType: analysis.analysisOutput.recommendedScenarioType,
      measuredSkillAreas: planSummary.measurementAreaLabels,
      testedSkills: analysis.scenarioBrief?.testedSkills ?? [],
      supportingSkills: analysis.scenarioBrief?.supportingSkills ?? [],
    },
    constraints: {
      roleFamily: analysis.roleFamily,
      seniority: analysis.seniority,
      sector: analysis.sector,
      productType: analysis.productType,
    },
    approvedEvaluationPlan: analysis.approvedEvaluationPlan,
    approvedEvaluationPlanHash:
      analysis.approvedEvaluationPlanHash ?? null,
    evaluationApproach:
      buildEvaluationApproachSnapshotFromApprovedPlan(
        analysis.approvedEvaluationPlan
      ),
    approvedEvaluationPlanLabels: {
      measurementAreas: planSummary.measurementAreaLabels,
      priorities: planSummary.priorityLabels,
      approach: planSummary.approachLabel,
    },
    contextReconciliation: analysis.scenarioBrief?.reconciledContext,
    repairInstructions: repairInstructions?.length
      ? repairInstructions.slice(0, 5)
      : undefined,
  };
}

function hashJson(value: unknown) {
  return sha256Json(value).slice(0, 16);
}
