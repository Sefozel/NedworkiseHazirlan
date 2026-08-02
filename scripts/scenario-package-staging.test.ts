import assert from "node:assert/strict";
import { readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, sep } from "node:path";
import { sha256Json } from "../lib/ai-call-cache";
import {
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  resolveCandidateEvidenceDifficultyFromScenarioVariant,
} from "../lib/candidate-evidence-budget";
import { CANDIDATE_EVIDENCE_REDUNDANCY_VERSION } from "../lib/candidate-evidence-plan";
import { prisma } from "../lib/prisma";
import {
  clearAiDebugPayloadEvents,
  clearPersistedAiDebugPayloadEventsForTest,
  flushAiDebugPayloadEventWrites,
  listAiDebugPayloadEvents,
  recordAiDebugPayloadEvent,
} from "../lib/ai-debug-payloads";
import {
  getReadyScenarioPackage,
  isScenarioPackageTransactionError,
  prepareReadyScenarioPackageForSuggestion,
} from "../lib/scenario-packages-db";
import {
  createCanonicalScenarioPackageStaging as createCanonicalScenarioPackageStagingRecord,
  findScenarioPackageStaging,
} from "../lib/scenario-package-staging-db";
import { persistImmutableGenerationContractSnapshot } from "../lib/generation-contract-snapshot-db";
import {
  buildGenerationContractExecutionBinding,
  buildGenerationContractSnapshot,
} from "../lib/generation-contract-snapshot";
import { TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION } from "../lib/evaluator-provenance";
import {
  SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  buildScenarioPackageGenerationFlightIdentity,
  buildScenarioPackagePreparedOutput,
  buildScenarioPackageStagingIdentity,
  buildSelectedScenarioInputHash,
  isScenarioPackageStagingError,
  parseScenarioPackagePreparedOutput,
  type ScenarioPackagePreparedFields,
  type ScenarioPackagePreparedOutput,
  type ScenarioPackageStagingIdentity,
  type ScenarioPackageStagingRowSnapshot,
} from "../lib/scenario-package-staging";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  AI_WORK_PACK_VALIDATOR_VERSION,
  compileAiWorkPackOutput,
  resolveCandidateEvidenceBudgetForWorkPack,
  resolveScenarioWorkPackContractVersions,
  resolveWorkPackGenerationExecutionIdentity,
  type AiWorkPackOutput,
  type GeneratedScenarioDataPackResult,
} from "../lib/scenario-work-pack-ai";
import { ARTIFACT_PLANNER_VERSION } from "../lib/scenario-work-pack";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

const runId = `codex_staging_${Date.now()}`;
const companyId = `${runId}_company`;
const scenarioBriefJson = JSON.stringify({
  measuredSkillAreas: ["LLM output evaluation"],
});

const scenario = {
  title: "Unsupported delivery claim review",
  scenarioType: "Response evaluation scenario",
  // Deliberately contradicts the default BALANCED variant so this integration
  // proves the display label cannot drive the evidence budget.
  difficulty: "Temel sinyal",
  duration: 35,
  companyContext: "AI chatbot evaluation context",
  problemContext:
    "The chatbot promises a delivery date without any supporting source.",
  reportedProblems: ["The response contains an unsupported claim."],
  candidateTask:
    "Identify the unsupported claim, cite evidence, and recommend a safe correction.",
  answerFields: ["issue_category", "evidence_quote_or_turn_reference"],
  measuredSkills: ["LLM output evaluation"],
  testedSkills: ["AI chatbot response evaluation"],
  expectedStrongSignals: ["The candidate ties each finding to visible evidence."],
  weakSignals: ["The candidate does not cite the problematic response."],
  followUps: ["What additional context would you request?"],
  rubricProfile: "ai-evaluation-response-quality-mid-v1",
};

const canonicalStateCards = [
  ["Web - Talep alındı", "web"],
  ["Mobil - Talep alındı", "mobile"],
  ["Web - Evrak bekleniyor", "web"],
  ["Mobil - Evrak bekleniyor", "mobile"],
  ["Web - Sonuçlandı", "web"],
  ["Mobil - Sonuçlandı", "mobile"],
].map(([stateName, platform]) => ({
  stateName,
  platform,
  currentBehavior: `${stateName} mevcut davranışı`,
  issue: null,
  userImpact: null,
  designDecisionNeeded: null,
}));

function buildStagingAiWorkPackOutput(
  overrides: Partial<AiWorkPackOutput> = {}
): AiWorkPackOutput {
  const output = buildValidAiWorkPackOutput(overrides);
  return {
    ...output,
    artifacts: output.artifacts.filter(
      (artifact) => artifact.id !== "art_db_schema"
    ),
    questions: output.questions.map((question) =>
      question.id === "q_api_design"
        ? {
            ...question,
            referencedArtifactIds: question.referencedArtifactIds.filter(
              (artifactId) => artifactId !== "art_db_schema"
            ),
          }
        : question
    ),
  };
}

function stateCardsOutputOverrides(): Partial<AiWorkPackOutput> {
  const output = buildStagingAiWorkPackOutput();
  return {
    artifacts: [
      ...output.artifacts.filter(
        (artifact) =>
          artifact.id !== "art_ui_states" && artifact.id !== "art_test_cases"
      ),
      {
        id: "art_state_cards",
        type: "state_cards",
        assessmentRole: "current_state_evidence",
        subtype: "platform_state_comparison",
        title: "Web ve mobil durum kartları karşılaştırması",
        candidateDescription:
          "Web ve mobilde gözlenen mevcut durumların karşılaştırması.",
        mimeType: "application/json",
        fileName: "platform-state-cards.json",
        content: artifactContent({
          stateCards: canonicalStateCards,
          states: [],
        }),
        referencedEntityIds: [],
        referencedFieldIds: [],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
      ...output.artifacts.filter(
        (artifact) => artifact.id === "art_test_cases"
      ),
    ],
    questions: output.questions.map((question) =>
      question.id === "q_ui_flow"
        ? {
            ...question,
            referencedArtifactIds: ["art_state_cards"],
            rubricCriteria: question.rubricCriteria.map((criterion) => ({
              ...criterion,
              evidenceRefs: [
                {
                  artifactId: "art_state_cards",
                  fieldId: "currentBehavior",
                },
              ],
            })),
          }
        : question
    ),
    ownershipPrompts: output.ownershipPrompts.map((prompt) => ({
      ...prompt,
      relevantArtifactIds: prompt.relevantArtifactIds.map((artifactId) =>
        artifactId === "art_ui_states" ? "art_state_cards" : artifactId
      ),
    })),
  };
}

function compiledStateCards(
  publicPack: GeneratedScenarioDataPackResult["publicPack"]
) {
  const artifact = publicPack.artifacts.find(
    (candidate) => candidate.id === "art_state_cards"
  );
  assert.ok(artifact, "compiled state_cards artifact is missing");
  assert.equal(artifact.type, "state_cards");
  const content = artifact.content as {
    kind?: unknown;
    cards?: unknown[];
  };
  assert.equal(content.kind, "state_cards");
  assert.ok(Array.isArray(content.cards));
  return content.cards;
}

function recomputePackHash(
  publicPack: GeneratedScenarioDataPackResult["publicPack"]
) {
  const withoutHash = { ...publicPack } as Record<string, unknown>;
  delete withoutHash.packHash;
  return sha256Json(withoutHash);
}

type SuggestionFixture = Awaited<ReturnType<typeof createSuggestion>>;

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return String(hash >>> 0);
}

function dataPackInput(jobAnalysisId: string, suggestion: SuggestionFixture) {
  return buildAiWorkPackTestInput({
    jobAnalysisId,
    selectedScenarioId: suggestion.id,
    selectedScenarioTitle: scenario.title,
    scenarioDifficulty:
      resolveCandidateEvidenceDifficultyFromScenarioVariant(
        suggestion.variant
      ),
    assessmentDurationMinutes: scenario.duration,
    requiredQuestionCount: scenario.answerFields.length,
    generationKey: suggestion.generationKey,
    roleFamily: "AI Evaluation",
    scenarioType: scenario.scenarioType,
    jobTitle: "AI Chatbot Tester",
    companyContext: scenario.companyContext,
    problemContext: scenario.problemContext,
    candidateTask: scenario.candidateTask,
    reportedProblems: scenario.reportedProblems,
    seniority: "Mid",
    measuredSkillAreas: scenario.measuredSkills,
    testedSkills: scenario.testedSkills,
    supportingSkills: [],
    evaluationApproach: null,
    selectedScenarioSnapshot: {
      evaluationTaskClass: null,
      taskClass: null,
      evaluationApproach: null,
    },
    materialContract: null,
    selectedScenarioApprovedEvaluationPlanHash: null,
    approvedJobContextHash: hashText(scenarioBriefJson),
    approvedEvaluationPlanHash: null,
  });
}

