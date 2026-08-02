import assert from "node:assert/strict";
import { sha256Json } from "../lib/ai-call-cache";
import {
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  type CandidateEvidenceBudgetProfile,
} from "../lib/candidate-evidence-budget";
import { CANDIDATE_EVIDENCE_REDUNDANCY_VERSION } from "../lib/candidate-evidence-plan";
import { CANDIDATE_ARTIFACT_POLICY_VERSION } from "../lib/candidate-artifact-policy";
import { CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION } from "../lib/candidate-artifact-content-contract";
import { LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION } from "../lib/logical-evidence-identifier-contract";
import { QUESTION_EVIDENCE_CLOSURE_VERSION } from "../lib/question-evidence-closure";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "../lib/work-pack-repair-patch";
import {
  buildScenarioPackagePreparedOutput,
  buildScenarioPackageStagingIdentity,
  buildSelectedScenarioInputHash,
  isScenarioPackageStagingError,
  parseScenarioPackagePreparedOutput,
  toGeneratedScenarioDataPackResult,
  validatePreparedCandidateArtifactContractIntegrity,
  validatePreparedCandidateEvidenceIntegrity,
  validatePreparedLogicalEvidenceIdentifierIntegrity,
  validatePreparedQuestionEvidenceClosureIntegrity,
  type ScenarioPackagePreparedFields,
  type ScenarioPackagePreparedOutput,
  type ScenarioPackageStagingRowSnapshot,
} from "../lib/scenario-package-staging";
import { ARTIFACT_PLANNER_VERSION } from "../lib/scenario-work-pack";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  AI_WORK_PACK_VALIDATOR_VERSION,
  compileAiWorkPackOutput,
  type GeneratedScenarioDataPackResult,
} from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function hashWithout(value: object, key: string) {
  const copy = { ...(value as Record<string, unknown>) };
  delete copy[key];
  return sha256Json(copy);
}

function candidateBudgetProfile(
  built: ReturnType<typeof compileAiWorkPackOutput>
) {
  const profile = built.caseSpec.selectedScenarioSnapshot[
    "candidateEvidenceBudgetProfile"
  ] as CandidateEvidenceBudgetProfile | undefined;
  assert.ok(profile, "compiled P2 caseSpec must carry the typed budget profile");
  return profile;
}

function generationMetadata(
  built: ReturnType<typeof compileAiWorkPackOutput>
): GeneratedScenarioDataPackResult["generationMetadata"] {
  const profile = candidateBudgetProfile(built);
  const coreCount = built.publicPack.artifacts.filter(
    (artifact) => artifact.evidenceTier === "core"
  ).length;
  const supportingCount = built.publicPack.artifacts.filter(
    (artifact) => artifact.evidenceTier === "supporting"
  ).length;
  return {
    source: "AI_GENERATED",
    model: "candidate-evidence-staging-fixture",
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    artifactGeneratorVersion: AI_ARTIFACT_GENERATOR_VERSION,
    validatorVersion: AI_WORK_PACK_VALIDATOR_VERSION,
    cacheStatus: "not_used",
    repairCount: 0,
    candidateArtifactPolicyVersion: CANDIDATE_ARTIFACT_POLICY_VERSION,
    candidateArtifactEvidenceContractVersion:
      CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    logicalEvidenceIdentifierContractVersion:
      LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
    workPackRepairPatchVersion: WORK_PACK_REPAIR_PATCH_VERSION,
    questionEvidenceClosureVersion: QUESTION_EVIDENCE_CLOSURE_VERSION,
    validationReport: built.validation,
    evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfile: profile.profileId,
    targetCoreArtifactCount: profile.targetCoreArtifacts,
    maximumCandidateArtifactCount: profile.maximumCandidateVisibleArtifacts,
    actualCoreArtifactCount: coreCount,
    actualSupportingArtifactCount: supportingCount,
    initialCandidateArtifactCount: built.publicPack.artifacts.length,
    finalCandidateArtifactCount: built.publicPack.artifacts.length,
    exactDuplicateCount: 0,
    semanticRedundancyCount: 0,
    redundantArtifactCount: 0,
    simplificationRepairApplied: false,
    requiredEvidenceModalities: [...profile.requiredEvidenceModalities],
    legacyEvidenceBudgetMode: false,
  } as GeneratedScenarioDataPackResult["generationMetadata"];
}

