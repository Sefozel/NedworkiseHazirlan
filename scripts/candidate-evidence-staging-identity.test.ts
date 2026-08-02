import assert from "node:assert/strict";
import { sha256Json } from "../lib/ai-call-cache";
import {
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  type CandidateEvidenceBudgetProfileId,
} from "../lib/candidate-evidence-budget";
import { CANDIDATE_EVIDENCE_REDUNDANCY_VERSION } from "../lib/candidate-evidence-plan";
import { CANDIDATE_ARTIFACT_POLICY_VERSION } from "../lib/candidate-artifact-policy";
import { CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION } from "../lib/candidate-artifact-content-contract";
import { LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION } from "../lib/logical-evidence-identifier-contract";
import { QUESTION_EVIDENCE_CLOSURE_VERSION } from "../lib/question-evidence-closure";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "../lib/work-pack-repair-patch";
import { buildTrustedEvaluatorSourceLedgerIdentity } from "../lib/evaluator-provenance";
import {
  SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION,
  SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  buildScenarioPackageGenerationFlightIdentity,
  buildScenarioPackageStagingIdentity,
  type ScenarioPackageStagingIdentityInput,
} from "../lib/scenario-package-staging";
import { SCENARIO_WORK_PACK_EVALUATION_VERSION } from "../lib/scenario-work-pack";

function main() {
  assertEvidenceIdentityMutationsInvalidateKeys();
  assertEvidenceFieldsArePersistedForValidation();
  assertPreP2FingerprintCannotBeReused();
  assertPreP21FingerprintCannotBeReused();
  assertPreP22FingerprintCannotBeReused();
  assertPreP23FingerprintCannotBeReused();
  assertLegacyCompilerPlannerIdentityCannotBeReused();

  assert.equal(
    SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
    "scenario-package-prepared-output-v1"
  );
  assert.equal(
    SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION,
    "scenario-package-generation-flight-v1"
  );

  console.log("candidate evidence staging identity tests passed");
}

function baseIdentityInput(
  profileId: CandidateEvidenceBudgetProfileId = "balanced"
): ScenarioPackageStagingIdentityInput {
  return {
    jobAnalysisId: "job-p2-evidence",
    selectedScenarioId: "scenario-p2-evidence",
    selectedScenarioGenerationKey: "generation-p2-evidence",
    selectedScenarioInputHash: "input-hash-p2-evidence-0000000000000000",
    approvedJobContextHash: "job-context-p2-0000000000000000",
    approvedEvaluationPlanHash: "plan-p2-000000000000000000000",
    evaluationApproachId: "code_review",
    materialContractVersion: "evaluation-approach-material-contract-v1",
    promptVersion: "ai-scenario-work-pack-v8",
    schemaVersion: "ai-scenario-work-pack-schema-v6",
    compilerVersion: "ai-artifact-generator-v9",
    plannerVersion: "artifact-planner-v5",
    evaluatorVersion: SCENARIO_WORK_PACK_EVALUATION_VERSION,
    trustedSourceLedgerIdentity:
      buildTrustedEvaluatorSourceLedgerIdentity([]),
    evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: profileId,
    candidateArtifactPolicyVersion: CANDIDATE_ARTIFACT_POLICY_VERSION,
    candidateArtifactEvidenceContractVersion:
      CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    logicalEvidenceIdentifierContractVersion:
      LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
    workPackRepairPatchVersion: WORK_PACK_REPAIR_PATCH_VERSION,
    questionEvidenceClosureVersion: QUESTION_EVIDENCE_CLOSURE_VERSION,
    stagingPayloadVersion: SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  };
}