function generatedDataPack({
  jobAnalysisId,
  suggestion,
  debugEventIds = [],
  generationEventId,
  outputOverrides = {},
}: {
  jobAnalysisId: string;
  suggestion: SuggestionFixture;
  debugEventIds?: string[];
  generationEventId?: string;
  outputOverrides?: Partial<AiWorkPackOutput>;
}): GeneratedScenarioDataPackResult {
  const input = dataPackInput(jobAnalysisId, suggestion);
  const built = compileAiWorkPackOutput(
    input,
    buildStagingAiWorkPackOutput(outputOverrides)
  );
  assert.equal(built.validation.ok, true, built.validation.errors.join("; "));
  const evidenceBudget = resolveCandidateEvidenceBudgetForWorkPack(input);
  const contractVersions = resolveScenarioWorkPackContractVersions();
  const actualCoreArtifactCount = built.publicPack.artifacts.filter(
    (artifact) => artifact.evidenceTier !== "supporting"
  ).length;
  const actualSupportingArtifactCount = built.publicPack.artifacts.filter(
    (artifact) => artifact.evidenceTier === "supporting"
  ).length;
  return {
    ...built,
    generationMetadata: {
      source: "AI_GENERATED",
      model: "fixture-work-pack-model",
      promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
      schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
      artifactGeneratorVersion: AI_ARTIFACT_GENERATOR_VERSION,
      validatorVersion: AI_WORK_PACK_VALIDATOR_VERSION,
      cacheStatus: "not_used",
      cacheDisabled: true,
      cacheDisabledReason: "test_fixture",
      candidateArtifactPolicyVersion:
        contractVersions.candidateArtifactPolicyVersion,
      candidateArtifactEvidenceContractVersion:
        contractVersions.candidateArtifactEvidenceContractVersion,
      logicalEvidenceIdentifierContractVersion:
        contractVersions.logicalEvidenceIdentifierContractVersion,
      workPackRepairPatchVersion:
        contractVersions.workPackRepairPatchVersion,
      questionEvidenceClosureVersion:
        contractVersions.questionEvidenceClosureVersion,
      repairCount: 0,
      validationReport: built.validation,
      evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
      evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
      evidenceBudgetProfile: evidenceBudget.profileId,
      targetCoreArtifactCount: evidenceBudget.targetCoreArtifacts,
      maximumCandidateArtifactCount:
        evidenceBudget.maximumCandidateVisibleArtifacts,
      actualCoreArtifactCount,
      actualSupportingArtifactCount,
      initialCandidateArtifactCount: built.publicPack.artifacts.length,
      finalCandidateArtifactCount: built.publicPack.artifacts.length,
      requiredEvidenceModalities: [
        ...evidenceBudget.requiredEvidenceModalities,
      ],
      legacyEvidenceBudgetMode: false,
      debugEventIds,
      generationEventId,
    },
  };
}

function stagingIdentity(
  jobAnalysisId: string,
  suggestion: SuggestionFixture,
  generationIdentity: {
    snapshotHash: string;
    executionIdentityHash: string;
  } | null = null
): ScenarioPackageStagingIdentity {
  const input = dataPackInput(jobAnalysisId, suggestion);
  const evidenceBudget = resolveCandidateEvidenceBudgetForWorkPack(input);
  return buildScenarioPackageStagingIdentity({
    jobAnalysisId,
    selectedScenarioId: suggestion.id,
    selectedScenarioGenerationKey: suggestion.generationKey,
    selectedScenarioInputHash: buildSelectedScenarioInputHash(input),
    approvedJobContextHash: input.approvedJobContextHash ?? null,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash ?? null,
    evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: evidenceBudget.profileId,
    generationContractSnapshotHash: generationIdentity?.snapshotHash ?? null,
    generationExecutionIdentityHash:
      generationIdentity?.executionIdentityHash ?? null,
    ...resolveScenarioWorkPackContractVersions(),
  });
}

function generationContractSnapshot(
  jobAnalysisId: string,
  suggestion: SuggestionFixture,
  selectedScenarioInputHash: string
) {
  return buildGenerationContractSnapshot({
    currentSourceIdentities: {
      jobAnalysisId,
      companyProfileId: companyId,
    },
    currentJobFacts: {
      jobTitle: "AI Chatbot Tester",
      rawRoleFamily: "AI Evaluation",
      seniority: "Mid",
      sector: "AI / ML",
      companyContext: scenario.companyContext,
    },
    approvedEvaluationPlanJson: null,
    selectedScenarioFacts: {
      selectedScenarioId: suggestion.id,
      generationKey: suggestion.generationKey,
      selectedScenarioInputHash,
      aiMetadataJson: null,
      title: suggestion.title,
      variant: suggestion.variant,
      scenarioType: suggestion.scenarioType,
      problemContext: suggestion.problemContext,
      candidateTask: suggestion.candidateTask,
      companyContext: suggestion.companyContext,
      reportedProblems: scenario.reportedProblems,
      measuredSkillAreas: scenario.measuredSkills,
      testedSkills: scenario.testedSkills,
      supportingSkills: [],
      difficulty: suggestion.difficulty,
      estimatedDurationMinutes: suggestion.estimatedDurationMinutes,
      answerFields: scenario.answerFields,
      historicalJobFacts: null,
    },
    trustedEvaluatorSourceLedger: [],
    policyBindings: {
      scenarioWorkPackVersion: "scenario-work-pack-staging-test-v1",
      scenarioWorkPackEvaluationVersion:
        "scenario-work-pack-evaluation-staging-test-v1",
      scenarioCaseSpecVersion: "scenario-case-staging-test-v1",
      evaluatorContractVersion: "evaluator-staging-test-v1",
      evaluationFrameworkVersion: "evaluation-framework-staging-test-v1",
      approvedEvaluationPlanSchemaVersion: "approved-plan-staging-test-v1",
      evaluationApproachMaterialContractVersion:
        "material-contract-staging-test-v1",
      candidateEvidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
      candidateEvidenceRedundancyVersion:
        CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
      trustedEvaluatorSourceLedgerVersion:
        TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
      roleCapabilityTaxonomyVersion: "role-taxonomy-staging-test-v1",
      assessmentWorkModeResolverVersion: "work-mode-staging-test-v1",
      responseModeContractVersion: "response-mode-staging-test-v1",
      metricContractVersion: "metric-contract-staging-test-v1",
      stagingPayloadVersion: SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
    },
    deterministicDerivations: {
      evaluationApproach: {
        status: "UNRESOLVED",
        resolverVersion: "evaluation-approach-staging-test-v1",
        source: "UNRESOLVED",
        id: null,
        taskClass: null,
      },
      materialContract: {
        status: "UNRESOLVED",
        version: "material-contract-staging-test-v1",
        approachId: null,
      },
      canonicalRole: {
        status: "UNRESOLVED",
        resolverVersion: "role-resolver-staging-test-v1",
        canonicalRoleFamilyId: null,
        source: "UNRESOLVED",
      },
      taskClass: {
        status: "UNRESOLVED",
        resolverVersion: "task-class-staging-test-v1",
        taskClass: null,
        source: "UNRESOLVED",
      },
      candidateEvidenceDifficulty: {
        status: "RESOLVED",
        resolverVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
        source: "SELECTED_SCENARIO_VARIANT",
        value: "balanced",
      },
    },
    securityAndVisibilityBindings: {
      candidateArtifactPolicyVersion: "artifact-policy-staging-test-v1",
      candidateArtifactEvidenceContractVersion:
        "artifact-evidence-staging-test-v1",
      candidateArtifactSemanticGateVersion:
        "semantic-gate-staging-test-v1",
      logicalEvidenceIdentifierContractVersion:
        "logical-identifier-staging-test-v1",
      logicalEvidenceCanonicalizerVersion:
        "logical-canonicalizer-staging-test-v1",
      questionEvidenceClosureVersion: "question-closure-staging-test-v1",
      evaluatorIntegrityVersion: "evaluator-integrity-staging-test-v1",
      repairPatchVersion: "repair-patch-staging-test-v1",
      downloadEligibilityPolicyVersion: "download-policy-staging-test-v1",
    },
  });
}

function preparedFields(
  jobAnalysisId: string,
  suggestion: SuggestionFixture,
  identity: ScenarioPackageStagingIdentity
): ScenarioPackagePreparedFields {
  return {
    jobAnalysisId,
    sourceScenarioSuggestionId: suggestion.id,
    selectedScenarioGenerationKey: suggestion.generationKey,
    selectedScenarioInputHash: identity.selectedScenarioInputHash,
    title: scenario.title,
    variant: suggestion.variant,
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: scenario.scenarioType,
    difficulty: scenario.difficulty,
    estimatedDurationMinutes: scenario.duration,
    companyContext: scenario.companyContext,
    problemContext: scenario.problemContext,
    reportedProblemJson: JSON.stringify(scenario.reportedProblems),
    candidateTask: scenario.candidateTask,
    answerFieldsJson: JSON.stringify(scenario.answerFields),
    measuredSkillAreasJson: JSON.stringify(scenario.measuredSkills),
    testedSkillsJson: JSON.stringify(scenario.testedSkills),
    supportingSkillsJson: "[]",
    expectedStrongSignalsJson: JSON.stringify(scenario.expectedStrongSignals),
    weakSignalsJson: JSON.stringify(scenario.weakSignals),
    followUpQuestionsJson: JSON.stringify(scenario.followUps),
    rubricProfile: scenario.rubricProfile,
    companyExplanation: "Durable staging integration fixture",
    seniorReviewCaseJson: null,
    candidatePreview: {
      scenarioContext: scenario.companyContext,
      problemContext: scenario.problemContext,
      candidateTask: scenario.candidateTask,
    },
    companyEvidence: {
      measuredSkillAreas: scenario.measuredSkills,
      testedSkills: scenario.testedSkills,
    },
  };
}