function fixture() {
  const input = buildAiWorkPackTestInput();
  const built = compileAiWorkPackOutput(input, buildValidAiWorkPackOutput());
  assert.equal(built.validation.ok, true, built.validation.errors.join("; "));
  const profile = candidateBudgetProfile(built);
  const identity = buildScenarioPackageStagingIdentity({
    jobAnalysisId: input.jobAnalysisId,
    selectedScenarioId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.generationKey,
    selectedScenarioInputHash: buildSelectedScenarioInputHash(input),
    approvedJobContextHash: input.approvedJobContextHash ?? null,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash ?? null,
    evaluationApproachId: input.evaluationApproach?.id ?? null,
    materialContractVersion: input.materialContract?.version ?? null,
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    compilerVersion: AI_ARTIFACT_GENERATOR_VERSION,
    plannerVersion: ARTIFACT_PLANNER_VERSION,
    evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: profile.profileId,
    candidateArtifactPolicyVersion: CANDIDATE_ARTIFACT_POLICY_VERSION,
    candidateArtifactEvidenceContractVersion:
      CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    logicalEvidenceIdentifierContractVersion:
      LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
    workPackRepairPatchVersion: WORK_PACK_REPAIR_PATCH_VERSION,
    questionEvidenceClosureVersion: QUESTION_EVIDENCE_CLOSURE_VERSION,
  });
  const packageFields: ScenarioPackagePreparedFields = {
    jobAnalysisId: input.jobAnalysisId,
    sourceScenarioSuggestionId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.generationKey,
    selectedScenarioInputHash: identity.selectedScenarioInputHash,
    title: "Candidate evidence staging integrity",
    variant: "DISCRIMINATING",
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: input.scenarioType,
    difficulty: input.scenarioDifficulty ?? "deep",
    estimatedDurationMinutes: built.publicPack.durationMinutes,
    companyContext: input.companyContext ?? "",
    problemContext: input.problemContext,
    reportedProblemJson: JSON.stringify(input.reportedProblems ?? []),
    candidateTask: input.candidateTask,
    answerFieldsJson: "[]",
    measuredSkillAreasJson: JSON.stringify(input.measuredSkillAreas),
    testedSkillsJson: JSON.stringify(input.testedSkills),
    supportingSkillsJson: JSON.stringify(input.supportingSkills),
    expectedStrongSignalsJson: "[]",
    weakSignalsJson: "[]",
    followUpQuestionsJson: "[]",
    rubricProfile: "candidate-evidence-staging-v1",
    companyExplanation: "Disposable staging integrity fixture",
    seniorReviewCaseJson: null,
    candidatePreview: {},
    companyEvidence: {},
  };
  const dataPackBuild: GeneratedScenarioDataPackResult = {
    ...built,
    generationMetadata: generationMetadata(built),
  };
  const prepared = buildScenarioPackagePreparedOutput({
    identity,
    packageFields,
    dataPackBuild,
  });
  return { identity, packageFields, dataPackBuild, prepared };
}

