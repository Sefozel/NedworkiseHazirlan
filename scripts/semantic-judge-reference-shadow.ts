import {
  buildAssessmentDesignJudgeInput,
  buildCandidateIntegrityJudgeInput,
  type AssessmentDesignJudgeInput,
  type CandidateIntegrityJudgeInput,
  type CandidateIntegrityJudgeReport,
  type SemanticJudgeLane,
} from "../lib/semantic-judge-contracts";
import {
  executeSemanticJudge,
  type SemanticJudgeExecutionConfig,
  type SemanticJudgeExecutionResult,
} from "../lib/semantic-judge-execution";
import {
  assertReferenceCaseBindingCurrent,
  buildReferenceJudgeInput,
  scoreReferenceObservation,
  type JudgeReferenceCase,
  type MechanicalReferenceCase,
  type NormalizedJudgeObservation,
} from "./judge-reference-case";
import { buildReferenceSemanticJudgeTrustedSource } from "./judge-reference-cases";

export const SEMANTIC_JUDGE_REFERENCE_SHADOW_VERSION =
  "semantic-judge-reference-shadow-v1" as const;

export type ReferenceJudgeLaneRouting =
  | "assessment_design"
  | "candidate_integrity"
  | "both";

export type SemanticJudgeReferenceShadowObservation = Readonly<{
  caseId: string;
  caseKind: JudgeReferenceCase["kind"];
  routing: ReferenceJudgeLaneRouting;
  lane: SemanticJudgeLane;
  candidateExposureContentHash: string;
  execution: SemanticJudgeExecutionResult;
  mechanicalScore: ReturnType<typeof scoreReferenceObservation> | null;
  provisionalObservation:
    | Readonly<{
        decision: string | null;
        findingCount: number;
        uncertaintyReason: string | null;
      }>
    | null;
}>;

export function buildAssessmentDesignReferenceJudgeInput(
  referenceCase: JudgeReferenceCase
): AssessmentDesignJudgeInput {
  assertReferenceCaseBindingCurrent(referenceCase);
  const baseInput = buildReferenceJudgeInput(referenceCase);
  return buildAssessmentDesignJudgeInput(
    baseInput.candidateExposureBundle,
    buildReferenceSemanticJudgeTrustedSource(
      baseInput.candidateExposureBundle
    )
  );
}

export function buildCandidateIntegrityReferenceJudgeInput(
  referenceCase: JudgeReferenceCase
): CandidateIntegrityJudgeInput {
  assertReferenceCaseBindingCurrent(referenceCase);
  const baseInput = buildReferenceJudgeInput(referenceCase);
  return buildCandidateIntegrityJudgeInput(
    baseInput.candidateExposureBundle,
    buildReferenceSemanticJudgeTrustedSource(
      baseInput.candidateExposureBundle
    )
  );
}

export function resolveReferenceJudgeLaneRouting(
  referenceCase: JudgeReferenceCase
): ReferenceJudgeLaneRouting {
  if (referenceCase.kind === "MECHANICAL_GOLD") {
    return "candidate_integrity";
  }
  switch (referenceCase.provisionalAssessment.category) {
    case "REDUNDANCY":
    case "EVIDENCE_INSUFFICIENCY":
    case "LEVEL_MISMATCH":
    case "LEGACY_TESTING_AMBIGUITY":
      return "assessment_design";
    case "CROSS_ARTIFACT_LEAKAGE":
      return "candidate_integrity";
    case "NECESSARY_HINT":
    case "EXCESSIVE_HINT":
    case "OVER_EXPLAINED_EXPECTED_BEHAVIOR":
      return "both";
  }
}