function preparedOutput({
  jobAnalysisId,
  suggestion,
  debugEventIds = [],
  generationEventId,
  outputOverrides,
}: {
  jobAnalysisId: string;
  suggestion: SuggestionFixture;
  debugEventIds?: string[];
  generationEventId?: string;
  outputOverrides?: Partial<AiWorkPackOutput>;
}) {
  const unboundIdentity = stagingIdentity(jobAnalysisId, suggestion);
  const snapshot = generationContractSnapshot(
    jobAnalysisId,
    suggestion,
    unboundIdentity.selectedScenarioInputHash
  );
  const executionIdentity = resolveWorkPackGenerationExecutionIdentity();
  const identity = stagingIdentity(jobAnalysisId, suggestion, {
    snapshotHash: snapshot.contractIdentity.snapshotHash,
    executionIdentityHash: executionIdentity.hash,
  });
  const binding = buildGenerationContractExecutionBinding({
    snapshotHash: snapshot.contractIdentity.snapshotHash,
    executionIdentityHash: executionIdentity.hash,
  });
  const dataPack = generatedDataPack({
    jobAnalysisId,
    suggestion,
    debugEventIds,
    generationEventId,
    outputOverrides,
  });
  return {
    identity,
    dataPack,
    prepared: buildScenarioPackagePreparedOutput({
      identity,
      packageFields: preparedFields(jobAnalysisId, suggestion, identity),
      dataPackBuild: dataPack,
      generationContract: {
        snapshot,
        executionIdentity,
        binding,
        workPackAttemptId: `${runId}:${suggestion.id}`,
      },
    }),
  };
}

async function createCanonicalScenarioPackageStaging(
  input: Parameters<typeof createCanonicalScenarioPackageStagingRecord>[0]
) {
  const generationContract = input.prepared.generationContract;
  assert.ok(
    generationContract,
    "Post-cutover staging fixtures must carry generation-contract lineage."
  );
  await persistImmutableGenerationContractSnapshot({
    snapshot: generationContract.snapshot,
    ...(input.client ? { client: input.client } : {}),
  });
  return createCanonicalScenarioPackageStagingRecord(input);
}

async function createJobAnalysis(id: string) {
  return prisma.jobAnalysis.create({
    data: {
      id,
      companyProfileId: companyId,
      jobTitle: "AI Chatbot Tester",
      roleFamily: "AI Evaluation",
      seniority: "Mid",
      jobPostText: "AI chatbot response evaluation role",
      firstMonthResponsibilities: "Evaluate AI chatbot responses.",
      successDefinition: "Structured evidence-based feedback.",
      techStack: "[]",
      mustHaveSkills: JSON.stringify(["AI chatbot response evaluation"]),
      niceToHaveSkills: "[]",
      criticalSkillAreas: JSON.stringify(scenario.measuredSkills),
      evaluationPriorities: "[]",
      analysisDepth: "STANDARD",
      candidateTimeLimit: "45 minutes",
      scenarioPreference: "AI workflow evaluation",
      analysisOutputJson: JSON.stringify({
        recommendedScenarioType: scenario.scenarioType,
      }),
      scenarioBriefJson,
      draftInputJson: "{}",
    },
  });
}

async function createSuggestion({
  id,
  jobAnalysisId,
  variant = "BALANCED",
  selected = false,
}: {
  id: string;
  jobAnalysisId: string;
  variant?: string;
  selected?: boolean;
}) {
  return prisma.scenarioSuggestion.create({
    data: {
      id,
      jobAnalysisId,
      variant,
      scenarioMode: "STANDARD_SCENARIO",
      title: scenario.title,
      scenarioType: scenario.scenarioType,
      difficulty: scenario.difficulty,
      estimatedDurationMinutes: scenario.duration,
      companyContext: scenario.companyContext,
      problemContext: scenario.problemContext,
      reportedProblemJson: JSON.stringify(scenario.reportedProblems),
      candidateTask: scenario.candidateTask,
      answerFieldsJson: JSON.stringify(scenario.answerFields),
      measuredSkillAreasJson: JSON.stringify(scenario.measuredSkills),
      testedSkillsJson: JSON.stringify(scenario.testedSkills),
      supportingSkillsJson: "[]",
      expectedStrongSignalsJson: JSON.stringify(scenario.expectedStrongSignals),
      weakSignalsJson: JSON.stringify(scenario.weakSignals),
      followUpQuestionsJson: JSON.stringify(scenario.followUps),
      rubricProfile: scenario.rubricProfile,
      companyExplanation: "Durable staging integration fixture",
      source: "AI",
      generationKey: `${jobAnalysisId}:${variant}`,
      isSelected: selected,
      selectedAt: selected ? new Date() : null,
    },
  });
}

function rowSnapshot(
  prepared: ScenarioPackagePreparedOutput,
  overrides: Partial<ScenarioPackageStagingRowSnapshot> = {}
): ScenarioPackageStagingRowSnapshot {
  const identity = prepared.identity;
  return {
    id: `${runId}_snapshot`,
    stagingKey: identity.stagingKey,
    stagingPayloadVersion: prepared.version,
    jobAnalysisId: identity.jobAnalysisId,
    scenarioSuggestionId: identity.selectedScenarioId,
    generationLineageMode: "SNAPSHOT_BOUND",
    generationContractVersion:
      prepared.generationContract?.snapshot.contractIdentity.version ?? null,
    generationContractSemanticHash:
      prepared.generationContract?.snapshot.contractIdentity.semanticHash ?? null,
    generationContractSnapshotHash:
      prepared.generationContract?.snapshot.contractIdentity.snapshotHash ?? null,
    generationExecutionIdentityHash:
      prepared.generationContract?.executionIdentity.hash ?? null,
    workPackAttemptId: prepared.generationContract?.workPackAttemptId ?? null,
    selectedScenarioGenerationKey: identity.selectedScenarioGenerationKey,
    selectedScenarioInputHash: identity.selectedScenarioInputHash,
    approvedJobContextHash: identity.approvedJobContextHash,
    approvedEvaluationPlanHash: identity.approvedEvaluationPlanHash,
    promptVersion: identity.promptVersion,
    schemaVersion: identity.schemaVersion,
    compilerVersion: identity.compilerVersion,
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
    ...overrides,
  };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function assertInvalidPrepared(
  prepared: ScenarioPackagePreparedOutput,
  identity: ScenarioPackageStagingIdentity,
  mutate: (
    row: ScenarioPackageStagingRowSnapshot,
    payload: Record<string, unknown>
  ) => void,
  expectedReason: RegExp
) {
  const payload = clone(prepared) as unknown as Record<string, unknown>;
  const row = rowSnapshot(prepared);
  mutate(row, payload);
  if (row.preparedPackageJson === JSON.stringify(prepared)) {
    row.preparedPackageJson = JSON.stringify(payload);
  }
  const parsed = parseScenarioPackagePreparedOutput({
    row,
    expectedIdentity: identity,
  });
  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.match(parsed.reasons.join("; "), expectedReason);
}

async function createOriginEvents(jobAnalysisId: string, suggestionId: string) {
  const definitions = [
    { stage: "work_pack_generation" as const, status: "pending" as const },
    { stage: "work_pack_generation" as const, status: "success" as const },
    { stage: "work_pack_compile" as const, status: "success" as const },
    { stage: "work_pack_validation" as const, status: "success" as const },
    { stage: "final_candidate_package" as const, status: "success" as const },
  ];
  const events = definitions.map((definition, index) => {
    const event = recordAiDebugPayloadEvent({
      id: `${suggestionId}_origin_${index}`,
      stage: definition.stage,
      provider: definition.stage === "work_pack_generation" ? "openai" : "internal",
      status: definition.status,
      jobAnalysisId,
      scenarioSuggestionId: suggestionId,
      normalizedOutput:
        definition.status === "success" ? { fixture: definition.stage } : undefined,
    });
    assert.ok(event);
    return event.id;
  });
  await flushAiDebugPayloadEventWrites();
  return {
    eventIds: events,
    generationEventId: events[1],
  };
}

async function assertAtomicRollback({
  jobAnalysisId,
  previousSuggestionId,
  targetSuggestionId,
  stagingId,
}: {
  jobAnalysisId: string;
  previousSuggestionId: string;
  targetSuggestionId: string;
  stagingId: string;
}) {
  const [previous, target, scenarioPackage, job, staging] = await Promise.all([
    prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: previousSuggestionId },
      select: { isSelected: true, selectedAt: true },
    }),
    prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: targetSuggestionId },
      select: { isSelected: true, selectedAt: true },
    }),
    prisma.scenarioPackage.findUnique({ where: { jobAnalysisId } }),
    prisma.jobAnalysis.findUniqueOrThrow({
      where: { id: jobAnalysisId },
      select: { publicationStatus: true },
    }),
    prisma.scenarioPackageStaging.findUniqueOrThrow({
      where: { id: stagingId },
      select: { status: true, committedScenarioPackageId: true },
    }),
  ]);
  assert.equal(previous.isSelected, true);
  assert.ok(previous.selectedAt);
  assert.equal(target.isSelected, false);
  assert.equal(target.selectedAt, null);
  assert.equal(scenarioPackage, null);
  assert.equal(job.publicationStatus, "DRAFT");
  assert.equal(staging.status, "VALIDATED");
  assert.equal(staging.committedScenarioPackageId, null);
}