function rowSnapshot(
  prepared: ScenarioPackagePreparedOutput
): ScenarioPackageStagingRowSnapshot {
  return {
    id: "candidate-evidence-staging-row",
    stagingKey: prepared.identity.stagingKey,
    stagingPayloadVersion: prepared.version,
    jobAnalysisId: prepared.identity.jobAnalysisId,
    scenarioSuggestionId: prepared.identity.selectedScenarioId,
    selectedScenarioGenerationKey:
      prepared.identity.selectedScenarioGenerationKey,
    selectedScenarioInputHash: prepared.identity.selectedScenarioInputHash,
    approvedJobContextHash: prepared.identity.approvedJobContextHash,
    approvedEvaluationPlanHash:
      prepared.identity.approvedEvaluationPlanHash,
    promptVersion: prepared.identity.promptVersion,
    schemaVersion: prepared.identity.schemaVersion,
    compilerVersion: prepared.identity.compilerVersion,
    status: "VALIDATED",
    caseId: prepared.publicPack.caseId,
    caseHash: prepared.publicPack.caseHash,
    packHash: prepared.publicPack.packHash,
    source: prepared.generationMetadata.source,
    cacheStatus: prepared.generationMetadata.cacheStatus,
    preparedPackageJson: JSON.stringify(prepared),
    originGenerationEventId: prepared.originGenerationEventId,
    originDebugEventIdsJson: JSON.stringify(prepared.originDebugEventIds),
    committedScenarioPackageId: null,
  };
}

function rehashCandidatePack(prepared: ScenarioPackagePreparedOutput) {
  prepared.publicPack.packHash = hashWithout(prepared.publicPack, "packHash");
  prepared.evaluatorPack.candidatePackHash = prepared.publicPack.packHash;
}

function rehashCaseAndCandidatePack(prepared: ScenarioPackagePreparedOutput) {
  prepared.caseSpec.caseHash = hashWithout(prepared.caseSpec, "caseHash");
  prepared.publicPack.caseHash = prepared.caseSpec.caseHash;
  for (const artifact of prepared.publicPack.artifacts) {
    artifact.sourceCaseHash = prepared.caseSpec.caseHash;
  }
  prepared.evaluatorPack.caseHash = prepared.caseSpec.caseHash;
  rehashCandidatePack(prepared);
}

function parsePrepared(prepared: ScenarioPackagePreparedOutput) {
  return parseScenarioPackagePreparedOutput({
    row: rowSnapshot(prepared),
    expectedIdentity: prepared.identity,
  });
}

function assertRejected(
  prepared: ScenarioPackagePreparedOutput,
  expectedReason: RegExp
) {
  const direct = validatePreparedCandidateEvidenceIntegrity(prepared);
  assert.equal(direct.ok, false);
  assert.match(direct.reasons.join("; "), expectedReason);
  const parsed = parsePrepared(prepared);
  assert.equal(parsed.ok, false);
  if (!parsed.ok) assert.match(parsed.reasons.join("; "), expectedReason);
}

function testValidStagingAndPersistenceOnlyRetry() {
  const { prepared } = fixture();
  const evidenceIntegrity =
    validatePreparedCandidateEvidenceIntegrity(prepared);
  assert.equal(
    evidenceIntegrity.ok,
    true,
    evidenceIntegrity.reasons.join("; ")
  );
  const firstRead = parsePrepared(prepared);
  assert.equal(
    firstRead.ok,
    true,
    firstRead.ok ? "" : firstRead.reasons.join("; ")
  );
  if (!firstRead.ok) return;
  const restored = toGeneratedScenarioDataPackResult(firstRead.prepared);
  assert.equal(restored.validation.ok, true, restored.validation.errors.join("; "));
  assert.equal(restored.caseSpec.caseHash, prepared.caseSpec.caseHash);
  assert.equal(restored.publicPack.packHash, prepared.publicPack.packHash);
  assert.deepEqual(restored.caseSpec.artifactPlan, prepared.caseSpec.artifactPlan);

  const retryRead = parsePrepared(firstRead.prepared);
  assert.equal(
    retryRead.ok,
    true,
    retryRead.ok ? "" : retryRead.reasons.join("; ")
  );
  if (retryRead.ok) {
    assert.equal(retryRead.prepared.publicPack.packHash, prepared.publicPack.packHash);
    assert.deepEqual(
      retryRead.prepared.publicPack.artifacts.map((artifact) => artifact.evidenceTier),
      prepared.publicPack.artifacts.map((artifact) => artifact.evidenceTier)
    );
  }
}

