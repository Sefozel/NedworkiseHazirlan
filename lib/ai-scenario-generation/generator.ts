import { createHash } from "node:crypto";
import { getAiScenarioGenerationConfig } from "@/lib/ai-scenario-generation/env";
import {
  normalizeAiScenarioOutputSignals,
  normalizeAiScenarioSuggestions,
} from "@/lib/ai-scenario-generation/normalizer";
import { requestAiScenarioGeneration } from "@/lib/ai-scenario-generation/openai-client";
import { evaluationPlanSummary } from "@/lib/evaluation-framework/summary";
import type {
  AiScenarioGenerationContext,
  AiScenarioGenerationResult,
  AiScenarioInputSnapshot,
} from "@/lib/ai-scenario-generation/types";
import { validateAiScenarioOutput } from "@/lib/ai-scenario-generation/validator";

export async function generateAiScenarioDrafts({
  analysis,
  deterministicDrafts,
  repairInstructions,
  env = process.env,
}: AiScenarioGenerationContext): Promise<AiScenarioGenerationResult> {
  const config = getAiScenarioGenerationConfig(env);
  const inputSnapshot = buildAiScenarioInputSnapshot(analysis, repairInstructions);
  const inputHash = hashJson(inputSnapshot);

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

  const ai = await requestAiScenarioGeneration(inputSnapshot, config);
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

export function buildAiScenarioInputSnapshot(
  analysis: AiScenarioGenerationContext["analysis"],
  repairInstructions?: string[]
): AiScenarioInputSnapshot {
  if (!analysis.approvedEvaluationPlan) {
    throw new Error("Approved evaluation plan is required for AI scenario generation.");
  }
  const planSummary = evaluationPlanSummary(analysis.approvedEvaluationPlan);
  return {
    jobAnalysisId: analysis.id,
    companyName: analysis.companyName,
    sector: analysis.sector,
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
    approvedEvaluationPlanLabels: {
      measurementAreas: planSummary.measurementAreaLabels,
      priorities: planSummary.priorityLabels,
      approach: planSummary.approachLabel,
    },
    repairInstructions: repairInstructions?.length
      ? repairInstructions.slice(0, 5)
      : undefined,
  };
}

function hashJson(value: unknown) {
  return createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}