function assertEvidenceIdentityMutationsInvalidateKeys() {
  const base = baseIdentityInput();
  const canonical = buildScenarioPackageStagingIdentity(base);
  const canonicalFlight =
    buildScenarioPackageGenerationFlightIdentity(canonical);

  const mutations: Array<Partial<ScenarioPackageStagingIdentityInput>> = [
    { evidenceBudgetVersion: "candidate-evidence-budget-v2" },
    { evidenceRedundancyVersion: "candidate-evidence-redundancy-v2" },
    { evidenceBudgetProfileId: "lean" },
    { evidenceBudgetProfileId: "discriminating" },
    { evidenceBudgetProfileId: "complex" },
    {
      candidateArtifactPolicyVersion:
        `${CANDIDATE_ARTIFACT_POLICY_VERSION}-other`,
    },
    {
      candidateArtifactEvidenceContractVersion:
        `${CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION}-other`,
    },
    {
      logicalEvidenceIdentifierContractVersion:
        `${LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION}-other`,
    },
    {
      workPackRepairPatchVersion: `${WORK_PACK_REPAIR_PATCH_VERSION}-other`,
    },
    {
      questionEvidenceClosureVersion:
        `${QUESTION_EVIDENCE_CLOSURE_VERSION}-other`,
    },
  ];

  for (const mutation of mutations) {
    const changed = buildScenarioPackageStagingIdentity({
      ...base,
      ...mutation,
    });
    const changedFlight =
      buildScenarioPackageGenerationFlightIdentity(changed);
    assert.notEqual(
      changed.stagingKey,
      canonical.stagingKey,
      JSON.stringify(mutation)
    );
    assert.notEqual(
      changedFlight.inputFingerprint,
      canonicalFlight.inputFingerprint,
      JSON.stringify(mutation)
    );
    assert.notEqual(
      changedFlight.flightKey,
      canonicalFlight.flightKey,
      JSON.stringify(mutation)
    );
  }
}

function assertEvidenceFieldsArePersistedForValidation() {
  const identity = buildScenarioPackageStagingIdentity(baseIdentityInput());
  const identityRecord = identity as unknown as Record<string, unknown>;

  assert.equal(
    identity.evidenceBudgetVersion,
    CANDIDATE_EVIDENCE_BUDGET_VERSION
  );
  assert.equal(
    identity.evidenceRedundancyVersion,
    CANDIDATE_EVIDENCE_REDUNDANCY_VERSION
  );
  assert.equal(identity.evidenceBudgetProfileId, "balanced");
  assert.equal(
    identity.candidateArtifactPolicyVersion,
    CANDIDATE_ARTIFACT_POLICY_VERSION
  );
  assert.equal(
    identity.candidateArtifactEvidenceContractVersion,
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION
  );
  assert.equal(
    identity.logicalEvidenceIdentifierContractVersion,
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
  );
  assert.equal(
    identity.workPackRepairPatchVersion,
    WORK_PACK_REPAIR_PATCH_VERSION
  );
  assert.equal(
    identity.questionEvidenceClosureVersion,
    QUESTION_EVIDENCE_CLOSURE_VERSION
  );
  assert.equal(
    Object.keys(identityRecord).sort().join("|"),
    [
      "approvedEvaluationPlanHash",
      "approvedJobContextHash",
      "compilerVersion",
      "candidateArtifactEvidenceContractVersion",
      "candidateArtifactPolicyVersion",
      "evaluationApproachId",
      "evidenceBudgetProfileId",
      "evidenceBudgetVersion",
      "evidenceRedundancyVersion",
      "jobAnalysisId",
      "logicalEvidenceIdentifierContractVersion",
      "materialContractVersion",
      "plannerVersion",
      "promptVersion",
      "questionEvidenceClosureVersion",
      "schemaVersion",
      "selectedScenarioGenerationKey",
      "selectedScenarioId",
      "selectedScenarioInputHash",
      "stagingKey",
      "stagingPayloadVersion",
      "workPackRepairPatchVersion",
    ]
      .sort()
      .join("|"),
    "the persisted identity must expose evidence contract fields for staging comparison"
  );
}