function testStagingIdentityEvidenceContractMismatchIsRejected() {
  const base = fixture();
  const {
    stagingKey: _stagingKey,
    stagingPayloadVersion,
    ...identityInput
  } = base.identity;
  const mismatchedIdentity = buildScenarioPackageStagingIdentity({
    ...identityInput,
    stagingPayloadVersion,
    evidenceBudgetProfileId:
      base.identity.evidenceBudgetProfileId === "balanced"
        ? "discriminating"
        : "balanced",
  });
  assert.throws(
    () =>
      buildScenarioPackagePreparedOutput({
        identity: mismatchedIdentity,
        packageFields: base.packageFields,
        dataPackBuild: base.dataPackBuild,
      }),
    (error: unknown) =>
      isScenarioPackageStagingError(error) &&
      /Staging identity candidate evidence budget profile/.test(
        error.reasons.join("; ")
      )
  );

  const budgetVersionMismatch = clone(base.prepared);
  budgetVersionMismatch.identity.evidenceBudgetVersion =
    "candidate-evidence-budget-v2";
  assertRejected(
    budgetVersionMismatch,
    /Staging identity candidate evidence budget version/
  );

  const redundancyVersionMismatch = clone(base.prepared);
  redundancyVersionMismatch.identity.evidenceRedundancyVersion =
    "candidate-evidence-redundancy-v2";
  assertRejected(
    redundancyVersionMismatch,
    /Staging identity candidate evidence redundancy version/
  );
}

function testCandidateArtifactContractVersionMismatchIsRejected() {
  const base = fixture();
  const valid = validatePreparedCandidateArtifactContractIntegrity(
    base.prepared
  );
  assert.equal(valid.ok, true, valid.reasons.join("; "));

  const identityPolicyMismatch = clone(base.prepared);
  identityPolicyMismatch.identity.candidateArtifactPolicyVersion =
    `${CANDIDATE_ARTIFACT_POLICY_VERSION}-old`;
  const identityPolicyResult =
    validatePreparedCandidateArtifactContractIntegrity(identityPolicyMismatch);
  assert.equal(identityPolicyResult.ok, false);
  assert.match(
    identityPolicyResult.reasons.join("; "),
    /Staging identity candidate artifact policy version/
  );
  const parsedIdentityPolicyMismatch = parsePrepared(identityPolicyMismatch);
  assert.equal(parsedIdentityPolicyMismatch.ok, false);
  if (!parsedIdentityPolicyMismatch.ok) {
    assert.match(
      parsedIdentityPolicyMismatch.reasons.join("; "),
      /Staging identity candidate artifact policy version/
    );
  }

  const identityEvidenceMismatch = clone(base.prepared);
  identityEvidenceMismatch.identity.candidateArtifactEvidenceContractVersion =
    `${CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION}-old`;
  const identityEvidenceResult =
    validatePreparedCandidateArtifactContractIntegrity(
      identityEvidenceMismatch
    );
  assert.equal(identityEvidenceResult.ok, false);
  assert.match(
    identityEvidenceResult.reasons.join("; "),
    /Staging identity candidate artifact evidence contract version/
  );

  const metadataPolicyMismatch = clone(base.prepared);
  metadataPolicyMismatch.generationMetadata.candidateArtifactPolicyVersion =
    `${CANDIDATE_ARTIFACT_POLICY_VERSION}-old`;
  const metadataPolicyResult =
    validatePreparedCandidateArtifactContractIntegrity(metadataPolicyMismatch);
  assert.equal(metadataPolicyResult.ok, false);
  assert.match(
    metadataPolicyResult.reasons.join("; "),
    /Generation metadata candidate artifact policy version/
  );
  const parsedMetadataPolicyMismatch = parsePrepared(metadataPolicyMismatch);
  assert.equal(parsedMetadataPolicyMismatch.ok, false);
  if (!parsedMetadataPolicyMismatch.ok) {
    assert.match(
      parsedMetadataPolicyMismatch.reasons.join("; "),
      /Generation metadata candidate artifact policy version/
    );
  }

  const metadataEvidenceMismatch = clone(base.prepared);
  metadataEvidenceMismatch.generationMetadata
    .candidateArtifactEvidenceContractVersion =
    `${CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION}-old`;
  const metadataEvidenceResult =
    validatePreparedCandidateArtifactContractIntegrity(
      metadataEvidenceMismatch
    );
  assert.equal(metadataEvidenceResult.ok, false);
  assert.match(
    metadataEvidenceResult.reasons.join("; "),
    /Generation metadata candidate artifact evidence contract version/
  );

  const oldPayloadMissingIdentityVersion = clone(base.prepared);
  delete (
    oldPayloadMissingIdentityVersion.identity as unknown as Record<
      string,
      unknown
    >
  ).candidateArtifactPolicyVersion;
  const parsedOldIdentity = parsePrepared(oldPayloadMissingIdentityVersion);
  assert.equal(parsedOldIdentity.ok, false);
  if (!parsedOldIdentity.ok) {
    assert.match(
      parsedOldIdentity.reasons.join("; "),
      /identity\.candidateArtifactPolicyVersion/
    );
  }

  const oldPayloadMissingMetadataVersion = clone(base.prepared);
  delete (
    oldPayloadMissingMetadataVersion.generationMetadata as unknown as Record<
      string,
      unknown
    >
  ).candidateArtifactEvidenceContractVersion;
  const parsedOldMetadata = parsePrepared(oldPayloadMissingMetadataVersion);
  assert.equal(parsedOldMetadata.ok, false);
  if (!parsedOldMetadata.ok) {
    assert.match(
      parsedOldMetadata.reasons.join("; "),
      /generationMetadata\.candidateArtifactEvidenceContractVersion/
    );
  }

  const mismatchedBuild = clone(base.dataPackBuild);
  (
    mismatchedBuild.generationMetadata as unknown as Record<string, unknown>
  ).candidateArtifactEvidenceContractVersion =
    `${CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION}-old`;
  assert.throws(
    () =>
      buildScenarioPackagePreparedOutput({
        identity: base.identity,
        packageFields: base.packageFields,
        dataPackBuild: mismatchedBuild,
      }),
    (error: unknown) =>
      isScenarioPackageStagingError(error) &&
      /Generation metadata candidate artifact evidence contract version/.test(
        error.reasons.join("; ")
      )
  );
}

