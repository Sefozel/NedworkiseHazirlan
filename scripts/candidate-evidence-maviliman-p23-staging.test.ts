import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
} from "../lib/candidate-evidence-budget";
import { CANDIDATE_EVIDENCE_REDUNDANCY_VERSION } from "../lib/candidate-evidence-plan";
import { LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION } from "../lib/logical-evidence-identifier-contract";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "../lib/work-pack-repair-patch";
import {
  buildScenarioPackageGenerationFlightIdentity,
  buildScenarioPackagePreparedOutput,
  buildScenarioPackageStagingIdentity,
  buildSelectedScenarioInputHash,
  parseScenarioPackagePreparedOutput,
  type ScenarioPackagePreparedFields,
  type ScenarioPackagePreparedOutput,
  type ScenarioPackageStagingIdentity,
  type ScenarioPackageStagingRowSnapshot,
} from "../lib/scenario-package-staging";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import {
  generateScenarioDataPack,
  resolveCandidateEvidenceBudgetForWorkPack,
  resolveScenarioWorkPackContractVersions,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";

const FIXTURE_INPUT_PATH =
  "scripts/fixtures/candidate-evidence-maviliman-p23-input.json";
const FIXTURE_OUTPUT_PATH =
  "scripts/fixtures/candidate-evidence-maviliman-p23-initial.json";
const FIXTURE_PATCH_PATH =
  "scripts/fixtures/candidate-evidence-maviliman-p23-repair-patch.json";
const LEGACY_IDENTIFIER_VERSION = "logical-evidence-identifier-contract-v0";
const LEGACY_PATCH_VERSION = "work-pack-repair-patch-v0";
const EXPECTED_ARTIFACT_IDS_BY_SECTION = {
  q_1: ["art_1", "art_2", "art_3", "art_4"],
  q_2: ["art_1", "art_2", "art_4", "art_5"],
  q_3: ["art_1", "art_2", "art_3", "art_4"],
  q_4: ["art_1", "art_2", "art_3", "art_4", "art_5"],
} as const;

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildIdentity(
  input: ScenarioDataPackBuildInput,
  overrides: {
    logicalEvidenceIdentifierContractVersion?: string;
    workPackRepairPatchVersion?: string;
  } = {}
) {
  const budget = resolveCandidateEvidenceBudgetForWorkPack(input);
  return buildScenarioPackageStagingIdentity({
    jobAnalysisId: input.jobAnalysisId,
    selectedScenarioId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.generationKey,
    selectedScenarioInputHash: buildSelectedScenarioInputHash(input),
    approvedJobContextHash: input.approvedJobContextHash ?? null,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash ?? null,
    evaluationApproachId: input.evaluationApproach?.id ?? null,
    materialContractVersion: input.materialContract?.version ?? null,
    evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: budget.profileId,
    ...resolveScenarioWorkPackContractVersions(),
    ...overrides,
  });
}

function preparedFields(
  input: ScenarioDataPackBuildInput,
  identity: ScenarioPackageStagingIdentity,
  durationMinutes: number
): ScenarioPackagePreparedFields {
  return {
    jobAnalysisId: input.jobAnalysisId,
    sourceScenarioSuggestionId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.generationKey,
    selectedScenarioInputHash: identity.selectedScenarioInputHash,
    title: input.selectedScenarioTitle ?? "MaviLiman P2.3 fixture",
    variant: "DIFFERENTIATING",
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: input.scenarioType,
    difficulty: input.scenarioDifficulty ?? "discriminating",
    estimatedDurationMinutes: durationMinutes,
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
    rubricProfile: "maviliman-question-evidence-closure-v1",
    companyExplanation: "Exact disposable P2.3 staging fixture",
    seniorReviewCaseJson: null,
    candidatePreview: {},
    companyEvidence: {},
  };
}

function rowSnapshot(
  prepared: ScenarioPackagePreparedOutput
): ScenarioPackageStagingRowSnapshot {
  return {
    id: "p23-question-evidence-closure-staging",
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

function parsePrepared(
  prepared: ScenarioPackagePreparedOutput,
  expectedIdentity: ScenarioPackageStagingIdentity
) {
  return parseScenarioPackagePreparedOutput({
    row: rowSnapshot(prepared),
    expectedIdentity,
  });
}

function assertPreparedRejected(
  prepared: ScenarioPackagePreparedOutput,
  expectedIdentity: ScenarioPackageStagingIdentity,
  reason: RegExp
) {
  const parsed = parsePrepared(prepared, expectedIdentity);
  assert.equal(parsed.ok, false, "tampered prepared output was accepted");
  if (!parsed.ok) assert.match(parsed.reasons.join("; "), reason);
}

async function buildCanonicalFixture() {
  const input = readJson<ScenarioDataPackBuildInput>(FIXTURE_INPUT_PATH);
  const initial = readJson<AiWorkPackOutput>(FIXTURE_OUTPUT_PATH);
  const repairPatch = readJson<unknown>(FIXTURE_PATCH_PATH);
  let generationCalls = 0;
  let repairCalls = 0;
  const generated = await generateScenarioDataPack({
    input,
    env: {
      NODE_ENV: "test",
      AI_SCENARIO_PROVIDER: "openai",
      AI_SCENARIO_API_KEY: "p23-staging-fixture-key",
      AI_SCENARIO_MODEL: "p23-staging-fixture-model",
    },
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      if (options.repairPatchContract) {
        repairCalls += 1;
        assert.equal(options.repairInstructions, undefined);
        assert.ok(options.repairSourceOutput);
        return { ok: true, output: repairPatch, rawOutput: repairPatch };
      }
      assert.equal(options.repairInstructions, undefined);
      generationCalls += 1;
      return { ok: true, output: initial, rawOutput: initial };
    },
  });
  assert.equal(generated.validation.ok, true, generated.validation.errors.join("; "));
  assert.equal(generationCalls, 1);
  assert.equal(repairCalls, 1);
  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(generated.generationMetadata.repairPatchApplied, true);
  assert.equal(
    generated.generationMetadata.logicalEvidenceIdentifierContractVersion,
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
  );
  assert.equal(
    generated.generationMetadata.workPackRepairPatchVersion,
    WORK_PACK_REPAIR_PATCH_VERSION
  );
  for (const section of generated.publicPack.answerSections) {
    const expected = EXPECTED_ARTIFACT_IDS_BY_SECTION[
      section.id as keyof typeof EXPECTED_ARTIFACT_IDS_BY_SECTION
    ];
    assert.ok(expected, `unexpected answer section ${section.id}`);
    assert.deepEqual(section.relevantArtifactIds, expected);
  }

  const identity = buildIdentity(input);
  const prepared = buildScenarioPackagePreparedOutput({
    identity,
    packageFields: preparedFields(
      input,
      identity,
      generated.publicPack.durationMinutes
    ),
    dataPackBuild: generated,
  });
  return { input, identity, prepared };
}

async function main() {
  const { input, identity, prepared } = await buildCanonicalFixture();

  assert.equal(
    identity.logicalEvidenceIdentifierContractVersion,
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
  );
  assert.equal(
    identity.workPackRepairPatchVersion,
    WORK_PACK_REPAIR_PATCH_VERSION
  );
  assert.equal(
    prepared.generationMetadata.logicalEvidenceIdentifierContractVersion,
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
  );
  assert.equal(
    prepared.generationMetadata.workPackRepairPatchVersion,
    WORK_PACK_REPAIR_PATCH_VERSION
  );
  const canonical = parsePrepared(prepared, identity);
  assert.equal(
    canonical.ok,
    true,
    canonical.ok ? "" : canonical.reasons.join("; ")
  );

  const explicitCurrentIdentity = buildIdentity(input, {
    logicalEvidenceIdentifierContractVersion:
      LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
    workPackRepairPatchVersion: WORK_PACK_REPAIR_PATCH_VERSION,
  });
  assert.equal(explicitCurrentIdentity.stagingKey, identity.stagingKey);
  const legacyIdentity = buildIdentity(input, {
    logicalEvidenceIdentifierContractVersion: LEGACY_IDENTIFIER_VERSION,
    workPackRepairPatchVersion: LEGACY_PATCH_VERSION,
  });
  assert.notEqual(legacyIdentity.stagingKey, identity.stagingKey);
  assert.notEqual(
    buildScenarioPackageGenerationFlightIdentity(legacyIdentity).flightKey,
    buildScenarioPackageGenerationFlightIdentity(identity).flightKey
  );

  const missingIdentityVersion = clone(prepared);
  delete (
    missingIdentityVersion.identity as unknown as Record<string, unknown>
  ).logicalEvidenceIdentifierContractVersion;
  assertPreparedRejected(
    missingIdentityVersion,
    identity,
    /identity\.logicalEvidenceIdentifierContractVersion/
  );

  const missingMetadataVersion = clone(prepared);
  delete (
    missingMetadataVersion.generationMetadata as unknown as Record<
      string,
      unknown
    >
  ).logicalEvidenceIdentifierContractVersion;
  assertPreparedRejected(
    missingMetadataVersion,
    identity,
    /generationMetadata\.logicalEvidenceIdentifierContractVersion/
  );

  const oldVersions = clone(prepared);
  oldVersions.identity.logicalEvidenceIdentifierContractVersion =
    LEGACY_IDENTIFIER_VERSION;
  oldVersions.identity.workPackRepairPatchVersion = LEGACY_PATCH_VERSION;
  oldVersions.generationMetadata.logicalEvidenceIdentifierContractVersion =
    LEGACY_IDENTIFIER_VERSION;
  oldVersions.generationMetadata.workPackRepairPatchVersion =
    LEGACY_PATCH_VERSION;
  assertPreparedRejected(
    oldVersions,
    identity,
    /logical evidence identifier contract version is missing or invalid/i
  );

  const oldIdentityOnly = clone(prepared);
  oldIdentityOnly.identity.logicalEvidenceIdentifierContractVersion =
    LEGACY_IDENTIFIER_VERSION;
  assertPreparedRejected(
    oldIdentityOnly,
    identity,
    /logical-evidence contract versions do not match staging identity/i
  );

  const oldMetadataOnly = clone(prepared);
  oldMetadataOnly.generationMetadata.logicalEvidenceIdentifierContractVersion =
    LEGACY_IDENTIFIER_VERSION;
  assertPreparedRejected(
    oldMetadataOnly,
    identity,
    /logical-evidence contract versions do not match staging identity/i
  );

  const placeholderTamper = clone(prepared);
  const q1Rubric = placeholderTamper.evaluatorPack.answerSectionRubric.find(
    (section) => section.answerSectionId === "q_1"
  );
  assert.ok(q1Rubric);
  const concreteCriterion = q1Rubric.criteria.find((criterion) =>
    criterion.evidenceRefs.some(
      (reference) =>
        reference.artifactId === "art_4" && reference.fieldId === "ui_dock"
    )
  );
  assert.ok(concreteCriterion);
  const concreteReference = concreteCriterion.evidenceRefs.find(
    (reference) =>
      reference.artifactId === "art_4" && reference.fieldId === "ui_dock"
  );
  assert.ok(concreteReference);
  concreteReference.fieldId = "$visibleColumnId";
  assertPreparedRejected(
    placeholderTamper,
    identity,
    /Prepared evaluator logical evidence is invalid: EVALUATOR_EVIDENCE_PLACEHOLDER_ID/i
  );

  const unavailableFieldTamper = clone(prepared);
  const art4Inventory = unavailableFieldTamper.evaluatorPack.artifactEvidenceMap.find(
    (entry) => entry.artifactId === "art_4"
  );
  assert.ok(art4Inventory);
  art4Inventory.visibleFieldIds.push("not_a_real_projected_field");
  assertPreparedRejected(
    unavailableFieldTamper,
    identity,
    /artifact field inventory (?:does not match|contains a non-concrete or unavailable identifier)/i
  );

  const candidateColumnPlaceholderTamper = clone(prepared);
  const art4 = candidateColumnPlaceholderTamper.publicPack.artifacts.find(
    (artifact) => artifact.id === "art_4"
  );
  assert.ok(art4);
  const art4Content = art4.content as unknown as {
    columns: Array<Record<string, unknown>>;
    rows: Array<Record<string, unknown>>;
  };
  assert.ok(art4Content.columns.length > 0);
  art4Content.columns.push({
    ...art4Content.columns[0],
    name: "$visibleColumnId",
  });
  for (const row of art4Content.rows) row.$visibleColumnId = "tampered";
  assertPreparedRejected(
    candidateColumnPlaceholderTamper,
    identity,
    /candidate artifact contains a non-concrete logical identifier/i
  );

  console.log("logical evidence identifier staging tests passed", {
    stagingKeyInvalidatedByVersion: true,
    flightKeyInvalidatedByVersion: true,
    canonicalPreparedOutputAccepted: true,
    placeholderTamperRejected: true,
    unavailableFieldTamperRejected: true,
    candidateColumnPlaceholderTamperRejected: true,
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