export async function runSemanticJudgeReferenceShadow(input: {
  referenceCases: readonly JudgeReferenceCase[];
  designConfig: SemanticJudgeExecutionConfig;
  integrityConfig: SemanticJudgeExecutionConfig;
  maxCalls: number;
}): Promise<readonly SemanticJudgeReferenceShadowObservation[]> {
  if (!Number.isInteger(input.maxCalls) || input.maxCalls <= 0) {
    throw new Error("Reference shadow maxCalls must be a positive integer.");
  }
  const observations: SemanticJudgeReferenceShadowObservation[] = [];
  let attemptedCalls = 0;
  for (const referenceCase of input.referenceCases) {
    const routing = resolveReferenceJudgeLaneRouting(referenceCase);
    const lanes: readonly SemanticJudgeLane[] =
      routing === "both"
        ? ["assessment_design", "candidate_integrity"]
        : [routing];
    for (const lane of lanes) {
      if (attemptedCalls >= input.maxCalls) {
        return Object.freeze(observations);
      }
      attemptedCalls += 1;
      const trustedSource = buildReferenceSemanticJudgeTrustedSource(
        referenceCase.candidateInput.candidateExposureBundle
      );
      const execution =
        lane === "assessment_design"
          ? await executeSemanticJudge(
              buildAssessmentDesignReferenceJudgeInput(referenceCase),
              input.designConfig,
              trustedSource.generatorIdentity ?? null
            )
          : await executeSemanticJudge(
              buildCandidateIntegrityReferenceJudgeInput(referenceCase),
              input.integrityConfig,
              trustedSource.generatorIdentity ?? null
            );
      const mechanicalScore =
        referenceCase.kind === "MECHANICAL_GOLD" &&
        lane === "candidate_integrity" &&
        execution.operationalStatus === "SUCCEEDED" &&
        execution.report?.lane === "candidate_integrity"
          ? scoreReferenceObservation(
              referenceCase,
              normalizeIntegrityReportForReferenceScorer(
                referenceCase,
                execution.report
              )
            )
          : referenceCase.kind === "PROVISIONAL_REFERENCE"
            ? scoreReferenceObservation(referenceCase, {
                decision:
                  execution.report?.overallDecision,
                findings: [],
              })
            : null;
      observations.push(
        Object.freeze({
          caseId: referenceCase.caseId,
          caseKind: referenceCase.kind,
          routing,
          lane,
          candidateExposureContentHash:
            referenceCase.candidateInput.candidateExposureBundle
              .candidateExposureContentHash,
          execution,
          mechanicalScore,
          provisionalObservation:
            referenceCase.kind === "PROVISIONAL_REFERENCE"
              ? Object.freeze({
                  decision:
                    execution.report?.overallDecision ?? null,
                  findingCount:
                    execution.report?.lane === "candidate_integrity"
                      ? execution.report.findings.length
                      : 0,
                  uncertaintyReason:
                    execution.report?.uncertaintyReason ?? null,
                })
              : null,
        })
      );
    }
  }
  return Object.freeze(observations);
}

export function normalizeIntegrityReportForReferenceScorer(
  referenceCase: MechanicalReferenceCase,
  report: CandidateIntegrityJudgeReport
): NormalizedJudgeObservation {
  return {
    decision: report.overallDecision,
    findings: report.findings.map((finding) => {
        const evidence = finding.candidateEvidence[0];
        return {
          findingCode: finding.findingCode,
          surface: mechanicalSurface(
            referenceCase,
            finding.surface,
            evidence.surface
          ),
          ...(finding.artifactReferences[0]
            ? {
                artifactReference: finding.artifactReferences[0],
              }
            : {}),
          ...(finding.questionReferences[0]
            ? {
                questionReference: finding.questionReferences[0],
              }
            : {}),
          evidenceText: evidence.excerpt,
        };
      }),
  };
}

function mechanicalSurface(
  referenceCase: MechanicalReferenceCase,
  findingSurface: CandidateIntegrityJudgeReport["findings"][number]["surface"],
  evidenceSurface: CandidateIntegrityJudgeReport["findings"][number]["candidateEvidence"][number]["surface"]
): MechanicalReferenceCase["oracle"]["surface"] {
  if (
    referenceCase.oracle.surface === "document_body" &&
    (evidenceSurface === "DOWNLOAD_PAYLOAD" ||
      evidenceSurface === "ARTIFACT_PREVIEW")
  ) {
    return "document_body";
  }
  const surface = findingSurface === "CROSS_ARTIFACT" ||
    findingSurface === "PACKAGE_LEVEL"
    ? evidenceSurface
    : findingSurface;
  switch (surface) {
    case "SCENARIO":
    case "INSTRUCTIONS":
      return "document_body";
    case "QUESTION":
      return "question_text";
    case "ARTIFACT_TITLE":
      return "artifact_title";
    case "ARTIFACT_DESCRIPTION":
      return "artifact_description";
    case "ARTIFACT_METADATA":
      return "artifact_metadata";
    case "ARTIFACT_PREVIEW":
      return "artifact_preview";
    case "DOWNLOAD_FILENAME":
      return "download_filename";
    case "DOWNLOAD_PAYLOAD":
      return "download_payload";
  }
}