function testQuestionEvidenceClosureVersionMismatchIsRejected() {
  const base = fixture();
  const valid = validatePreparedQuestionEvidenceClosureIntegrity(
    base.prepared
  );
  assert.equal(valid.ok, true, valid.reasons.join("; "));

  const oldIdentityVersion = clone(base.prepared);
  oldIdentityVersion.identity.questionEvidenceClosureVersion =
    `${QUESTION_EVIDENCE_CLOSURE_VERSION}-old`;
  const oldIdentityResult =
    validatePreparedQuestionEvidenceClosureIntegrity(oldIdentityVersion);
  assert.equal(oldIdentityResult.ok, false);
  assert.match(
    oldIdentityResult.reasons.join("; "),
    /Staging identity question evidence closure version/
  );
  const parsedOldIdentityVersion = parsePrepared(oldIdentityVersion);
  assert.equal(parsedOldIdentityVersion.ok, false);
  if (!parsedOldIdentityVersion.ok) {
    assert.match(
      parsedOldIdentityVersion.reasons.join("; "),
      /Staging identity question evidence closure version/
    );
  }

  const oldMetadataVersion = clone(base.prepared);
  oldMetadataVersion.generationMetadata.questionEvidenceClosureVersion =
    `${QUESTION_EVIDENCE_CLOSURE_VERSION}-old`;
  const oldMetadataResult =
    validatePreparedQuestionEvidenceClosureIntegrity(oldMetadataVersion);
  assert.equal(oldMetadataResult.ok, false);
  assert.match(
    oldMetadataResult.reasons.join("; "),
    /Generation metadata question evidence closure version/
  );
  const parsedOldMetadataVersion = parsePrepared(oldMetadataVersion);
  assert.equal(parsedOldMetadataVersion.ok, false);
  if (!parsedOldMetadataVersion.ok) {
    assert.match(
      parsedOldMetadataVersion.reasons.join("; "),
      /Generation metadata question evidence closure version/
    );
  }

  const oldPayload = clone(base.prepared);
  oldPayload.identity.questionEvidenceClosureVersion =
    `${QUESTION_EVIDENCE_CLOSURE_VERSION}-old`;
  oldPayload.generationMetadata.questionEvidenceClosureVersion =
    `${QUESTION_EVIDENCE_CLOSURE_VERSION}-old`;
  const oldPayloadResult =
    validatePreparedQuestionEvidenceClosureIntegrity(oldPayload);
  assert.equal(oldPayloadResult.ok, false);
  assert.match(
    oldPayloadResult.reasons.join("; "),
    /Staging identity question evidence closure version/
  );
  assert.match(
    oldPayloadResult.reasons.join("; "),
    /Generation metadata question evidence closure version/
  );

  const mismatchedVersions = clone(base.prepared);
  mismatchedVersions.identity.questionEvidenceClosureVersion =
    `${QUESTION_EVIDENCE_CLOSURE_VERSION}-identity`;
  mismatchedVersions.generationMetadata.questionEvidenceClosureVersion =
    `${QUESTION_EVIDENCE_CLOSURE_VERSION}-metadata`;
  const mismatchedResult =
    validatePreparedQuestionEvidenceClosureIntegrity(mismatchedVersions);
  assert.equal(mismatchedResult.ok, false);
  assert.match(
    mismatchedResult.reasons.join("; "),
    /does not match staging identity/
  );

  const missingIdentityVersion = clone(base.prepared);
  delete (
    missingIdentityVersion.identity as unknown as Record<string, unknown>
  ).questionEvidenceClosureVersion;
  const parsedMissingIdentityVersion = parsePrepared(missingIdentityVersion);
  assert.equal(parsedMissingIdentityVersion.ok, false);
  if (!parsedMissingIdentityVersion.ok) {
    assert.match(
      parsedMissingIdentityVersion.reasons.join("; "),
      /identity\.questionEvidenceClosureVersion/
    );
  }

  const missingMetadataVersion = clone(base.prepared);
  delete (
    missingMetadataVersion.generationMetadata as unknown as Record<
      string,
      unknown
    >
  ).questionEvidenceClosureVersion;
  const parsedMissingMetadataVersion = parsePrepared(missingMetadataVersion);
  assert.equal(parsedMissingMetadataVersion.ok, false);
  if (!parsedMissingMetadataVersion.ok) {
    assert.match(
      parsedMissingMetadataVersion.reasons.join("; "),
      /generationMetadata\.questionEvidenceClosureVersion/
    );
  }

  const mismatchedBuild = clone(base.dataPackBuild);
  (
    mismatchedBuild.generationMetadata as unknown as Record<string, unknown>
  ).questionEvidenceClosureVersion =
    `${QUESTION_EVIDENCE_CLOSURE_VERSION}-old`;
  assert.throws(
    () =>
      buildScenarioPackagePreparedOutput({
        identity: base.identity,
        packageFields: base.packageFields,
        dataPackBuild: mismatchedBuild,
      }),
    (error: unknown) =>
      isScenarioPackageStagingError(error) &&
      /Generation metadata question evidence closure version/.test(
        error.reasons.join("; ")
      )
  );
}

