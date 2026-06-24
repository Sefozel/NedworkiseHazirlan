import { createHash } from "node:crypto";
import { NEDA_HUMAN_REPORT_AI_PROMPT_VERSION } from "@/lib/neda-human-report/ai-narrative/prompt";
import { NEDA_HUMAN_REPORT_AI_SCHEMA_VERSION } from "@/lib/neda-human-report/ai-narrative/schema";
import type {
  AiNarrativeInput,
  AiNarrativeProvider,
} from "@/lib/neda-human-report/ai-narrative/types";

export const NEDA_HUMAN_REPORT_AI_CACHE_VERSION = "2026-05-31-v3";

export type HumanReportAiCacheKeyParts = {
  cacheKey: string;
  cacheKeyPreview: string;
  inputHash: string;
  promptVersion: string;
  schemaVersion: string;
  cacheVersion: string;
};

export function buildHumanReportAiCacheKey(input: {
  aiInput: AiNarrativeInput;
  provider: AiNarrativeProvider;
  model: string;
}): HumanReportAiCacheKeyParts {
  const inputHash = sha256(
    stableStringify({
      humanReportInput: safeHumanReportInputSnapshot(input.aiInput),
      deterministicHumanReport: input.aiInput.deterministicHumanReport,
      safeEvaluationSnapshot: input.aiInput.safeEvaluationSnapshot,
    })
  );
  const applicationId =
    input.aiInput.humanReportInput.applicationId ??
    input.aiInput.humanReportInput.candidateId ??
    "anonymous";
  const promptVersion = NEDA_HUMAN_REPORT_AI_PROMPT_VERSION;
  const schemaVersion = NEDA_HUMAN_REPORT_AI_SCHEMA_VERSION;
  const cacheVersion = NEDA_HUMAN_REPORT_AI_CACHE_VERSION;
  const cacheKey = [
    "neda-human-report-ai",
    cacheVersion,
    applicationId,
    inputHash,
    input.provider,
    input.model,
    promptVersion,
    schemaVersion,
    input.aiInput.locale,
  ].join(":");

  return {
    cacheKey,
    cacheKeyPreview: sha256(cacheKey).slice(0, 12),
    inputHash,
    promptVersion,
    schemaVersion,
    cacheVersion,
  };
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

function safeHumanReportInputSnapshot(input: AiNarrativeInput) {
  const humanInput = input.humanReportInput;
  return {
    applicationId: humanInput.applicationId,
    candidateId: humanInput.candidateId,
    roleFamily: humanInput.roleFamily,
    sector: humanInput.sector,
    seniority: humanInput.seniority,
    scenarioDifficulty: humanInput.scenarioDifficulty,
    scenarioType: humanInput.scenarioType,
    analysisDepth: humanInput.analysisDepth,
    scenarioMode: humanInput.scenarioMode,
    companyEvaluationPriorities: humanInput.companyEvaluationPriorities,
    mustHaveSkills: humanInput.mustHaveSkills,
    niceToHaveSkills: humanInput.niceToHaveSkills,
    roleCriticality: humanInput.roleCriticality,
    overallFit: humanInput.overallFit,
    segment: humanInput.segment,
    evidenceConfidence: humanInput.evidenceConfidence,
    shortAnswerCalibration: humanInput.shortAnswerCalibration,
    capsApplied: humanInput.capsApplied,
    longGenericCapApplied: humanInput.longGenericCapApplied,
    weakMixedGenericCapApplied: humanInput.weakMixedGenericCapApplied,
    strongSignals: humanInput.strongSignals,
    weakSignals: humanInput.weakSignals,
    missingSignals: humanInput.missingSignals,
    detectedRisks: humanInput.detectedRisks,
    evidenceTypesDetected: humanInput.evidenceTypesDetected,
    miniVerification: humanInput.miniVerification,
    verifyVoiceStatus: humanInput.verifyVoiceStatus,
    candidateAnswersHash: humanInput.candidateAnswers
      ? sha256(stableStringify(humanInput.candidateAnswers))
      : undefined,
    scenarioMetadataHash: humanInput.scenarioMetadata
      ? sha256(stableStringify(humanInput.scenarioMetadata))
      : undefined,
  };
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