function assertPreP23FingerprintCannotBeReused() {
  const input = baseIdentityInput();
  const current = buildScenarioPackageStagingIdentity(input);
  const preP23Fingerprint = {
    jobAnalysisId: input.jobAnalysisId,
    selectedScenarioId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.selectedScenarioGenerationKey,
    selectedScenarioInputHash: input.selectedScenarioInputHash,
    approvedJobContextHash: input.approvedJobContextHash,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash,
    evaluationApproachId: input.evaluationApproachId ?? null,
    materialContractVersion: input.materialContractVersion ?? null,
    promptVersion: input.promptVersion,
    schemaVersion: input.schemaVersion,
    compilerVersion: input.compilerVersion,
    plannerVersion: input.plannerVersion,
    evaluatorVersion:
      input.evaluatorVersion ?? SCENARIO_WORK_PACK_EVALUATION_VERSION,
    trustedSourceLedgerIdentity:
      input.trustedSourceLedgerIdentity ??
      buildTrustedEvaluatorSourceLedgerIdentity([]),
    evidenceBudgetVersion:
      input.evidenceBudgetVersion ?? CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion:
      input.evidenceRedundancyVersion ??
      CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: input.evidenceBudgetProfileId ?? null,
    candidateArtifactPolicyVersion:
      input.candidateArtifactPolicyVersion ??
      CANDIDATE_ARTIFACT_POLICY_VERSION,
    candidateArtifactEvidenceContractVersion:
      input.candidateArtifactEvidenceContractVersion ??
      CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    questionEvidenceClosureVersion:
      input.questionEvidenceClosureVersion ??
      QUESTION_EVIDENCE_CLOSURE_VERSION,
    stagingPayloadVersion:
      input.stagingPayloadVersion ?? SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  };
  const preP23StagingKey = `scenario-package-staging:${sha256Json(
    preP23Fingerprint
  )}`;
  const preP23FingerprintHash = preP23StagingKey.slice(
    "scenario-package-staging:".length
  );
  const preP23FlightKey = `${SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION}:${preP23FingerprintHash}`;
  const currentFlight = buildScenarioPackageGenerationFlightIdentity(current);

  assert.notEqual(current.stagingKey, preP23StagingKey);
  assert.notEqual(currentFlight.inputFingerprint, preP23FingerprintHash);
  assert.notEqual(currentFlight.flightKey, preP23FlightKey);

  const omittedP23Versions = buildScenarioPackageStagingIdentity({
    ...input,
    logicalEvidenceIdentifierContractVersion: undefined,
    workPackRepairPatchVersion: undefined,
  });
  const explicitP23Versions = buildScenarioPackageStagingIdentity({
    ...input,
    logicalEvidenceIdentifierContractVersion:
      LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
    workPackRepairPatchVersion: WORK_PACK_REPAIR_PATCH_VERSION,
  });
  assert.equal(
    omittedP23Versions.stagingKey,
    explicitP23Versions.stagingKey,
    "omitted P2.3 versions use authoritative server defaults"
  );
  assert.notEqual(
    omittedP23Versions.stagingKey,
    preP23StagingKey,
    "authoritative P2.3 defaults invalidate the pre-identifier identity"
  );
}