function testLogicalEvidenceIdentifierVersionsAreRequired() {
  const base = fixture();
  const valid = validatePreparedLogicalEvidenceIdentifierIntegrity(
    base.prepared
  );
  assert.equal(valid.ok, true, valid.reasons.join("; "));

  const oldIdentifierIdentity = clone(base.prepared);
  oldIdentifierIdentity.identity.logicalEvidenceIdentifierContractVersion =
    `${LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION}-old`;
  const oldIdentifierIdentityResult =
    validatePreparedLogicalEvidenceIdentifierIntegrity(oldIdentifierIdentity);
  assert.equal(oldIdentifierIdentityResult.ok, false);
  assert.match(
    oldIdentifierIdentityResult.reasons.join("; "),
    /Staging identity logical evidence identifier contract version/
  );

  const oldPatchMetadata = clone(base.prepared);
  oldPatchMetadata.generationMetadata.workPackRepairPatchVersion =
    `${WORK_PACK_REPAIR_PATCH_VERSION}-old`;
  const oldPatchMetadataResult =
    validatePreparedLogicalEvidenceIdentifierIntegrity(oldPatchMetadata);
  assert.equal(oldPatchMetadataResult.ok, false);
  assert.match(
    oldPatchMetadataResult.reasons.join("; "),
    /Generation metadata Work-pack repair patch version/
  );

  const missingIdentityVersion = clone(base.prepared);
  delete (
    missingIdentityVersion.identity as unknown as Record<string, unknown>
  ).logicalEvidenceIdentifierContractVersion;
  const parsedMissingIdentity = parsePrepared(missingIdentityVersion);
  assert.equal(parsedMissingIdentity.ok, false);
  if (!parsedMissingIdentity.ok) {
    assert.match(
      parsedMissingIdentity.reasons.join("; "),
      /identity\.logicalEvidenceIdentifierContractVersion/
    );
  }

  const missingMetadataVersion = clone(base.prepared);
  delete (
    missingMetadataVersion.generationMetadata as unknown as Record<
      string,
      unknown
    >
  ).workPackRepairPatchVersion;
  const parsedMissingMetadata = parsePrepared(missingMetadataVersion);
  assert.equal(parsedMissingMetadata.ok, false);
  if (!parsedMissingMetadata.ok) {
    assert.match(
      parsedMissingMetadata.reasons.join("; "),
      /generationMetadata\.workPackRepairPatchVersion/
    );
  }

  const mismatchedBuild = clone(base.dataPackBuild);
  (
    mismatchedBuild.generationMetadata as unknown as Record<string, unknown>
  ).logicalEvidenceIdentifierContractVersion =
    `${LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION}-old`;
  assert.throws(
    () =>
      buildScenarioPackagePreparedOutput({
        identity: base.identity,
        packageFields: base.packageFields,
        dataPackBuild: mismatchedBuild,
      }),
    (error: unknown) =>
      isScenarioPackageStagingError(error) &&
      /Generation metadata logical evidence identifier contract version/.test(
        error.reasons.join("; ")
      )
  );
}

