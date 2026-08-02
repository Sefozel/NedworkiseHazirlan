import assert from "node:assert/strict";
import { buildCandidateEvidenceDebugSummary } from "../lib/candidate-evidence-debug-summary";
import { CANDIDATE_EVIDENCE_BUDGET_VERSION } from "../lib/candidate-evidence-budget";
import { CANDIDATE_EVIDENCE_REDUNDANCY_VERSION } from "../lib/candidate-evidence-plan";
import { QUESTION_EVIDENCE_CLOSURE_VERSION } from "../lib/question-evidence-closure";
import { LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION } from "../lib/logical-evidence-identifier-contract";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "../lib/work-pack-repair-patch";

const secretRawCode = "SECRET_RAW_SOURCE_CODE";
const secretRubric = "SECRET_RUBRIC_TEXT";
const secretCandidateResponse = "SECRET_CANDIDATE_RESPONSE";

const currentSummary = buildCandidateEvidenceDebugSummary({
  candidatePackage: {
    artifacts: [
      {
        id: "source",
        candidateVisible: true,
        evidenceTier: "core",
        content: secretRawCode,
        plannerRationale: "must never enter the aggregate summary",
      },
      { id: "render", candidateVisible: true, evidenceTier: "core" },
      { id: "trace", candidateVisible: true, evidenceTier: "core" },
      { id: "test", candidateVisible: true, evidenceTier: "supporting" },
      { id: "hidden", candidateVisible: false, evidenceTier: "core" },
    ],
  },
  scenarioDataPackEvaluation: {
    rubric: secretRubric,
    generationMetadata: {
      evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
      evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
      evidenceBudgetProfile: "balanced",
      targetCoreArtifactCount: 3,
      maximumCandidateArtifactCount: 4,
      actualCoreArtifactCount: 99,
      actualSupportingArtifactCount: 99,
      initialCandidateArtifactCount: 8,
      finalCandidateArtifactCount: 99,
      exactDuplicateCount: 1,
      semanticRedundancyCount: 2,
      redundantArtifactCount: 3,
      simplificationRepairApplied: true,
      uniqueEvidenceContributionSummary: {
        minimumRatio: 0.25,
        averageRatio: 0.5,
        maximumRatio: 1,
        rubricText: secretRubric,
      },
      requiredEvidenceModalities: [
        "test_evidence",
        "source_code",
        "source_code",
        "invalid modality containing prose",
      ],
      validationReport: { ok: true, rubricText: secretRubric },
      questionEvidenceClosureVersion: QUESTION_EVIDENCE_CLOSURE_VERSION,
      questionEvidenceClosureApplied: true,
      canonicalizedQuestionCount: 4,
      canonicalizedArtifactMembershipCount: 4,
      unresolvedQuestionEvidenceMembershipCount: 0,
      repairAvoidedByQuestionEvidenceClosure: true,
      questionEvidenceClosureIssueCodes: [],
      logicalEvidenceIdentifierContractVersion:
        LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
      workPackRepairPatchVersion: WORK_PACK_REPAIR_PATCH_VERSION,
      placeholderIdentifierCount: 2,
      placeholderIdentifierPaths: [
        "questions.0.rubricCriteria.0.evidenceRefs.1.fieldId",
        "artifacts.3.referencedFieldIds.0",
        secretRubric,
      ],
      deterministicIdentifierReplacementCount: 1,
      constrainedRepairChoiceCount: 17,
      unresolvedConcreteIdentifierIssueCount: 0,
      repairPatchApplied: true,
      repairPatchNoProgress: false,
      candidateResponse: secretCandidateResponse,
      rawArtifactContent: secretRawCode,
    },
  },
});

assert.deepEqual(currentSummary, {
  evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
  evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
  evidenceBudgetProfile: "balanced",
  targetCoreArtifactCount: 3,
  maximumCandidateArtifactCount: 4,
  actualCoreArtifactCount: 3,
  actualSupportingArtifactCount: 1,
  initialCandidateArtifactCount: 8,
  finalCandidateArtifactCount: 4,
  actualCandidateArtifactCount: 4,
  recommendedBudgetMax: 4,
  exactDuplicateCount: 1,
  semanticRedundancyCount: 2,
  redundantArtifactCount: 3,
  redundancyIssueCount: 3,
  simplificationRepairApplied: true,
  uniqueEvidenceContributionSummary: {
    minimumRatio: 0.25,
    averageRatio: 0.5,
    maximumRatio: 1,
  },
  requiredEvidenceModalities: ["source_code", "test_evidence"],
  productionValidationPassed: true,
  questionEvidenceClosureVersion: QUESTION_EVIDENCE_CLOSURE_VERSION,
  questionEvidenceClosureApplied: true,
  canonicalizedQuestionCount: 4,
  canonicalizedArtifactMembershipCount: 4,
  unresolvedQuestionEvidenceMembershipCount: 0,
  repairAvoidedByQuestionEvidenceClosure: true,
  questionEvidenceClosureIssueCodes: [],
  logicalEvidenceIdentifierContractVersion:
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
  workPackRepairPatchVersion: WORK_PACK_REPAIR_PATCH_VERSION,
  placeholderIdentifierCount: 2,
  placeholderIdentifierPaths: [
    "artifacts.3.referencedFieldIds.0",
    "questions.0.rubricCriteria.0.evidenceRefs.1.fieldId",
  ],
  deterministicIdentifierReplacementCount: 1,
  constrainedRepairChoiceCount: 17,
  unresolvedConcreteIdentifierIssueCount: 0,
  repairPatchApplied: true,
  repairPatchNoProgress: false,
  legacyEvidenceBudgetMode: false,
});

const serializedCurrentSummary = JSON.stringify(currentSummary);
assert.doesNotMatch(serializedCurrentSummary, /SECRET_/);
assert.doesNotMatch(
  serializedCurrentSummary,
  /(?:rawArtifactContent|candidateResponse|hiddenFinding|plannerRationale|SECRET_RUBRIC_TEXT)/i
);

const legacyCandidatePackage = {
  version: "scenario-work-pack-v2",
  artifacts: Array.from({ length: 5 }, (_, index) => ({
    id: `legacy-${index + 1}`,
    candidateVisible: true,
    content: `legacy raw artifact ${index + 1}`,
  })),
};
const legacyBefore = JSON.stringify(legacyCandidatePackage);
const legacySummary = buildCandidateEvidenceDebugSummary({
  candidatePackage: legacyCandidatePackage,
  scenarioDataPackEvaluation: {
    version: "scenario-work-pack-evaluation-v3",
    generationMetadata: {
      promptVersion: "ai-scenario-work-pack-v7",
      artifactGeneratorVersion: "ai-artifact-generator-v8",
    },
  },
});

assert.equal(legacySummary.legacyEvidenceBudgetMode, true);
assert.equal(legacySummary.actualCandidateArtifactCount, 5);
assert.equal(legacySummary.actualCoreArtifactCount, 5);
assert.equal(legacySummary.actualSupportingArtifactCount, 0);
assert.equal(legacySummary.recommendedBudgetMax, undefined);
assert.equal(legacySummary.productionValidationPassed, undefined);
assert.equal(JSON.stringify(legacyCandidatePackage), legacyBefore);

console.log("candidate-evidence-debug-summary.test.ts PASS");