function assertPreP21FingerprintCannotBeReused() {
  const input = baseIdentityInput();
  const current = buildScenarioPackageStagingIdentity(input);
  const preP21Fingerprint = {
    jobAnalysisId: input.jobAnalysisId,
    selectedScenarioId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.selectedScenarioGenerationKey,
    selectedScenarioInputHash: input.selectedScenarioInputHash,
    approvedJobContextHash: input.approvedJobContextHash,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash,
    evaluationApproachId: input.evaluationApproachId ?? null,
    materialContractVersion: input.materialContractVersion ?? null,
    promptVersion: input.promptVersion,
    schemaVersion: input.schemaVersion,
    compilerVersion: input.compilerVersion,
    plannerVersion: input.plannerVersion,
    evaluatorVersion:
      input.evaluatorVersion ?? SCENARIO_WORK_PACK_EVALUATION_VERSION,
    trustedSourceLedgerIdentity:
      input.trustedSourceLedgerIdentity ??
      buildTrustedEvaluatorSourceLedgerIdentity([]),
    evidenceBudgetVersion:
      input.evidenceBudgetVersion ?? CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion:
      input.evidenceRedundancyVersion ??
      CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: input.evidenceBudgetProfileId ?? null,
    stagingPayloadVersion:
      input.stagingPayloadVersion ?? SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  };
  const preP21StagingKey = `scenario-package-staging:${sha256Json(
    preP21Fingerprint
  )}`;
  const preP21FingerprintHash = preP21StagingKey.slice(
    "scenario-package-staging:".length
  );
  const preP21FlightKey = `${SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION}:${preP21FingerprintHash}`;
  const currentFlight = buildScenarioPackageGenerationFlightIdentity(current);

  assert.notEqual(current.stagingKey, preP21StagingKey);
  assert.notEqual(currentFlight.inputFingerprint, preP21FingerprintHash);
  assert.notEqual(currentFlight.flightKey, preP21FlightKey);

  const omittedContractVersions = buildScenarioPackageStagingIdentity({
    ...input,
    candidateArtifactPolicyVersion: undefined,
    candidateArtifactEvidenceContractVersion: undefined,
  });
  const explicitContractVersions = buildScenarioPackageStagingIdentity({
    ...input,
    candidateArtifactPolicyVersion: CANDIDATE_ARTIFACT_POLICY_VERSION,
    candidateArtifactEvidenceContractVersion:
      CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
  });
  assert.equal(
    omittedContractVersions.stagingKey,
    explicitContractVersions.stagingKey,
    "omitted P2.1 contract versions use authoritative server defaults"
  );
  assert.notEqual(
    omittedContractVersions.stagingKey,
    preP21StagingKey,
    "authoritative P2.1 defaults invalidate the old P2-only identity"
  );
}

function assertPreP22FingerprintCannotBeReused() {
  const input = baseIdentityInput();
  const current = buildScenarioPackageStagingIdentity(input);
  const preP22Fingerprint = {
    jobAnalysisId: input.jobAnalysisId,
    selectedScenarioId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.selectedScenarioGenerationKey,
    selectedScenarioInputHash: input.selectedScenarioInputHash,
    approvedJobContextHash: input.approvedJobContextHash,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash,
    evaluationApproachId: input.evaluationApproachId ?? null,
    materialContractVersion: input.materialContractVersion ?? null,
    promptVersion: input.promptVersion,
    schemaVersion: input.schemaVersion,
    compilerVersion: input.compilerVersion,
    plannerVersion: input.plannerVersion,
    evaluatorVersion:
      input.evaluatorVersion ?? SCENARIO_WORK_PACK_EVALUATION_VERSION,
    trustedSourceLedgerIdentity:
      input.trustedSourceLedgerIdentity ??
      buildTrustedEvaluatorSourceLedgerIdentity([]),
    evidenceBudgetVersion:
      input.evidenceBudgetVersion ?? CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion:
      input.evidenceRedundancyVersion ??
      CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: input.evidenceBudgetProfileId ?? null,
    candidateArtifactPolicyVersion:
      input.candidateArtifactPolicyVersion ??
      CANDIDATE_ARTIFACT_POLICY_VERSION,
    candidateArtifactEvidenceContractVersion:
      input.candidateArtifactEvidenceContractVersion ??
      CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    stagingPayloadVersion:
      input.stagingPayloadVersion ?? SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  };
  const preP22StagingKey = `scenario-package-staging:${sha256Json(
    preP22Fingerprint
  )}`;
  const preP22FingerprintHash = preP22StagingKey.slice(
    "scenario-package-staging:".length
  );
  const preP22FlightKey = `${SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION}:${preP22FingerprintHash}`;
  const currentFlight = buildScenarioPackageGenerationFlightIdentity(current);

  assert.notEqual(current.stagingKey, preP22StagingKey);
  assert.notEqual(currentFlight.inputFingerprint, preP22FingerprintHash);
  assert.notEqual(currentFlight.flightKey, preP22FlightKey);

  const omittedClosureVersion = buildScenarioPackageStagingIdentity({
    ...input,
    questionEvidenceClosureVersion: undefined,
  });
  const explicitClosureVersion = buildScenarioPackageStagingIdentity({
    ...input,
    questionEvidenceClosureVersion: QUESTION_EVIDENCE_CLOSURE_VERSION,
  });
  assert.equal(
    omittedClosureVersion.stagingKey,
    explicitClosureVersion.stagingKey,
    "omitted P2.2 closure version uses the authoritative server default"
  );
  assert.notEqual(
    omittedClosureVersion.stagingKey,
    preP22StagingKey,
    "the authoritative P2.2 default invalidates the pre-closure identity"
  );
}