function testTamperedBudgetLimitsAreRejected() {
  const { prepared: source } = fixture();
  const prepared = clone(source);
  const profile = prepared.caseSpec.selectedScenarioSnapshot[
    "candidateEvidenceBudgetProfile"
  ] as CandidateEvidenceBudgetProfile;
  profile.minimumCoreArtifacts = Math.max(
    1,
    profile.minimumCoreArtifacts - 1
  );
  rehashCaseAndCandidatePack(prepared);
  assertRejected(prepared, /canonical server-resolved profile/);
}

function testOverBudgetStagingIsRejected() {
  const base = fixture();
  const prepared = clone(base.prepared);
  const duplicate = clone(prepared.publicPack.artifacts[0]);
  duplicate.id = "art_over_budget_sixth";
  duplicate.title = "Unique sixth candidate artifact";
  duplicate.fileName = "unique-sixth.json";
  duplicate.content = {
    kind: "data_table",
    tableName: "unique_sixth_evidence",
    columns: ["eventId", "rawValue", "timestamp"],
    rows: [
      {
        eventId: "UNIQUE-SIXTH-901",
        rawValue: "RAW-SIXTH-772",
        timestamp: "2026-07-20T16:58:01Z",
      },
    ],
  };
  prepared.publicPack.artifacts.push(duplicate);
  rehashCandidatePack(prepared);
  assertRejected(prepared, /CANDIDATE_EVIDENCE_BUDGET_EXCEEDED/);

  const tamperedBuild: GeneratedScenarioDataPackResult = {
    caseSpec: prepared.caseSpec,
    publicPack: prepared.publicPack,
    evaluatorPack: prepared.evaluatorPack,
    validation: { ok: true, errors: [], warnings: [] },
    generationMetadata:
      prepared.generationMetadata as unknown as GeneratedScenarioDataPackResult["generationMetadata"],
  };
  assert.throws(
    () =>
      buildScenarioPackagePreparedOutput({
        identity: base.identity,
        packageFields: base.packageFields,
        dataPackBuild: tamperedBuild,
      }),
    (error: unknown) =>
      isScenarioPackageStagingError(error) &&
      error.code === "SCENARIO_PACKAGE_STAGING_INVALID" &&
      /CANDIDATE_EVIDENCE_BUDGET_EXCEEDED/.test(error.reasons.join("; "))
  );
}