async function testIdentity() {
  const ledgerEntries = [
    {
      id: "SRC-COMPANY-1",
      sourceType: "company_provided" as const,
      sourcePath: "company.requirements.critical-status",
      statement: "Kritik durum alanları görünür olmalıdır.",
    },
    {
      id: "SRC-MANUAL-1",
      sourceType: "manual_override" as const,
      sourcePath: "scenario.manual.evidence-only",
      statement: "Aday yalnız verilen materyale dayanmalıdır.",
    },
  ];
  assert.equal(
    buildSelectedScenarioInputHash({
      selectedScenarioId: "scenario-ledger",
      trustedEvaluatorSourceLedger: ledgerEntries,
    }),
    buildSelectedScenarioInputHash({
      selectedScenarioId: "scenario-ledger",
      trustedEvaluatorSourceLedger: [...ledgerEntries].reverse(),
    }),
    "selected input identity must use the order-insensitive ledger identity"
  );
  assert.equal(
    buildSelectedScenarioInputHash({ selectedScenarioId: "scenario-empty" }),
    buildSelectedScenarioInputHash({
      selectedScenarioId: "scenario-empty",
      trustedEvaluatorSourceLedger: [],
    }),
    "omitted and explicit empty ledgers must share one canonical identity"
  );
  const base = {
    jobAnalysisId: "job-a",
    selectedScenarioId: "scenario-a",
    selectedScenarioGenerationKey: "generation-a",
    selectedScenarioInputHash: "input-hash-0000000000000000",
    approvedJobContextHash: "job-hash-a",
    approvedEvaluationPlanHash: "plan-hash-a",
    evaluationApproachId: "code_review",
    materialContractVersion: "evaluation-approach-material-contract-v1",
    promptVersion: "prompt-a",
    schemaVersion: "schema-a",
    compilerVersion: "compiler-a",
    plannerVersion: ARTIFACT_PLANNER_VERSION,
  };
  const first = buildScenarioPackageStagingIdentity(base);
  assert.equal(
    first.stagingKey,
    buildScenarioPackageStagingIdentity({ ...base }).stagingKey
  );
  const mutations = [
    { approvedJobContextHash: "job-hash-b" },
    { approvedEvaluationPlanHash: "plan-hash-b" },
    { evaluationApproachId: "feature_design" },
    { materialContractVersion: "evaluation-approach-material-contract-v2" },
    { selectedScenarioId: "scenario-b" },
    { selectedScenarioGenerationKey: "generation-b" },
    { selectedScenarioInputHash: "input-hash-1111111111111111" },
    { promptVersion: "prompt-b" },
    { schemaVersion: "schema-b" },
    { compilerVersion: "compiler-b" },
    { plannerVersion: "planner-b" },
    {
      logicalEvidenceIdentifierContractVersion:
        "logical-evidence-identifier-contract-v2",
    },
    { workPackRepairPatchVersion: "work-pack-repair-patch-v2" },
    { evaluatorVersion: "scenario-work-pack-evaluation-v2" },
    { trustedSourceLedgerIdentity: "trusted-ledger-b" },
    { stagingPayloadVersion: "prepared-output-v2" },
  ];
  for (const mutation of mutations) {
    assert.notEqual(
      buildScenarioPackageStagingIdentity({ ...base, ...mutation }).stagingKey,
      first.stagingKey
    );
  }

  const currentCompilerIdentity = buildScenarioPackageStagingIdentity({
    ...base,
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    compilerVersion: AI_ARTIFACT_GENERATOR_VERSION,
  });
  const legacyV7Identity = buildScenarioPackageStagingIdentity({
    ...base,
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    compilerVersion: "ai-artifact-generator-v7",
  });
  const legacyP13Identity = buildScenarioPackageStagingIdentity({
    ...base,
    promptVersion: "ai-scenario-work-pack-v6",
    schemaVersion: "ai-scenario-work-pack-schema-v5",
    compilerVersion: "ai-artifact-generator-v7",
    evaluatorVersion: "scenario-work-pack-evaluation-v2",
  });
  const alternateLedgerIdentity = buildScenarioPackageStagingIdentity({
    ...base,
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    compilerVersion: AI_ARTIFACT_GENERATOR_VERSION,
    trustedSourceLedgerIdentity: "trusted-evaluator-source-ledger-v1:changed",
  });
  const legacyPlannerIdentity = buildScenarioPackageStagingIdentity({
    ...base,
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    compilerVersion: AI_ARTIFACT_GENERATOR_VERSION,
    plannerVersion: "artifact-planner-v3",
  });
  assert.equal(
    currentCompilerIdentity.compilerVersion,
    "ai-artifact-generator-v12"
  );
  const currentContracts = resolveScenarioWorkPackContractVersions();
  assert.equal(
    currentCompilerIdentity.logicalEvidenceIdentifierContractVersion,
    currentContracts.logicalEvidenceIdentifierContractVersion
  );
  assert.equal(
    currentCompilerIdentity.workPackRepairPatchVersion,
    currentContracts.workPackRepairPatchVersion
  );
  assert.equal(currentCompilerIdentity.plannerVersion, "artifact-planner-v5");
  assert.notEqual(
    currentCompilerIdentity.stagingKey,
    legacyV7Identity.stagingKey
  );
  assert.notEqual(
    currentCompilerIdentity.stagingKey,
    legacyP13Identity.stagingKey
  );
  assert.notEqual(
    currentCompilerIdentity.stagingKey,
    alternateLedgerIdentity.stagingKey
  );
  assert.notEqual(
    buildScenarioPackageGenerationFlightIdentity(currentCompilerIdentity)
      .flightKey,
    buildScenarioPackageGenerationFlightIdentity(legacyV7Identity)
      .flightKey
  );
  assert.notEqual(
    currentCompilerIdentity.stagingKey,
    legacyPlannerIdentity.stagingKey
  );
  assert.notEqual(
    buildScenarioPackageGenerationFlightIdentity(currentCompilerIdentity)
      .flightKey,
    buildScenarioPackageGenerationFlightIdentity(legacyPlannerIdentity)
      .flightKey
  );
}

async function testPreparedPayloadIntegrity() {
  const jobId = `${runId}_integrity_job`;
  await createJobAnalysis(jobId);
  const suggestion = await createSuggestion({
    id: `${runId}_integrity_suggestion`,
    jobAnalysisId: jobId,
  });
  const { prepared, identity } = preparedOutput({
    jobAnalysisId: jobId,
    suggestion,
  });
  const valid = parseScenarioPackagePreparedOutput({
    row: rowSnapshot(prepared),
    expectedIdentity: identity,
  });
  assert.equal(valid.ok, true);
  const legacyV6Identity = buildScenarioPackageStagingIdentity({
    jobAnalysisId: identity.jobAnalysisId,
    selectedScenarioId: identity.selectedScenarioId,
    selectedScenarioGenerationKey: identity.selectedScenarioGenerationKey,
    selectedScenarioInputHash: identity.selectedScenarioInputHash,
    approvedJobContextHash: identity.approvedJobContextHash,
    approvedEvaluationPlanHash: identity.approvedEvaluationPlanHash,
    evaluationApproachId: identity.evaluationApproachId,
    materialContractVersion: identity.materialContractVersion,
    promptVersion: identity.promptVersion,
    schemaVersion: identity.schemaVersion,
    compilerVersion: "ai-artifact-generator-v6",
    plannerVersion: identity.plannerVersion,
    stagingPayloadVersion: identity.stagingPayloadVersion,
  });
  const legacyV6Prepared = clone(prepared);
  legacyV6Prepared.identity = {
    ...legacyV6Identity,
    stagingPayloadVersion: SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  };
  legacyV6Prepared.generationMetadata.artifactGeneratorVersion =
    "ai-artifact-generator-v6";
  const legacyReuse = parseScenarioPackagePreparedOutput({
    row: rowSnapshot(legacyV6Prepared),
    expectedIdentity: identity,
  });
  assert.equal(legacyReuse.ok, false);
  if (!legacyReuse.ok) {
    assert.match(
      legacyReuse.reasons.join("; "),
      /identity\.(?:stagingKey|compilerVersion).*current staging identity/
    );
  }
  const legacyPlannerIdentity = buildScenarioPackageStagingIdentity({
    jobAnalysisId: identity.jobAnalysisId,
    selectedScenarioId: identity.selectedScenarioId,
    selectedScenarioGenerationKey: identity.selectedScenarioGenerationKey,
    selectedScenarioInputHash: identity.selectedScenarioInputHash,
    approvedJobContextHash: identity.approvedJobContextHash,
    approvedEvaluationPlanHash: identity.approvedEvaluationPlanHash,
    evaluationApproachId: identity.evaluationApproachId,
    materialContractVersion: identity.materialContractVersion,
    promptVersion: identity.promptVersion,
    schemaVersion: identity.schemaVersion,
    compilerVersion: identity.compilerVersion,
    plannerVersion: "artifact-planner-v3",
    stagingPayloadVersion: identity.stagingPayloadVersion,
  });
  const legacyPlannerPrepared = clone(prepared);
  legacyPlannerPrepared.identity = {
    ...legacyPlannerIdentity,
    stagingPayloadVersion: SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  };
  const legacyPlannerReuse = parseScenarioPackagePreparedOutput({
    row: rowSnapshot(legacyPlannerPrepared),
    expectedIdentity: legacyPlannerIdentity,
  });
  assert.equal(legacyPlannerReuse.ok, false);
  if (!legacyPlannerReuse.ok) {
    assert.match(
      legacyPlannerReuse.reasons.join("; "),
      /Artifact planner version does not match staging identity/
    );
  }
  assert.equal(
    prepared.packageFields.estimatedDurationMinutes,
    prepared.publicPack.durationMinutes
  );
  assert.notEqual(
    prepared.packageFields.estimatedDurationMinutes,
    scenario.duration
  );

  const malformed = rowSnapshot(prepared, { preparedPackageJson: "{" });
  const malformedResult = parseScenarioPackagePreparedOutput({
    row: malformed,
    expectedIdentity: identity,
  });
  assert.equal(malformedResult.ok, false);

  assertInvalidPrepared(
    prepared,
    identity,
    (_row, payload) => {
      payload.version = "prepared-output-v999";
    },
    /version/
  );
  assertInvalidPrepared(
    prepared,
    identity,
    (row) => {
      row.packHash = "different-pack-hash-000000000000";
    },
    /packHash/
  );
  assertInvalidPrepared(
    prepared,
    identity,
    (_row, payload) => {
      (payload.packageFields as Record<string, unknown>).sourceScenarioSuggestionId =
        "different-scenario";
    },
    /sourceScenarioSuggestionId/
  );
  assertInvalidPrepared(
    prepared,
    identity,
    (_row, payload) => {
      (payload.identity as Record<string, unknown>).approvedJobContextHash =
        "different-job-context";
    },
    /approvedJobContextHash/
  );
  assertInvalidPrepared(
    prepared,
    identity,
    (row) => {
      row.approvedEvaluationPlanHash = "different-evaluation-plan";
    },
    /approvedEvaluationPlanHash/
  );
  assertInvalidPrepared(
    prepared,
    identity,
    (_row, payload) => {
      (payload.generationMetadata as Record<string, unknown>).promptVersion =
        "different-prompt";
    },
    /Generation contract versions/
  );
  assertInvalidPrepared(
    prepared,
    identity,
    (_row, payload) => {
      (payload.generationMetadata as Record<string, unknown>).schemaVersion =
        "different-schema";
    },
    /Generation contract versions/
  );
}

