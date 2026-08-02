import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sha256Json } from "../lib/ai-call-cache";
import {
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
} from "../lib/candidate-evidence-budget";
import { CANDIDATE_EVIDENCE_REDUNDANCY_VERSION } from "../lib/candidate-evidence-plan";
import { QUESTION_EVIDENCE_CLOSURE_VERSION } from "../lib/question-evidence-closure";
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
  "scripts/fixtures/candidate-evidence-maviliman-p22-input.json";
const FIXTURE_OUTPUT_PATH =
  "scripts/fixtures/candidate-evidence-maviliman-p22-initial.json";
const LEGACY_CLOSURE_VERSION = "question-evidence-closure-v0";

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function hashWithout(value: object, key: string) {
  const copy = { ...(value as Record<string, unknown>) };
  delete copy[key];
  return sha256Json(copy);
}

function buildIdentity(
  input: ScenarioDataPackBuildInput,
  questionEvidenceClosureVersion?: string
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
    ...(questionEvidenceClosureVersion === undefined
      ? {}
      : { questionEvidenceClosureVersion }),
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
    title: input.selectedScenarioTitle ?? "MaviLiman P2.2 fixture",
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
    companyExplanation: "Exact disposable P2.2 staging fixture",
    seniorReviewCaseJson: null,
    candidatePreview: {},
    companyEvidence: {},
  };
}

function rowSnapshot(
  prepared: ScenarioPackagePreparedOutput
): ScenarioPackageStagingRowSnapshot {
  return {
    id: "p22-question-evidence-closure-staging",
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
  let providerCalls = 0;
  const generated = await generateScenarioDataPack({
    input,
    env: {
      NODE_ENV: "test",
      AI_SCENARIO_PROVIDER: "openai",
      AI_SCENARIO_API_KEY: "p22-staging-fixture-key",
      AI_SCENARIO_MODEL: "p22-staging-fixture-model",
    },
    cacheEnabled: false,
    requestWorkPack: async () => {
      providerCalls += 1;
      return { ok: true, output: initial, rawOutput: initial };
    },
  });
  assert.equal(generated.validation.ok, true, generated.validation.errors.join("; "));
  assert.equal(providerCalls, 1);
  assert.equal(generated.generationMetadata.repairCount, 0);
  assert.equal(
    generated.generationMetadata.questionEvidenceClosureVersion,
    QUESTION_EVIDENCE_CLOSURE_VERSION
  );
  for (const section of generated.publicPack.answerSections) {
    assert.deepEqual(section.relevantArtifactIds, [
      "art_1",
      "art_2",
      "art_3",
      "art_4",
    ]);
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
    identity.questionEvidenceClosureVersion,
    QUESTION_EVIDENCE_CLOSURE_VERSION
  );
  assert.equal(
    prepared.generationMetadata.questionEvidenceClosureVersion,
    QUESTION_EVIDENCE_CLOSURE_VERSION
  );
  const canonical = parsePrepared(prepared, identity);
  assert.equal(
    canonical.ok,
    true,
    canonical.ok ? "" : canonical.reasons.join("; ")
  );

  const explicitCurrentIdentity = buildIdentity(
    input,
    QUESTION_EVIDENCE_CLOSURE_VERSION
  );
  assert.equal(explicitCurrentIdentity.stagingKey, identity.stagingKey);
  const legacyIdentity = buildIdentity(input, LEGACY_CLOSURE_VERSION);
  assert.notEqual(legacyIdentity.stagingKey, identity.stagingKey);
  assert.notEqual(
    buildScenarioPackageGenerationFlightIdentity(legacyIdentity).flightKey,
    buildScenarioPackageGenerationFlightIdentity(identity).flightKey
  );

  const missingIdentityVersion = clone(prepared);
  delete (
    missingIdentityVersion.identity as unknown as Record<string, unknown>
  ).questionEvidenceClosureVersion;
  assertPreparedRejected(
    missingIdentityVersion,
    identity,
    /identity\.questionEvidenceClosureVersion/
  );

  const missingMetadataVersion = clone(prepared);
  delete (
    missingMetadataVersion.generationMetadata as unknown as Record<
      string,
      unknown
    >
  ).questionEvidenceClosureVersion;
  assertPreparedRejected(
    missingMetadataVersion,
    identity,
    /generationMetadata\.questionEvidenceClosureVersion/
  );

  const oldVersions = clone(prepared);
  oldVersions.identity.questionEvidenceClosureVersion = LEGACY_CLOSURE_VERSION;
  oldVersions.generationMetadata.questionEvidenceClosureVersion =
    LEGACY_CLOSURE_VERSION;
  assertPreparedRejected(
    oldVersions,
    identity,
    /question evidence closure version is missing or invalid/i
  );

  const oldIdentityOnly = clone(prepared);
  oldIdentityOnly.identity.questionEvidenceClosureVersion =
    LEGACY_CLOSURE_VERSION;
  assertPreparedRejected(
    oldIdentityOnly,
    identity,
    /question evidence closure version does not match staging identity/i
  );

  const oldMetadataOnly = clone(prepared);
  oldMetadataOnly.generationMetadata.questionEvidenceClosureVersion =
    LEGACY_CLOSURE_VERSION;
  assertPreparedRejected(
    oldMetadataOnly,
    identity,
    /question evidence closure version does not match staging identity/i
  );

  const membershipTamper = clone(prepared);
  const q1 = membershipTamper.publicPack.answerSections.find(
    (section) => section.id === "q1"
  );
  assert.ok(q1);
  q1.relevantArtifactIds = q1.relevantArtifactIds.filter(
    (artifactId) => artifactId !== "art_3"
  );
  membershipTamper.publicPack.packHash = hashWithout(
    membershipTamper.publicPack,
    "packHash"
  );
  membershipTamper.evaluatorPack.candidatePackHash =
    membershipTamper.publicPack.packHash;
  assertPreparedRejected(
    membershipTamper,
    identity,
    /EVALUATOR_EVIDENCE_NOT_REFERENCED_BY_QUESTION.*answerSection=q1.*criterion=q1_r3.*artifact=art_3/s
  );

  console.log("question evidence closure staging tests passed", {
    stagingKeyInvalidatedByVersion: true,
    flightKeyInvalidatedByVersion: true,
    canonicalPreparedOutputAccepted: true,
    rehashedMembershipTamperRejected: true,
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