function assertPreP2FingerprintCannotBeReused() {
  const input = baseIdentityInput();
  const current = buildScenarioPackageStagingIdentity(input);
  const preP2Fingerprint = {
    jobAnalysisId: input.jobAnalysisId,
    selectedScenarioId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.selectedScenarioGenerationKey,
    selectedScenarioInputHash: input.selectedScenarioInputHash,
    approvedJobContextHash: input.approvedJobContextHash,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash,
    evaluationApproachId: input.evaluationApproachId ?? null,
    materialContractVersion: input.materialContractVersion ?? null,
    promptVersion: input.promptVersion,
    schemaVersion: input.schemaVersion,
    compilerVersion: input.compilerVersion,
    plannerVersion: input.plannerVersion,
    evaluatorVersion:
      input.evaluatorVersion ?? SCENARIO_WORK_PACK_EVALUATION_VERSION,
    trustedSourceLedgerIdentity:
      input.trustedSourceLedgerIdentity ??
      buildTrustedEvaluatorSourceLedgerIdentity([]),
    stagingPayloadVersion:
      input.stagingPayloadVersion ?? SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  };
  const preP2StagingKey = `scenario-package-staging:${sha256Json(
    preP2Fingerprint
  )}`;
  const preP2FingerprintHash = preP2StagingKey.slice(
    "scenario-package-staging:".length
  );
  const preP2FlightKey = `${SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION}:${preP2FingerprintHash}`;
  const currentFlight = buildScenarioPackageGenerationFlightIdentity(current);

  assert.notEqual(current.stagingKey, preP2StagingKey);
  assert.notEqual(currentFlight.inputFingerprint, preP2FingerprintHash);
  assert.notEqual(currentFlight.flightKey, preP2FlightKey);

  const omittedEvidenceInputs = buildScenarioPackageStagingIdentity({
    ...input,
    evidenceBudgetVersion: undefined,
    evidenceRedundancyVersion: undefined,
    evidenceBudgetProfileId: undefined,
  });
  const explicitVersionDefaults = buildScenarioPackageStagingIdentity({
    ...input,
    evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: null,
  });
  assert.equal(
    omittedEvidenceInputs.stagingKey,
    explicitVersionDefaults.stagingKey,
    "omitted versions use canonical v1 defaults and an unresolved profile uses null"
  );
  assert.notEqual(
    omittedEvidenceInputs.stagingKey,
    preP2StagingKey,
    "the budget-v1 default must invalidate callers that have not been threaded yet"
  );
}

function assertLegacyCompilerPlannerIdentityCannotBeReused() {
  const currentInput = baseIdentityInput();
  const current = buildScenarioPackageStagingIdentity(currentInput);
  const legacyV8V4 = buildScenarioPackageStagingIdentity({
    ...currentInput,
    promptVersion: "ai-scenario-work-pack-v7",
    compilerVersion: "ai-artifact-generator-v8",
    plannerVersion: "artifact-planner-v4",
    evidenceBudgetVersion: undefined,
    evidenceRedundancyVersion: undefined,
    evidenceBudgetProfileId: undefined,
  });

  assert.notEqual(current.stagingKey, legacyV8V4.stagingKey);
  assert.notEqual(
    buildScenarioPackageGenerationFlightIdentity(current).flightKey,
    buildScenarioPackageGenerationFlightIdentity(legacyV8V4).flightKey
  );
}

main();