async function testCanonicalCreate() {
  const jobId = `${runId}_canonical_job`;
  await createJobAnalysis(jobId);
  const suggestion = await createSuggestion({
    id: `${runId}_canonical_suggestion`,
    jobAnalysisId: jobId,
  });
  const firstPrepared = preparedOutput({ jobAnalysisId: jobId, suggestion });
  const secondPrepared = preparedOutput({
    jobAnalysisId: jobId,
    suggestion,
    outputOverrides: { packageTitle: "Second concurrent model output" },
  });
  assert.notEqual(
    firstPrepared.prepared.publicPack.packHash,
    secondPrepared.prepared.publicPack.packHash
  );
  const first = await createCanonicalScenarioPackageStaging({
    identity: firstPrepared.identity,
    prepared: firstPrepared.prepared,
  });
  const second = await createCanonicalScenarioPackageStaging({
    identity: secondPrepared.identity,
    prepared: secondPrepared.prepared,
  });
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(second.row.id, first.row.id);
  assert.equal(second.row.packHash, firstPrepared.prepared.publicPack.packHash);
  assert.equal(
    second.row.preparedPackageJson,
    JSON.stringify(firstPrepared.prepared)
  );
  assert.equal(
    await prisma.scenarioPackageStaging.count({
      where: { stagingKey: firstPrepared.identity.stagingKey },
    }),
    1
  );
}

async function testEmptyStateCardsRejectedBeforeStaging() {
  const jobId = `${runId}_empty_state_cards_job`;
  await createJobAnalysis(jobId);
  const suggestion = await createSuggestion({
    id: `${runId}_empty_state_cards_suggestion`,
    jobAnalysisId: jobId,
  });
  const invalid = structuredClone(
    generatedDataPack({
      jobAnalysisId: jobId,
      suggestion,
      outputOverrides: stateCardsOutputOverrides(),
    })
  );
  assert.equal(compiledStateCards(invalid.publicPack).length, 6);
  const artifact = invalid.publicPack.artifacts.find(
    (candidate) => candidate.id === "art_state_cards"
  );
  assert.ok(artifact);
  (artifact.content as { cards: unknown[] }).cards = [];
  invalid.publicPack.packHash = recomputePackHash(invalid.publicPack);
  invalid.evaluatorPack.candidatePackHash = invalid.publicPack.packHash;
  invalid.validation = { ok: true, errors: [], warnings: [] };
  invalid.generationMetadata.validationReport = invalid.validation;

  let generatorCalls = 0;
  await assert.rejects(
    () =>
      prepareReadyScenarioPackageForSuggestion(suggestion.id, {
        dataPackBuilder: async () => {
          generatorCalls += 1;
          return invalid;
        },
      }),
    (error) => {
      if (!isScenarioPackageStagingError(error)) return false;
      assert.equal(error.code, "SCENARIO_PACKAGE_STAGING_INVALID");
      assert.match(
        error.reasons.join("; "),
        /art_state_cards state_cards primary content.*cards.*too small/i
      );
      return true;
    }
  );
  assert.equal(generatorCalls, 1);
  const [stagingCount, packageCount, failedFlights] = await Promise.all([
    prisma.scenarioPackageStaging.count({ where: { jobAnalysisId: jobId } }),
    prisma.scenarioPackage.count({ where: { jobAnalysisId: jobId } }),
    prisma.scenarioPackageGenerationFlight.count({
      where: { jobAnalysisId: jobId, status: "FAILED" },
    }),
  ]);
  assert.equal(stagingCount, 0);
  assert.equal(packageCount, 0);
  assert.equal(failedFlights, 1);
}