function testSemanticRedundancyStagingIsRejected() {
  const { prepared: source } = fixture();
  const prepared = clone(source);
  const database = prepared.publicPack.artifacts.find(
    (artifact) => artifact.id === "art_db_schema"
  );
  assert.ok(database);
  database.type = "component_audit";
  database.subtype = "table_summary";
  database.content = {
    kind: "component_audit",
    observations: [
      "asset-alpha",
      "asset-beta",
      "asset-gamma",
      "needs_review",
    ],
  };
  for (const section of prepared.publicPack.answerSections) {
    section.relevantArtifactIds = section.relevantArtifactIds.filter(
      (artifactId) => artifactId !== database.id
    );
    if (
      section.id === "q_data_reasoning" ||
      section.id === "q_ui_flow"
    ) {
      section.relevantArtifactIds.push(database.id);
    }
  }
  const evidenceMapEntry = prepared.evaluatorPack.artifactEvidenceMap.find(
    (entry) => entry.artifactId === database.id
  );
  assert.ok(evidenceMapEntry);
  evidenceMapEntry.answerSectionIds = ["q_data_reasoning", "q_ui_flow"];
  rehashCandidatePack(prepared);
  assertRejected(prepared, /ARTIFACT_SEMANTIC_REDUNDANCY/);
}

function testPlannerTierAndTelemetryCountTamperAreRejected() {
  const { prepared: source } = fixture();
  const tierTamper = clone(source);
  tierTamper.caseSpec.artifactPlan[0].evidenceTier = "supporting";
  rehashCaseAndCandidatePack(tierTamper);
  assertRejected(tierTamper, /Artifact planner evidenceTier/);

  const countTamper = clone(source);
  const metadata = countTamper.generationMetadata as Record<string, unknown>;
  metadata.actualCoreArtifactCount =
    Number(metadata.actualCoreArtifactCount ?? 0) + 1;
  assertRejected(countTamper, /actualCoreArtifactCount/);

  const missingTelemetry = clone(source);
  delete (missingTelemetry.generationMetadata as Record<string, unknown>)
    .finalCandidateArtifactCount;
  assertRejected(
    missingTelemetry,
    /finalCandidateArtifactCount is required/
  );
}

function testLegacyPlannerIdentityUsesReadOnlyCompatibilityPath() {
  const { prepared: source } = fixture();
  const legacy = clone(source);
  legacy.identity.plannerVersion = "artifact-planner-v4";
  legacy.publicPack.artifacts.push(clone(legacy.publicPack.artifacts[0]));
  const result = validatePreparedCandidateEvidenceIntegrity(legacy);
  assert.deepEqual(result, { ok: true, reasons: [] });
}

function main() {
  testValidStagingAndPersistenceOnlyRetry();
  testStagingIdentityEvidenceContractMismatchIsRejected();
  testCandidateArtifactContractVersionMismatchIsRejected();
  testQuestionEvidenceClosureVersionMismatchIsRejected();
  testLogicalEvidenceIdentifierVersionsAreRequired();
  testTamperedBudgetLimitsAreRejected();
  testOverBudgetStagingIsRejected();
  testSemanticRedundancyStagingIsRejected();
  testPlannerTierAndTelemetryCountTamperAreRejected();
  testLegacyPlannerIdentityUsesReadOnlyCompatibilityPath();
  console.log("candidate evidence staging validation tests passed");
}

main();