async function testStagingWriteFailureStopsSelection() {
  const jobId = `${runId}_staging_write_failure_job`;
  await createJobAnalysis(jobId);
  const suggestion = await createSuggestion({
    id: `${runId}_staging_write_failure_suggestion`,
    jobAnalysisId: jobId,
  });
  const generated = generatedDataPack({ jobAnalysisId: jobId, suggestion });
  const triggerName = `${runId}_staging_write_failure`;
  await prisma.$executeRawUnsafe(`
    CREATE TRIGGER "${triggerName}"
    BEFORE INSERT ON "ScenarioPackageStaging"
    WHEN NEW."jobAnalysisId" = '${jobId}'
    BEGIN
      SELECT RAISE(ABORT, 'controlled staging write failure');
    END
  `);
  let generatorCalls = 0;
  try {
    await assert.rejects(
      () =>
        prepareReadyScenarioPackageForSuggestion(suggestion.id, {
          dataPackBuilder: async () => {
            generatorCalls += 1;
            return generated;
          },
        }),
      (error) => {
        if (!isScenarioPackageStagingError(error)) return false;
        assert.equal(error.code, "SCENARIO_PACKAGE_STAGING_FAILED");
        assert.equal(error.phase, "persistence");
        assert.equal(error.packHash, generated.publicPack.packHash);
        assert.ok(error.cause instanceof Error);
        return true;
      }
    );
  } finally {
    await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS "${triggerName}"`);
  }
  assert.equal(generatorCalls, 1);
  const [storedSuggestion, job, stagingCount, packageCount] = await Promise.all([
    prisma.scenarioSuggestion.findUniqueOrThrow({ where: { id: suggestion.id } }),
    prisma.jobAnalysis.findUniqueOrThrow({ where: { id: jobId } }),
    prisma.scenarioPackageStaging.count({ where: { jobAnalysisId: jobId } }),
    prisma.scenarioPackage.count({ where: { jobAnalysisId: jobId } }),
  ]);
  assert.equal(storedSuggestion.isSelected, false);
  assert.equal(storedSuggestion.selectedAt, null);
  assert.equal(job.publicationStatus, "DRAFT");
  assert.equal(stagingCount, 0);
  assert.equal(packageCount, 0);
}

async function testLegacyPackageReadAndLock() {
  const jobId = `${runId}_legacy_package_job`;
  await createJobAnalysis(jobId);
  const suggestion = await createSuggestion({
    id: `${runId}_legacy_package_suggestion`,
    jobAnalysisId: jobId,
  });
  const legacyGenerated = generatedDataPack({
    jobAnalysisId: jobId,
    suggestion,
  });
  assert.equal(
    legacyGenerated.publicPack.artifacts.some(
      (artifact) => artifact.type === "code"
    ),
    false,
    "legacy fixture must model the persisted no-code code_review package"
  );
  const legacyEvaluationJson = JSON.stringify({
    ...legacyGenerated.evaluatorPack,
    generationMetadata: {
      ...legacyGenerated.generationMetadata,
      evaluationApproachId: "code_review",
      evaluationApproachLabel: "Code review",
      evaluationTaskClass: "review_critique_validate",
      materialContractVersion: "evaluation-approach-material-contract-v1",
      requiredMaterialTypes: ["source_code"],
      materialContractSatisfied: false,
      sourceCodeArtifactCount: 0,
      requiredQuestionReferenceCount: 0,
    },
  });
  const legacyData = {
    jobAnalysisId: jobId,
    sourceScenarioSuggestionId: suggestion.id,
    generationLineageMode: "LEGACY_PRE_SNAPSHOT",
    status: "READY",
    title: scenario.title,
    variant: suggestion.variant,
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: scenario.scenarioType,
    difficulty: scenario.difficulty,
    estimatedDurationMinutes: scenario.duration,
    companyContext: scenario.companyContext,
    problemContext: scenario.problemContext,
    reportedProblemJson: JSON.stringify(scenario.reportedProblems),
    candidateTask: scenario.candidateTask,
    answerFieldsJson: JSON.stringify(scenario.answerFields),
    measuredSkillAreasJson: JSON.stringify(scenario.measuredSkills),
    testedSkillsJson: JSON.stringify(scenario.testedSkills),
    supportingSkillsJson: "[]",
    expectedStrongSignalsJson: JSON.stringify(scenario.expectedStrongSignals),
    weakSignalsJson: JSON.stringify(scenario.weakSignals),
    followUpQuestionsJson: JSON.stringify(scenario.followUps),
    rubricProfile: scenario.rubricProfile,
    companyExplanation: "Pre-staging legacy package fixture",
    candidatePreviewJson: "{}",
    companyEvidenceJson: "{}",
    scenarioDataPackJson: JSON.stringify(legacyGenerated.publicPack),
    scenarioDataPackEvaluationJson: legacyEvaluationJson,
    scenarioDataPackVersion: legacyGenerated.publicPack.version,
    scenarioDataPackHash: legacyGenerated.publicPack.packHash,
    scenarioDataPackSource: "AI_GENERATED",
    scenarioDataPackGeneratedAt: new Date(),
  };
  const createLegacyPackage = () =>
    prisma.scenarioPackage.create({ data: legacyData });
  await assert.rejects(
    createLegacyPackage,
    (error: unknown) =>
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2003",
    "Post-cutover legacy package writes must fail closed."
  );

  await prisma.$executeRawUnsafe(
    'DROP TRIGGER "ScenarioPackage_reject_new_legacy_insert"'
  );
  let legacy: Awaited<ReturnType<typeof createLegacyPackage>>;
  try {
    legacy = await createLegacyPackage();
  } finally {
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER "ScenarioPackage_reject_new_legacy_insert"
      BEFORE INSERT ON "ScenarioPackage"
      WHEN NEW."generationLineageMode" = 'LEGACY_PRE_SNAPSHOT'
      BEGIN
        SELECT RAISE(ABORT, 'GENERATION_CONTRACT_LEGACY_WRITE_AFTER_CUTOVER');
      END
    `);
  }
  const read = await getReadyScenarioPackage(jobId);
  assert.equal(read?.id, legacy.id);
  assert.equal(read?.evaluationApproach?.id, "code_review");
  assert.equal(
    read?.scenarioDataPack?.artifacts.some(
      (artifact) => artifact.type === "code"
    ),
    false
  );
  assert.equal(
    await prisma.scenarioPackageStaging.count({ where: { jobAnalysisId: jobId } }),
    0
  );
  let generatorCalls = 0;
  await assert.rejects(
    () =>
      prepareReadyScenarioPackageForSuggestion(suggestion.id, {
        dataPackBuilder: async () => {
          generatorCalls += 1;
          return generatedDataPack({ jobAnalysisId: jobId, suggestion });
        },
      }),
    /already prepared and locked/
  );
  assert.equal(generatorCalls, 0);
  assert.equal(
    await prisma.scenarioPackageStaging.count({ where: { jobAnalysisId: jobId } }),
    0
  );
  const unchangedLegacy = await prisma.scenarioPackage.findUniqueOrThrow({
    where: { id: legacy.id },
  });
  assert.equal(unchangedLegacy.scenarioDataPackJson, legacy.scenarioDataPackJson);
  assert.equal(
    unchangedLegacy.scenarioDataPackEvaluationJson,
    legacy.scenarioDataPackEvaluationJson
  );
  assert.equal(unchangedLegacy.updatedAt.getTime(), legacy.updatedAt.getTime());
}

async function testFreshSuccess() {
  const jobId = `${runId}_fresh_job`;
  await createJobAnalysis(jobId);
  const suggestion = await createSuggestion({
    id: `${runId}_fresh_suggestion`,
    jobAnalysisId: jobId,
  });
  const origin = await createOriginEvents(jobId, suggestion.id);
  const generated = generatedDataPack({
    jobAnalysisId: jobId,
    suggestion,
    debugEventIds: origin.eventIds,
    generationEventId: origin.generationEventId,
    outputOverrides: stateCardsOutputOverrides(),
  });
  assert.equal(canonicalStateCards.length, 6);
  assert.equal(compiledStateCards(generated.publicPack).length, 6);
  let generatorCalls = 0;
  const result = await prepareReadyScenarioPackageForSuggestion(suggestion.id, {
    dataPackBuilder: async () => {
      generatorCalls += 1;
      return generated;
    },
  });
  assert.equal(generatorCalls, 1);
  const [storedSuggestion, job, staging, storedPackage] = await Promise.all([
    prisma.scenarioSuggestion.findUniqueOrThrow({ where: { id: suggestion.id } }),
    prisma.jobAnalysis.findUniqueOrThrow({ where: { id: jobId } }),
    prisma.scenarioPackageStaging.findFirstOrThrow({
      where: {
        jobAnalysisId: jobId,
        generationContractSnapshotHash: { not: null },
      },
    }),
    prisma.scenarioPackage.findUniqueOrThrow({ where: { jobAnalysisId: jobId } }),
  ]);
  assert.equal(storedSuggestion.isSelected, true);
  assert.equal(job.publicationStatus, "READY_TO_PUBLISH");
  assert.equal(staging.status, "COMMITTED");
  assert.equal(staging.committedScenarioPackageId, result.id);
  assert.equal(staging.packHash, result.scenarioDataPackHash);
  assert.equal(staging.caseHash, result.scenarioDataPack?.caseHash);
  const stagedPrepared = JSON.parse(
    staging.preparedPackageJson
  ) as ScenarioPackagePreparedOutput;
  assert.equal(stagedPrepared.packageFields.difficulty, "Temel sinyal");
  assert.equal(stagedPrepared.identity.evidenceBudgetProfileId, "balanced");
  const finalStoredPack = JSON.parse(
    storedPackage.scenarioDataPackJson ?? "null"
  ) as GeneratedScenarioDataPackResult["publicPack"];
  assert.equal(compiledStateCards(stagedPrepared.publicPack).length, 6);
  assert.equal(compiledStateCards(finalStoredPack).length, 6);
  assert.ok(result.scenarioDataPack);
  assert.equal(compiledStateCards(result.scenarioDataPack).length, 6);
  assert.equal(stagedPrepared.publicPack.caseHash, generated.publicPack.caseHash);
  assert.equal(finalStoredPack.caseHash, generated.publicPack.caseHash);
  assert.equal(result.scenarioDataPack.caseHash, generated.publicPack.caseHash);
  assert.equal(stagedPrepared.publicPack.packHash, generated.publicPack.packHash);
  assert.equal(finalStoredPack.packHash, generated.publicPack.packHash);
  assert.equal(result.scenarioDataPack.packHash, generated.publicPack.packHash);
  assert.equal(
    result.estimatedDurationMinutes,
    result.scenarioDataPack?.durationMinutes
  );
  assert.equal(
    result.assessmentDurationMinutes,
    result.scenarioDataPack?.durationMinutes
  );
  assert.doesNotMatch(staging.preparedPackageJson, /responseRawJson|rawOutput/);
  assert.equal("evaluatorPack" in result, false);
  assert.equal("stagingKey" in result, false);

  clearAiDebugPayloadEvents();
  const events = await listAiDebugPayloadEvents({ jobAnalysisId: jobId });
  const stagingCreated = events.find(
    (event) => event.stage === "scenario_package_staging_created"
  );
  assert.ok(stagingCreated);
  assert.equal(stagingCreated.metadata?.stagingStatus, "VALIDATED");
  assert.equal(stagingCreated.scenarioPackageId, result.id);
  const success = events.find(
    (event) => event.stage === "scenario_package_db_persist_succeeded"
  );
  assert.ok(success);
  assert.equal(success.metadata?.reusedGeneratedOutput, false);
  assert.equal(success.metadata?.generatedOutputSource, "fresh_generation");
  assert.equal(success.metadata?.cacheStatus, "not_used");
  assert.equal(success.metadata?.stagingId, staging.id);
  assert.equal(success.metadata?.originGenerationEventId, origin.generationEventId);
  assert.equal(typeof success.metadata?.persistenceAttemptId, "string");
}

async function testPersistenceFailureThenRetry() {
  const jobId = `${runId}_retry_job`;
  await createJobAnalysis(jobId);
  const previous = await createSuggestion({
    id: `${runId}_retry_previous`,
    jobAnalysisId: jobId,
    variant: "FAST",
    selected: true,
  });
  const suggestion = await createSuggestion({
    id: `${runId}_retry_target`,
    jobAnalysisId: jobId,
    variant: "BALANCED",
  });
  const origin = await createOriginEvents(jobId, suggestion.id);
  const generated = generatedDataPack({
    jobAnalysisId: jobId,
    suggestion,
    debugEventIds: origin.eventIds,
    generationEventId: origin.generationEventId,
    outputOverrides: stateCardsOutputOverrides(),
  });
  assert.equal(compiledStateCards(generated.publicPack).length, 6);
  let generatorCalls = 0;
  const triggerName = `${runId}_retry_package_insert`;
  await prisma.$executeRawUnsafe(`
    CREATE TRIGGER "${triggerName}"
    BEFORE INSERT ON "ScenarioPackage"
    WHEN NEW."jobAnalysisId" = '${jobId}'
    BEGIN
      SELECT RAISE(ABORT, 'controlled package persistence failure');
    END
  `);
  let firstAttemptId: string | undefined;
  try {
    await assert.rejects(
      () =>
        prepareReadyScenarioPackageForSuggestion(suggestion.id, {
          dataPackBuilder: async () => {
            generatorCalls += 1;
            return generated;
          },
        }),
      (error) => {
        if (!isScenarioPackageTransactionError(error)) return false;
        assert.equal(error.code, "SCENARIO_PACKAGE_PERSISTENCE_FAILED");
        assert.equal(error.phase, "persistence");
        assert.equal(error.transactionStage, "scenario_package_create");
        assert.equal(error.preparedOutputDurable, true);
        assert.ok(error.stagingId);
        assert.ok(error.stagingKey);
        assert.equal(error.packHash, generated.publicPack.packHash);
        assert.ok(error.persistenceAttemptId);
        firstAttemptId = error.persistenceAttemptId;
        return true;
      }
    );
  } finally {
    await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS "${triggerName}"`);
  }
  assert.equal(generatorCalls, 1);
  const stagingBeforeRetry =
    await prisma.scenarioPackageStaging.findFirst({
      where: {
        jobAnalysisId: jobId,
        generationContractSnapshotHash: { not: null },
      },
    });
  assert.ok(stagingBeforeRetry);
  assert.equal(stagingBeforeRetry.status, "VALIDATED");
  assert.equal(stagingBeforeRetry.packHash, generated.publicPack.packHash);
  const stagedBeforeRetry = JSON.parse(
    stagingBeforeRetry.preparedPackageJson
  ) as ScenarioPackagePreparedOutput;
  assert.equal(compiledStateCards(stagedBeforeRetry.publicPack).length, 6);
  const durablePayload = stagingBeforeRetry.preparedPackageJson;
  await assertAtomicRollback({
    jobAnalysisId: jobId,
    previousSuggestionId: previous.id,
    targetSuggestionId: suggestion.id,
    stagingId: stagingBeforeRetry.id,
  });

  clearAiDebugPayloadEvents();
  const beforeRetryEvents = await listAiDebugPayloadEvents({ jobAnalysisId: jobId });
  const workPackEventCount = beforeRetryEvents.filter(
    (event) => event.stage === "work_pack_generation"
  ).length;
  const failureEvent = beforeRetryEvents.find(
    (event) => event.stage === "scenario_package_create_failed"
  );
  assert.ok(failureEvent);
  assert.equal(failureEvent.scenarioPackageId, undefined);
  assert.equal(failureEvent.metadata?.preparedOutputDurable, true);
  assert.equal(failureEvent.metadata?.retryMode, "persistence_only");

  const result = await prepareReadyScenarioPackageForSuggestion(suggestion.id, {
    dataPackBuilder: async () => {
      generatorCalls += 1;
      throw new Error("generator must not run during persistence-only retry");
    },
  });
  assert.equal(generatorCalls, 1);
  const [stagingAfterRetry, packageCount] = await Promise.all([
    prisma.scenarioPackageStaging.findUniqueOrThrow({
      where: { id: stagingBeforeRetry.id },
    }),
    prisma.scenarioPackage.count({ where: { jobAnalysisId: jobId } }),
  ]);
  assert.equal(packageCount, 1);
  assert.equal(stagingAfterRetry.status, "COMMITTED");
  assert.equal(stagingAfterRetry.committedScenarioPackageId, result.id);
  assert.equal(stagingAfterRetry.preparedPackageJson, durablePayload);
  assert.equal(result.scenarioDataPackHash, stagingBeforeRetry.packHash);
  assert.ok(result.scenarioDataPack);
  assert.equal(compiledStateCards(result.scenarioDataPack).length, 6);
  assert.equal(
    result.estimatedDurationMinutes,
    result.scenarioDataPack?.durationMinutes
  );

  clearAiDebugPayloadEvents();
  const afterRetryEvents = await listAiDebugPayloadEvents({ jobAnalysisId: jobId });
  assert.equal(
    afterRetryEvents.filter((event) => event.stage === "work_pack_generation").length,
    workPackEventCount
  );
  for (const eventId of origin.eventIds) {
    assert.equal(
      afterRetryEvents.find((event) => event.id === eventId)?.scenarioPackageId,
      result.id
    );
  }
  assert.equal(
    afterRetryEvents.find((event) => event.id === failureEvent.id)?.scenarioPackageId,
    undefined
  );
  const reused = afterRetryEvents.find(
    (event) => event.stage === "scenario_package_staging_reused"
  );
  assert.ok(reused);
  assert.equal(reused.scenarioPackageId, result.id);
  assert.equal(reused.metadata?.cacheStatus, "not_used");
  assert.equal(reused.metadata?.generatedOutputSource, "durable_staging");
  const success = afterRetryEvents.find(
    (event) =>
      event.stage === "scenario_package_db_persist_succeeded" &&
      event.metadata?.reusedGeneratedOutput === true
  );
  assert.ok(success);
  assert.equal(success.metadata?.stagingId, stagingBeforeRetry.id);
  assert.equal(success.metadata?.stagingKey, stagingBeforeRetry.stagingKey);
  assert.equal(success.metadata?.originGenerationEventId, origin.generationEventId);
  assert.notEqual(success.metadata?.persistenceAttemptId, firstAttemptId);
  assert.equal(success.metadata?.cacheStatus, "not_used");
  assert.equal(success.metadata?.generatedOutputSource, "single_flight_join");
  assert.equal(success.metadata?.singleFlightRole, "follower");
  assert.equal(success.metadata?.joinedExistingFlight, true);
  assert.equal(
    (success.normalizedOutput as Record<string, unknown>).packHash,
    stagingBeforeRetry.packHash
  );

  const idempotent = await prepareReadyScenarioPackageForSuggestion(suggestion.id, {
    dataPackBuilder: async () => {
      generatorCalls += 1;
      throw new Error("generator must not run for an existing matching package");
    },
  });
  assert.equal(idempotent.id, result.id);
  assert.equal(generatorCalls, 1);
  assert.equal(
    await prisma.scenarioPackage.count({ where: { jobAnalysisId: jobId } }),
    1
  );

  await assert.rejects(
    () =>
      prisma.scenarioPackage.update({
        where: { id: result.id },
        data: { scenarioDataPackHash: "different-pack-hash-000000000000" },
      }),
    (error: unknown) =>
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2003",
    "Snapshot-bound package content must be immutable after commit."
  );
  const immutablePackage = await prisma.scenarioPackage.findUniqueOrThrow({
    where: { id: result.id },
  });
  assert.equal(immutablePackage.scenarioDataPackHash, result.scenarioDataPackHash);
}

async function testStagingPayloadImmutability() {
  const jobId = `${runId}_corrupt_job`;
  await createJobAnalysis(jobId);
  const suggestion = await createSuggestion({
    id: `${runId}_corrupt_suggestion`,
    jobAnalysisId: jobId,
  });
  const fixture = preparedOutput({ jobAnalysisId: jobId, suggestion });
  const canonical = await createCanonicalScenarioPackageStaging({
    identity: fixture.identity,
    prepared: fixture.prepared,
  });
  await assert.rejects(
    () =>
      prisma.scenarioPackageStaging.update({
        where: { id: canonical.row.id },
        data: { preparedPackageJson: "{" },
      }),
    (error: unknown) =>
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2003",
    "Validated snapshot-bound staging payloads must be immutable."
  );
  let generatorCalls = 0;
  await prepareReadyScenarioPackageForSuggestion(suggestion.id, {
    dataPackBuilder: async () => {
      generatorCalls += 1;
      return fixture.dataPack;
    },
  });
  assert.equal(generatorCalls, 1);
  const immutableStaging = await prisma.scenarioPackageStaging.findUniqueOrThrow({
    where: { id: canonical.row.id },
  });
  assert.equal(immutableStaging.status, "VALIDATED");
  assert.equal(
    immutableStaging.preparedPackageJson,
    canonical.row.preparedPackageJson
  );
  assert.equal(
    await prisma.scenarioPackage.count({ where: { jobAnalysisId: jobId } }),
    1
  );
  const committed = await prisma.scenarioPackageStaging.findFirstOrThrow({
    where: { jobAnalysisId: jobId, status: "COMMITTED" },
  });
  assert.notEqual(committed.id, canonical.row.id);
}

async function testConcurrentCommitIsIdempotent() {
  const jobId = `${runId}_concurrent_commit_job`;
  await createJobAnalysis(jobId);
  const suggestion = await createSuggestion({
    id: `${runId}_concurrent_commit_suggestion`,
    jobAnalysisId: jobId,
  });
  const fixture = preparedOutput({ jobAnalysisId: jobId, suggestion });
  const canonical = await createCanonicalScenarioPackageStaging({
    identity: fixture.identity,
    prepared: fixture.prepared,
  });
  let generatorCalls = 0;
  const options = {
    dataPackBuilder: async () => {
      generatorCalls += 1;
      return fixture.dataPack;
    },
  };
  const [first, second] = await Promise.all([
    prepareReadyScenarioPackageForSuggestion(suggestion.id, options),
    prepareReadyScenarioPackageForSuggestion(suggestion.id, options),
  ]);
  assert.equal(generatorCalls, 1);
  assert.equal(first.id, second.id);
  assert.equal(
    await prisma.scenarioPackage.count({ where: { jobAnalysisId: jobId } }),
    1
  );
  const alternateStaging = await prisma.scenarioPackageStaging.findUniqueOrThrow({
    where: { id: canonical.row.id },
  });
  assert.equal(alternateStaging.status, "VALIDATED");
  assert.equal(alternateStaging.committedScenarioPackageId, null);
  const staging = await prisma.scenarioPackageStaging.findFirstOrThrow({
    where: {
      jobAnalysisId: jobId,
      status: "COMMITTED",
    },
  });
  assert.equal(staging.status, "COMMITTED");
  assert.equal(staging.committedScenarioPackageId, first.id);
}

async function testEveryTransactionStageRollsBack() {
  const jobId = `${runId}_all_stages_job`;
  await createJobAnalysis(jobId);
  const previous = await createSuggestion({
    id: `${runId}_all_stages_previous`,
    jobAnalysisId: jobId,
    variant: "FAST",
    selected: true,
  });
  const suggestion = await createSuggestion({
    id: `${runId}_all_stages_target`,
    jobAnalysisId: jobId,
    variant: "BALANCED",
  });
  const fixture = preparedOutput({ jobAnalysisId: jobId, suggestion });
  let generatorCalls = 0;
  const initialTrigger = `${runId}_all_stages_initial`;
  await prisma.$executeRawUnsafe(`
    CREATE TRIGGER "${initialTrigger}"
    BEFORE INSERT ON "ScenarioPackage"
    WHEN NEW."jobAnalysisId" = '${jobId}'
    BEGIN
      SELECT RAISE(ABORT, 'controlled initial staging failure');
    END
  `);
  try {
    await assert.rejects(() =>
      prepareReadyScenarioPackageForSuggestion(suggestion.id, {
        dataPackBuilder: async () => {
          generatorCalls += 1;
          return fixture.dataPack;
        },
      })
    );
  } finally {
    await prisma.$executeRawUnsafe(
      `DROP TRIGGER IF EXISTS "${initialTrigger}"`
    );
  }
  const canonical = await prisma.scenarioPackageStaging.findFirstOrThrow({
    where: {
      jobAnalysisId: jobId,
      generationContractSnapshotHash: { not: null },
    },
  });
  const triggerSpecs = [
    {
      stage: "scenario_package_staging_claim",
      sql: `BEFORE UPDATE OF "status" ON "ScenarioPackageStaging" WHEN OLD."id" = '${canonical.id}' AND NEW."status" = 'COMMITTING'`,
    },
    {
      stage: "scenario_suggestion_clear_previous_selection",
      sql: `BEFORE UPDATE OF "isSelected" ON "ScenarioSuggestion" WHEN OLD."id" = '${previous.id}' AND NEW."isSelected" = 0`,
    },
    {
      stage: "scenario_suggestion_mark_selected",
      sql: `BEFORE UPDATE OF "isSelected" ON "ScenarioSuggestion" WHEN OLD."id" = '${suggestion.id}' AND NEW."isSelected" = 1`,
    },
    {
      stage: "scenario_package_create",
      sql: `BEFORE INSERT ON "ScenarioPackage" WHEN NEW."jobAnalysisId" = '${jobId}'`,
    },
    {
      stage: "scenario_package_job_analysis_update",
      sql: `BEFORE UPDATE OF "publicationStatus" ON "JobAnalysis" WHEN OLD."id" = '${jobId}'`,
    },
    {
      stage: "scenario_package_staging_commit",
      sql: `BEFORE UPDATE OF "status" ON "ScenarioPackageStaging" WHEN OLD."id" = '${canonical.id}' AND NEW."status" = 'COMMITTED'`,
    },
  ];
  for (const [index, spec] of triggerSpecs.entries()) {
    const triggerName = `${runId}_stage_${index}`;
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER "${triggerName}"
      ${spec.sql}
      BEGIN
        SELECT RAISE(ABORT, 'controlled ${spec.stage} failure');
      END
    `);
    try {
      await assert.rejects(
        () =>
          prepareReadyScenarioPackageForSuggestion(suggestion.id, {
            dataPackBuilder: async () => {
              generatorCalls += 1;
              return fixture.dataPack;
            },
          }),
        (error) => {
          if (!isScenarioPackageTransactionError(error)) return false;
          assert.equal(error.transactionStage, spec.stage);
          assert.equal(error.preparedOutputDurable, true);
          return true;
        }
      );
    } finally {
      await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS "${triggerName}"`);
    }
    await assertAtomicRollback({
      jobAnalysisId: jobId,
      previousSuggestionId: previous.id,
      targetSuggestionId: suggestion.id,
      stagingId: canonical.id,
    });
  }
  assert.equal(generatorCalls, 1);
  const committed = await prepareReadyScenarioPackageForSuggestion(suggestion.id, {
    dataPackBuilder: async () => {
      generatorCalls += 1;
      return fixture.dataPack;
    },
  });
  assert.equal(generatorCalls, 1);
  assert.equal(
    await prisma.scenarioPackage.count({ where: { jobAnalysisId: jobId } }),
    1
  );
  const staging = await prisma.scenarioPackageStaging.findUniqueOrThrow({
    where: { id: canonical.id },
  });
  assert.equal(staging.status, "COMMITTED");
  assert.equal(staging.committedScenarioPackageId, committed.id);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  assert.match(databaseUrl, /^file:\//);
  assert.ok(
    realpathSync(resolve(databaseUrl.slice("file:".length))).startsWith(
      `${realpathSync(tmpdir())}${sep}`
    ),
    "scenario package staging tests must use a temporary SQLite database"
  );
  assert.doesNotMatch(databaseUrl, /(?:^file:\.\/dev\.db$|prisma\/dev\.db$)/);
  process.env.ENABLE_AI_DEBUG_PAYLOADS = "true";
  await clearPersistedAiDebugPayloadEventsForTest();
  clearAiDebugPayloadEvents();

  const stagingDbSource = readFileSync(
    "lib/scenario-package-staging-db.ts",
    "utf8"
  );
  assert.match(stagingDbSource, /runWithAiDebugWriteBarrier/);
  assert.doesNotMatch(stagingDbSource, /\.upsert\s*\(/);
  const inspectorSource = readFileSync(
    "components/admin/ai-payload-inspector.tsx",
    "utf8"
  );
  for (const stage of [
    "scenario_package_staging_created",
    "scenario_package_staging_reused",
    "scenario_package_staging_invalidated",
  ]) {
    assert.match(inspectorSource, new RegExp(stage));
  }
  const packageSource = readFileSync("lib/scenario-packages-db.ts", "utf8");
  assert.ok(
    packageSource.indexOf('status: "COMMITTING"') <
      packageSource.indexOf("tx.scenarioSuggestion.updateMany")
  );
  assert.ok(
    packageSource.indexOf("tx.scenarioPackage.create") <
      packageSource.indexOf('status: "COMMITTED"')
  );
  assert.doesNotMatch(
    packageSource.slice(
      packageSource.indexOf("return await prisma.$transaction"),
      packageSource.indexOf("scenario_package_transaction_complete")
    ),
    /generateScenarioDataPack|compileAiWorkPackOutput|recordAiDebugPayloadEvent/
  );

  await prisma.companyProfile.create({
    data: {
      id: companyId,
      companyName: runId,
      sector: "AI / ML",
      productType: "AI chatbot evaluation",
      targetUsers: "AI research teams",
      companyDescription: "Synthetic staging test company",
      realBusinessProblems: "AI response quality evaluation",
    },
  });

  try {
    await testIdentity();
    await testPreparedPayloadIntegrity();
    await testCanonicalCreate();
    await testEmptyStateCardsRejectedBeforeStaging();
    await testStagingWriteFailureStopsSelection();
    await testLegacyPackageReadAndLock();
    await testFreshSuccess();
    await testPersistenceFailureThenRetry();
    await testStagingPayloadImmutability();
    await testConcurrentCommitIsIdempotent();
    await testEveryTransactionStageRollsBack();
  } finally {
    await prisma.companyProfile
      .delete({ where: { id: companyId } })
      .catch(() => null);
    await clearPersistedAiDebugPayloadEventsForTest();
    clearAiDebugPayloadEvents();
  }

  assert.equal(
    SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
    "scenario-package-prepared-output-v3"
  );
  assert.equal(AI_SCENARIO_WORK_PACK_PROMPT_VERSION, "ai-scenario-work-pack-v11");
  assert.equal(AI_ARTIFACT_GENERATOR_VERSION, "ai-artifact-generator-v12");
  assert.equal(
    AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    "ai-scenario-work-pack-schema-v6"
  );
  console.log("scenario-package-staging tests passed");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
