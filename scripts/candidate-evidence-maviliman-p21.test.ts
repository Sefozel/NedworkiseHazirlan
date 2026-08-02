import assert from "node:assert/strict";
import {
  AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS,
  CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
  buildCandidateArtifactLogicalEvidenceIndex,
  buildCandidateArtifactPromptContractView,
  getCandidateArtifactMustBeEmptyDefaults,
  resolveCandidateArtifactLogicalEvidenceRef,
  validateDeclaredCandidateArtifactSampleData,
} from "../lib/candidate-artifact-content-contract";
import { CANDIDATE_ARTIFACT_POLICY_VERSION } from "../lib/candidate-artifact-policy";
import { classifyCandidateEvidenceModality } from "../lib/candidate-evidence-plan";
import {
  applyAiWorkPackQuestionEvidenceClosure,
  canonicalizeAiWorkPackLogicalEvidence,
  generateScenarioDataPack,
  buildAiWorkPackPrompt,
  isScenarioWorkPackGenerationFailedError,
  resolveCandidateEvidenceBudgetForWorkPack,
  validateAiWorkPackCandidateArtifactBoundary,
  validateAiWorkPackCandidateEvidence,
  validateAiWorkPackEvaluationApproachMaterial,
  validateAiWorkPackEvaluatorIntegrity,
  validateAiWorkPackPrimaryContent,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import { validateScenarioWorkPack } from "../lib/scenario-work-pack";
import { candidateArtifactDownloadDescriptor } from "../lib/candidate-artifact-download";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "../lib/work-pack-repair-patch";
import {
  MAVI_QA_API_CONTRACT_ID,
  MAVI_QA_ARTIFACT_IDS,
  MAVI_QA_CAPTURED_FINAL_FIELD_POLICY_ISSUES,
  MAVI_QA_CORRECTED_EVIDENCE_REFS,
  MAVI_QA_INVALID_EVIDENCE_REFS,
  MAVI_QA_PLAYWRIGHT_SOURCE_ID,
  MAVI_QA_RAW_ARTIFACT_TYPES,
  MAVI_QA_RUN_RESULTS_ID,
  MAVI_QA_RUNTIME_LOG_ID,
  buildMaviLimanQaP21Fixture,
} from "./candidate-evidence-maviliman-p21-fixtures";

const DECLARED_SAMPLE_CODE = "ARTIFACT_DECLARED_SAMPLE_DATA_MISSING";
const SEMANTIC_MISMATCH_CODE =
  "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH";
const FIELD_NOT_FOUND_CODE = "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND";

type AiArtifact = AiWorkPackOutput["artifacts"][number];
type WorkPackRequestOptions = Parameters<
  NonNullable<
    Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
  >
>[0];

function combinedIssueOwnedPatch(
  options: WorkPackRequestOptions,
  repaired: AiWorkPackOutput
) {
  const patchContract = options.repairPatchContract;
  const fragmentContract = options.repairFragmentContract;
  assert.ok(patchContract);
  assert.ok(fragmentContract);
  const select = <T extends { id: string }>(
    values: readonly T[],
    ids: readonly string[]
  ) => {
    const selected = new Set(ids);
    return values.filter((value) => selected.has(value.id));
  };
  const allowedFromRefs = (
    refs: readonly { artifactId: string; fieldId: string }[],
    allowed: readonly string[]
  ) => {
    const requested = refs
      .map((ref) => `${ref.artifactId}:${ref.fieldId}`)
      .filter((refKey) => allowed.includes(refKey));
    return requested.length ? requested : [allowed[0]];
  };
  return {
    version: WORK_PACK_REPAIR_PATCH_VERSION,
    evaluatorEvidenceReplacements:
      patchContract.evaluatorEvidenceReplacements.map((replacement) => {
        const criterion = repaired.questions
          .find((question) => question.id === replacement.questionId)
          ?.rubricCriteria.find(
            (candidate) => candidate.id === replacement.criterionId
          );
        return {
          questionId: replacement.questionId,
          criterionId: replacement.criterionId,
          oldRefKey: replacement.oldRefKey,
          replacementRefKeys: allowedFromRefs(
            criterion?.evidenceRefs ?? [],
            replacement.allowedReplacementRefKeys
          ),
        };
      }),
    expectedFindingEvidenceReplacements:
      patchContract.expectedFindingEvidenceReplacements.map((replacement) => {
        const finding = repaired.expectedFindings.find(
          (candidate) => candidate.id === replacement.expectedFindingId
        );
        return {
          expectedFindingId: replacement.expectedFindingId,
          oldRefKey: replacement.oldRefKey,
          replacementRefKeys: allowedFromRefs(
            finding?.requiredEvidenceRefs ?? [],
            replacement.allowedReplacementRefKeys
          ),
        };
      }),
    issueOwnedFragments: {
      artifacts: select(repaired.artifacts, fragmentContract.artifactIds),
      questions: select(repaired.questions, fragmentContract.questionIds),
      businessRules: select(
        repaired.businessRules,
        fragmentContract.businessRuleIds
      ),
      expectedFindings: select(
        repaired.expectedFindings,
        fragmentContract.expectedFindingIds
      ),
      ownershipPrompts: select(
        repaired.ownershipPrompts,
        fragmentContract.ownershipPromptIds
      ),
      hiddenEvaluator: fragmentContract.includeHiddenEvaluator
        ? repaired.hiddenEvaluator
        : null,
    },
  };
}

function byArtifactId(output: AiWorkPackOutput, artifactId: string) {
  const artifact = output.artifacts.find((candidate) => candidate.id === artifactId);
  assert.ok(artifact, `missing fixture artifact ${artifactId}`);
  return artifact;
}

function rubricEvidenceRefs(output: AiWorkPackOutput) {
  return output.questions.flatMap((question) =>
    question.rubricCriteria.flatMap((criterion) => criterion.evidenceRefs)
  );
}

function capturedSchemaOnlyEvidenceRefs(output: AiWorkPackOutput) {
  return rubricEvidenceRefs(output).filter(
    (reference) =>
      reference.artifactId === MAVI_QA_API_CONTRACT_ID &&
      (reference.fieldId === "berthId" || reference.fieldId === "updatedAt")
  );
}

function contentValueAtPath(content: unknown, fieldPath: string): unknown {
  let value = content;
  for (const segment of fieldPath.split(".")) {
    if (Array.isArray(value) && /^\d+$/.test(segment)) {
      value = value[Number(segment)];
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      value = (value as Record<string, unknown>)[segment];
    } else {
      return undefined;
    }
  }
  return value;
}

function isMeaningfulFixtureValue(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(isMeaningfulFixtureValue);
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).some(
      isMeaningfulFixtureValue
    );
  }
  return true;
}

function questionMeaning(output: AiWorkPackOutput) {
  return output.questions.map((question) => ({
    id: question.id,
    title: question.title,
    phase: question.phase,
    prompt: question.prompt,
    responseMode: question.responseMode,
    requiredParts: question.requiredParts,
    required: question.required,
    estimatedMinutes: question.estimatedMinutes,
    referencedArtifactIds: question.referencedArtifactIds,
    referencedEvidenceIds: question.referencedEvidenceIds,
    measuredCapabilityIds: question.measuredCapabilityIds,
    rubricCriteria: question.rubricCriteria.map((criterion) => ({
      id: criterion.id,
      capabilityId: criterion.capabilityId,
      strongSignal: criterion.strongSignal,
      weakSignal: criterion.weakSignal,
      disqualifyingError: criterion.disqualifyingError,
    })),
  }));
}

function assertSameScenarioMeaning(
  initial: AiWorkPackOutput,
  corrected: AiWorkPackOutput
) {
  assert.equal(corrected.packageTitle, initial.packageTitle);
  assert.equal(corrected.scenarioFormat, initial.scenarioFormat);
  assert.equal(corrected.durationMinutes, initial.durationMinutes);
  assert.equal(corrected.syntheticDataNotice, initial.syntheticDataNotice);
  assert.deepEqual(corrected.candidateBrief, initial.candidateBrief);
  assert.deepEqual(corrected.businessRules, initial.businessRules);
  assert.deepEqual(corrected.ownershipPrompts, initial.ownershipPrompts);
  assert.deepEqual(corrected.expectedFindings, initial.expectedFindings);
  assert.deepEqual(corrected.hiddenEvaluator, initial.hiddenEvaluator);
  assert.deepEqual(corrected.allowedAssumptions, initial.allowedAssumptions);
  assert.deepEqual(corrected.forbiddenConcepts, initial.forbiddenConcepts);
  assert.deepEqual(questionMeaning(corrected), questionMeaning(initial));
}

function assertCorrectedStrictDefaults(output: AiWorkPackOutput) {
  const strictKeys = Object.keys(
    AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS
  ).sort();
  for (const artifact of output.artifacts) {
    assert.deepEqual(
      Object.keys(artifact.content).sort(),
      strictKeys,
      `${artifact.id} must retain the exact strict transport keys`
    );
    const defaults = getCandidateArtifactMustBeEmptyDefaults(artifact.type);
    assert.ok(defaults, `missing content contract for ${artifact.type}`);
    const content = artifact.content as Record<string, unknown>;
    for (const [path, expected] of Object.entries(defaults)) {
      assert.deepEqual(
        content[path],
        expected,
        `${artifact.id}.${path} must use its exact neutral default`
      );
    }
  }
}

function assertContractVersions() {
  assert.equal(CANDIDATE_ARTIFACT_POLICY_VERSION, "candidate-artifact-policy-v2");
  assert.equal(
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    "candidate-artifact-evidence-contract-v3"
  );
}

function assertAuthoritativeP2Budget() {
  const { input } = buildMaviLimanQaP21Fixture();
  const budget = resolveCandidateEvidenceBudgetForWorkPack(input);
  assert.equal(budget.profileId, "discriminating");
  assert.equal(budget.minimumCoreArtifacts, 4);
  assert.equal(budget.maximumCoreArtifacts, 5);
  assert.equal(budget.maximumCandidateVisibleArtifacts, 5);
  assert.ok(budget.targetCoreArtifacts >= 4 && budget.targetCoreArtifacts <= 5);
}

function assertPromptUsesAuthoritativeContractViews() {
  const { input } = buildMaviLimanQaP21Fixture();
  const prompt = buildAiWorkPackPrompt(input);
  const userMessage = prompt.find((message) => message.role === "user");
  assert.ok(userMessage);
  const payload = JSON.parse(userMessage.content) as {
    candidateArtifactContentContractVersion: string;
    candidateArtifactContentContracts: unknown[];
  };
  const expectedContracts = [
    "api_contract",
    "logs",
    "source_code",
    "data_table",
  ].map((artifactType) => {
    const contract = buildCandidateArtifactPromptContractView(artifactType);
    assert.ok(contract);
    return contract;
  });
  assert.equal(
    payload.candidateArtifactContentContractVersion,
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION
  );
  assert.deepEqual(
    payload.candidateArtifactContentContracts,
    expectedContracts,
    "prompt policy must be serialized directly from the authoritative registry"
  );
}

function assertInitialLiveFailureAndTypedEvidenceSemantics() {
  const { input, initial, capturedFailedRepair } =
    buildMaviLimanQaP21Fixture();
  assert.equal(input.scenarioDifficulty, "discriminating");
  assert.equal(initial.durationMinutes, 45);
  assert.equal(initial.questions.length, 4);
  assert.ok(initial.questions.every((question) => question.required));
  assert.deepEqual(
    initial.artifacts.map((artifact) => artifact.type),
    [...MAVI_QA_RAW_ARTIFACT_TYPES]
  );
  assert.deepEqual(capturedSchemaOnlyEvidenceRefs(initial), [
    ...MAVI_QA_INVALID_EVIDENCE_REFS,
  ]);

  assert.equal(validateAiWorkPackPrimaryContent(initial).ok, true);
  const material = validateAiWorkPackEvaluationApproachMaterial(input, initial);
  assert.equal(material.ok, true, JSON.stringify(material.issues, null, 2));

  const boundary = validateAiWorkPackCandidateArtifactBoundary(input, initial);
  assert.equal(boundary.ok, false, "the live legacy shape must fail closed");
  assert.deepEqual(
    boundary.issues.map((issue) => ({
      code: issue.code,
      artifactId: issue.artifactId,
      ...(issue.fieldPath ? { fieldPath: issue.fieldPath } : {}),
    })),
    [
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-1", fieldPath: "fields" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-1", fieldPath: "context" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-1", fieldPath: "notes" },
      { code: DECLARED_SAMPLE_CODE, artifactId: "art-1" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-2", fieldPath: "notes" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-2", fieldPath: "fields" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-2", fieldPath: "context" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-3", fieldPath: "notes" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-3", fieldPath: "component" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-3", fieldPath: "fields" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-3", fieldPath: "screenName" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-3", fieldPath: "context" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-4", fieldPath: "notes" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-4", fieldPath: "fields" },
      { code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED", artifactId: "art-4", fieldPath: "context" },
    ],
    "the v2 registry must produce the exact issue set for the captured initial output"
  );

  assert.deepEqual(MAVI_QA_CAPTURED_FINAL_FIELD_POLICY_ISSUES, [
    { artifactId: "art-1", fieldPath: "notes.0" },
    { artifactId: "art-1", fieldPath: "fields" },
    { artifactId: "art-1", fieldPath: "context" },
    { artifactId: "art-2", fieldPath: "notes" },
    { artifactId: "art-2", fieldPath: "fields" },
    { artifactId: "art-2", fieldPath: "context" },
    { artifactId: "art-3", fieldPath: "fields" },
    { artifactId: "art-3", fieldPath: "context" },
  ]);
  for (const issue of MAVI_QA_CAPTURED_FINAL_FIELD_POLICY_ISSUES) {
    assert.equal(
      isMeaningfulFixtureValue(
        contentValueAtPath(
          byArtifactId(capturedFailedRepair, issue.artifactId).content,
          issue.fieldPath
        )
      ),
      true,
      `captured failed repair must retain ${issue.artifactId}.${issue.fieldPath}`
    );
  }
  assert.deepEqual(capturedSchemaOnlyEvidenceRefs(capturedFailedRepair), [
    ...MAVI_QA_INVALID_EVIDENCE_REFS,
  ]);
  assert.equal(
    validateAiWorkPackCandidateArtifactBoundary(input, capturedFailedRepair).ok,
    false
  );
  const capturedRepairSource = byArtifactId(
    capturedFailedRepair,
    MAVI_QA_PLAYWRIGHT_SOURCE_ID
  ).content;
  assert.equal(capturedRepairSource.component, null);
  assert.equal(capturedRepairSource.screenName, null);
  assert.deepEqual(capturedRepairSource.fields, ["code"]);
  assert.equal(typeof capturedRepairSource.context, "string");

  const apiArtifact = byArtifactId(initial, MAVI_QA_API_CONTRACT_ID);
  assert.deepEqual(
    validateDeclaredCandidateArtifactSampleData({
      id: apiArtifact.id,
      type: apiArtifact.type,
      subtype: apiArtifact.subtype,
      title: apiArtifact.title,
      candidateDescription: apiArtifact.candidateDescription,
      content: apiArtifact.content,
    }).map((issue) => issue.code),
    [DECLARED_SAMPLE_CODE]
  );

  const apiLogical = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: apiArtifact.type,
    content: apiArtifact.content,
  });
  assert.equal(apiLogical.fieldIds.has("berthId"), false);
  assert.equal(apiLogical.schemaOnlyPropertyNames.has("berthId"), true);
  assert.equal(apiLogical.schemaOnlyPropertyNames.has("updatedAt"), true);
  assert.deepEqual(
    resolveCandidateArtifactLogicalEvidenceRef({
      artifactType: apiArtifact.type,
      content: apiArtifact.content,
      fieldId: "berthId",
    }),
    {
      ok: false,
      reason: "semantic_type_mismatch",
      semanticType: "api_schema_property_name_not_observed",
      fieldId: "berthId",
    }
  );

  const logLogical = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "logs",
    content: byArtifactId(initial, MAVI_QA_RUNTIME_LOG_ID).content,
  });
  assert.deepEqual(Array.from(logLogical.fieldIds), [
    "timestamp",
    "level",
    "message",
    "correlationId",
  ]);
  assert.equal(
    logLogical.fieldIds.has("fields"),
    false,
    "generic content.fields[] must not create logical evidence"
  );

  const sourceLogical = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "source_code",
    content: byArtifactId(initial, MAVI_QA_PLAYWRIGHT_SOURCE_ID).content,
  });
  assert.deepEqual(Array.from(sourceLogical.fieldIds), ["code"]);
  assert.equal(sourceLogical.fieldIds.has("component"), false);
  assert.equal(sourceLogical.fieldIds.has("screenName"), false);

  const evaluator = validateAiWorkPackEvaluatorIntegrity(
    input,
    initial,
    boundary.projection
  );
  assert.equal(evaluator.ok, false);
  const invalidEvidenceIssues = evaluator.issues.filter(
    (issue) =>
      issue.code === SEMANTIC_MISMATCH_CODE ||
      issue.code === FIELD_NOT_FOUND_CODE
  );
  assert.equal(
    invalidEvidenceIssues.length,
    4,
    JSON.stringify(evaluator.issues, null, 2)
  );
  assert.deepEqual(
    invalidEvidenceIssues.map((issue) => issue.code),
    Array(4).fill(SEMANTIC_MISMATCH_CODE)
  );
  assert.deepEqual(
    invalidEvidenceIssues.map((issue) =>
      "artifactId" in issue &&
      "fieldId" in issue &&
      "answerSectionId" in issue &&
      "criterionId" in issue
        ? {
            answerSectionId: issue.answerSectionId,
            criterionId: issue.criterionId,
            artifactId: issue.artifactId,
            fieldId: issue.fieldId,
          }
        : null
    ),
    [
      { answerSectionId: "q1", criterionId: "q1r2", artifactId: "art-1", fieldId: "berthId" },
      { answerSectionId: "q2", criterionId: "q2r2", artifactId: "art-1", fieldId: "updatedAt" },
      { answerSectionId: "q3", criterionId: "q3r2", artifactId: "art-1", fieldId: "updatedAt" },
      { answerSectionId: "q4", criterionId: "q4r2", artifactId: "art-1", fieldId: "berthId" },
    ]
  );
}

function assertCanonicalEvidencePreservedAcrossRepair(
  initial: AiWorkPackOutput,
  corrected: AiWorkPackOutput
) {
  assert.deepEqual(
    corrected.artifacts.map(({ id, type, assessmentRole }) => ({
      id,
      type,
      assessmentRole,
    })),
    initial.artifacts.map(({ id, type, assessmentRole }) => ({
      id,
      type,
      assessmentRole,
    }))
  );

  const initialApi = byArtifactId(initial, MAVI_QA_API_CONTRACT_ID);
  const correctedApi = byArtifactId(corrected, MAVI_QA_API_CONTRACT_ID);
  for (const path of [
    "method",
    "path",
    "query",
    "requestSchema",
    "successResponseSchema",
    "errorResponseSchema",
  ] as const) {
    assert.deepEqual(
      correctedApi.content[path],
      initialApi.content[path],
      `repair must preserve art-1 canonical ${path}`
    );
  }

  const initialLogs = byArtifactId(initial, MAVI_QA_RUNTIME_LOG_ID);
  const correctedLogs = byArtifactId(corrected, MAVI_QA_RUNTIME_LOG_ID);
  assert.deepEqual(
    correctedLogs.content.logLines,
    initialLogs.content.logLines,
    "repair must preserve all captured log records"
  );

  const initialSource = byArtifactId(initial, MAVI_QA_PLAYWRIGHT_SOURCE_ID);
  const correctedSource = byArtifactId(corrected, MAVI_QA_PLAYWRIGHT_SOURCE_ID);
  assert.equal(correctedSource.content.language, initialSource.content.language);
  assert.equal(correctedSource.content.code, initialSource.content.code);
  assert.equal(correctedSource.fileName, initialSource.fileName);

  assert.equal(correctedApi.fileName, "berth-assignment-rest-schema.json");
  assert.doesNotMatch(
    [
      correctedApi.subtype,
      correctedApi.title,
      correctedApi.candidateDescription,
      correctedApi.fileName,
    ].join(" "),
    /(?:response|yanıt).*sample|(?:sample|örnek).*yanıt/iu,
    "repaired presentation must not claim absent observed response samples"
  );
}

function assertCorrectedFixtureIsValidAndContained() {
  const { input, initial, corrected } = buildMaviLimanQaP21Fixture();
  assertSameScenarioMeaning(initial, corrected);
  assertCanonicalEvidencePreservedAcrossRepair(initial, corrected);
  assertCorrectedStrictDefaults(corrected);
  assert.deepEqual(capturedSchemaOnlyEvidenceRefs(corrected), []);
  const correctedRubricRefs = rubricEvidenceRefs(corrected);
  for (const reference of MAVI_QA_CORRECTED_EVIDENCE_REFS) {
    assert.ok(
      correctedRubricRefs.some(
        (candidate) =>
          candidate.artifactId === reference.artifactId &&
          candidate.fieldId === reference.fieldId
      ),
      `missing corrected evidence ref ${reference.artifactId}:${reference.fieldId}`
    );
  }

  const initialRunTable = byArtifactId(initial, MAVI_QA_RUN_RESULTS_ID);
  const correctedRunTable = byArtifactId(corrected, MAVI_QA_RUN_RESULTS_ID);
  assert.deepEqual(
    {
      tableName: correctedRunTable.content.tableName,
      columns: correctedRunTable.content.columns,
      rows: correctedRunTable.content.rows,
    },
    {
      tableName: initialRunTable.content.tableName,
      columns: initialRunTable.content.columns,
      rows: initialRunTable.content.rows,
    },
    "the captured canonical run table facts must be preserved byte-for-byte"
  );
  assert.deepEqual(
    corrected.artifacts.map((artifact) =>
      classifyCandidateEvidenceModality(artifact)
    ),
    ["api_trace", "event_log", "source_code", "data_table"]
  );

  const correctedApi = byArtifactId(corrected, MAVI_QA_API_CONTRACT_ID);
  assert.deepEqual(
    validateDeclaredCandidateArtifactSampleData({
      id: correctedApi.id,
      type: correctedApi.type,
      subtype: correctedApi.subtype,
      title: correctedApi.title,
      candidateDescription: correctedApi.candidateDescription,
      content: correctedApi.content,
    }),
    []
  );

  const boundary = validateAiWorkPackCandidateArtifactBoundary(input, corrected);
  assert.equal(boundary.ok, true, JSON.stringify(boundary.issues, null, 2));
  const evaluator = validateAiWorkPackEvaluatorIntegrity(
    input,
    corrected,
    boundary.projection
  );
  assert.equal(evaluator.ok, true, JSON.stringify(evaluator.issues, null, 2));
  for (const ref of MAVI_QA_CORRECTED_EVIDENCE_REFS) {
    assert.ok(
      evaluator.evidenceIndex.artifactsById
        .get(ref.artifactId)
        ?.projectedFieldIds.has(ref.fieldId),
      `${ref.artifactId}:${ref.fieldId} must resolve as typed candidate evidence`
    );
  }

  const evidence = validateAiWorkPackCandidateEvidence(
    input,
    corrected,
    boundary.projection
  );
  assert.equal(evidence.ok, true, JSON.stringify(evidence.issues, null, 2));
  assert.equal(evidence.plan.budgetProfile.profileId, "discriminating");
  assert.equal(evidence.plan.budgetProfile.minimumCoreArtifacts, 4);
  assert.equal(evidence.plan.budgetProfile.maximumCoreArtifacts, 5);
  assert.deepEqual(new Set(evidence.plan.coreArtifactIds), new Set(MAVI_QA_ARTIFACT_IDS));
  assert.deepEqual(evidence.plan.supportingArtifactIds, []);
  assert.deepEqual(evidence.plan.redundantArtifactIds, []);
}

async function assertOneInitialAndOneRepairSucceeds() {
  const { input, initial, corrected } = buildMaviLimanQaP21Fixture();
  const initialApi = byArtifactId(initial, MAVI_QA_API_CONTRACT_ID);
  const initialLogs = byArtifactId(initial, MAVI_QA_RUNTIME_LOG_ID);
  const initialSource = byArtifactId(initial, MAVI_QA_PLAYWRIGHT_SOURCE_ID);
  const initialRuns = byArtifactId(initial, MAVI_QA_RUN_RESULTS_ID);
  const relocationFacts = [
    initialApi.content.context,
    ...initialLogs.content.notes,
    initialLogs.content.context,
    ...initialSource.content.notes,
    initialSource.content.component,
    initialSource.content.screenName,
    initialSource.content.context,
    ...initialRuns.content.notes,
    initialRuns.content.context,
  ].filter(
    (value): value is string =>
      typeof value === "string" && value.trim().length > 0
  );
  const adversarialRepair = structuredClone(corrected);
  adversarialRepair.artifacts = adversarialRepair.artifacts.map((artifact) => {
    if (artifact.id === MAVI_QA_API_CONTRACT_ID) {
      return {
        ...artifact,
        content: {
          ...artifact.content,
          method: "DELETE",
          path: "/provider-rewrote-canonical-api-facts",
          successResponseSchema: "{ providerMutation: true }",
        },
      };
    }
    if (artifact.id === MAVI_QA_RUNTIME_LOG_ID) {
      return {
        ...artifact,
        title: "PROVIDER MUTATED LOG TITLE",
        content: {
          ...artifact.content,
          logLines: [
            ...artifact.content.logLines,
            ...relocationFacts.map((message, index) => ({
              timestamp: null,
              level: "INFO",
              message,
              correlationId: `typed-relocation-${index + 1}`,
            })),
          ],
        },
      };
    }
    if (artifact.id === MAVI_QA_PLAYWRIGHT_SOURCE_ID) {
      return {
        ...artifact,
        title: "PROVIDER MUTATED SOURCE TITLE",
        fileName: "provider-overwrite.ts",
        content: {
          ...artifact.content,
          code: "export const PROVIDER_MUTATED_SOURCE_FACT = true;",
        },
      };
    }
    if (artifact.id === MAVI_QA_RUN_RESULTS_ID) {
      return {
        ...artifact,
        content: {
          ...artifact.content,
          rows: artifact.content.rows.map((row, index) =>
            index === 0 && "cells" in row
              ? {
                  cells: row.cells.map((cell, cellIndex) =>
                    cellIndex === 0
                      ? {
                          ...cell,
                          cellValue: "PROVIDER_MUTATED_OBSERVED_TABLE_FACT",
                        }
                      : cell
                  ),
                }
              : row
          ),
        },
      };
    }
    return artifact;
  });
  adversarialRepair.questions = adversarialRepair.questions.map((question) => ({
    ...question,
    rubricCriteria: question.rubricCriteria.map((criterion) => ({
      ...criterion,
      strongSignal: "PROVIDER MUTATED STRONG SIGNAL",
      weakSignal: "PROVIDER MUTATED WEAK SIGNAL",
      disqualifyingError: "PROVIDER MUTATED DISQUALIFYING SIGNAL",
    })),
  }));
  adversarialRepair.expectedFindings = adversarialRepair.expectedFindings.map(
    (finding) => ({
      ...finding,
      description: "PROVIDER MUTATED EXPECTED FINDING",
    })
  );
  adversarialRepair.hiddenEvaluator = {
    strongSignals: ["PROVIDER MUTATED PACKAGE STRONG SIGNAL"],
    weakSignals: ["PROVIDER MUTATED PACKAGE WEAK SIGNAL"],
    disqualifyingErrors: ["PROVIDER MUTATED PACKAGE DISQUALIFIER"],
  };
  const calls: Array<{
    repairInstructions?: string[];
    repairSourceOutput?: AiWorkPackOutput;
    repairPatchContract?: WorkPackRequestOptions["repairPatchContract"];
    repairFragmentContract?: WorkPackRequestOptions["repairFragmentContract"];
  }> = [];
  const generated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
      WORK_PACK_VALIDATION_MODE: "strict",
    },
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      calls.push({
        repairInstructions: options.repairInstructions,
        repairSourceOutput: options.repairSourceOutput,
        repairPatchContract: options.repairPatchContract,
        repairFragmentContract: options.repairFragmentContract,
      });
      const output =
        calls.length === 1
          ? initial
          : combinedIssueOwnedPatch(options, adversarialRepair);
      return { ok: true as const, output, rawOutput: output };
    },
  });

  assert.equal(calls.length, 2, "one initial generation plus one shared repair");
  assert.equal(calls[0]?.repairInstructions, undefined);
  const canonicalLogicalEvidence = canonicalizeAiWorkPackLogicalEvidence(
    input,
    initial
  );
  assert.deepEqual(
    calls[1]?.repairSourceOutput,
    applyAiWorkPackQuestionEvidenceClosure(
      input,
      canonicalLogicalEvidence.workPack
    ).workPack
  );
  assert.ok(calls[1]?.repairPatchContract);
  assert.ok(calls[1]?.repairFragmentContract);
  const repairPrompt =
    calls[1]?.repairFragmentContract?.repairInstructions.join("\n") ?? "";
  assert.match(repairPrompt, /ARTIFACT_DECLARED_SAMPLE_DATA_MISSING/);
  assert.match(repairPrompt, /EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH/);
  assert.match(repairPrompt, /content\.fields|generic fields/i);

  assert.equal(generated.validation.ok, true, generated.validation.errors.join("; "));
  assert.equal(generated.publicPack.durationMinutes, 45);
  assert.equal(generated.publicPack.answerSections.length, 4);
  assert.ok(generated.publicPack.answerSections.every((section) => section.required));
  assert.deepEqual(
    new Set(generated.publicPack.artifacts.map((artifact) => artifact.id)),
    new Set(MAVI_QA_ARTIFACT_IDS)
  );
  assert.deepEqual(
    Object.fromEntries(
      generated.publicPack.artifacts.map((artifact) => [
        artifact.id,
        artifact.type,
      ])
    ),
    {
      [MAVI_QA_API_CONTRACT_ID]: "api",
      [MAVI_QA_RUNTIME_LOG_ID]: "observability",
      [MAVI_QA_PLAYWRIGHT_SOURCE_ID]: "code",
      [MAVI_QA_RUN_RESULTS_ID]: "data",
    }
  );
  assert.ok(
    generated.publicPack.artifacts.every(
      (artifact) => artifact.evidenceTier === "core"
    )
  );
  const publicArtifactJson = JSON.stringify(generated.publicPack.artifacts);
  assert.doesNotMatch(publicArtifactJson, /PROVIDER_MUTATED/);
  assert.doesNotMatch(publicArtifactJson, /provider-rewrote-canonical-api-facts/);
  assert.match(publicArtifactJson, /\/api\/v1\/operations\/berth-assignment/);
  assert.match(publicArtifactJson, /toContainText/);
  assert.match(publicArtifactJson, /WS connect established/);
  assert.match(publicArtifactJson, /run-41a/);
  assert.deepEqual(
    generated.evaluatorPack.packageGuidance,
    initial.hiddenEvaluator
  );
  const downloadDescriptors = generated.publicPack.artifacts.map((artifact) => {
    assert.equal(artifact.downloadable, true);
    const descriptor = candidateArtifactDownloadDescriptor({
      ...artifact,
      downloadable: true,
      candidateVisible: true,
    });
    assert.ok(descriptor, `${artifact.id} must have a candidate-safe download`);
    return [artifact.id, descriptor] as const;
  });
  assert.deepEqual(
    downloadDescriptors
      .map(([id, descriptor]) => ({
        id,
        fileName: descriptor.fileName,
        formatLabel: descriptor.formatLabel,
      }))
      .sort((left, right) => left.id.localeCompare(right.id)),
    [
      { id: "art-1", fileName: "berth-assignment-rest-schema.json", formatLabel: "JSON" },
      { id: "art-2", fileName: "websocket-event-sequence.jsonl", formatLabel: "JSONL" },
      { id: "art-3", fileName: "berth-assignment.ts", formatLabel: "TypeScript" },
      { id: "art-4", fileName: "run-observation-matrix.csv", formatLabel: "CSV" },
    ]
  );
  const downloadSurface = downloadDescriptors
    .map(([, descriptor]) => descriptor.content)
    .join("\n");
  for (const expected of [
    "/api/v1/operations/berth-assignment",
    "run-41a",
    "B-17",
    "toContainText",
  ]) {
    assert.ok(downloadSurface.includes(expected), `download is missing ${expected}`);
  }
  for (const preserved of relocationFacts) {
    assert.equal(
      downloadSurface.includes(preserved),
      true,
      `download is missing typed-relocated candidate fact: ${preserved}`
    );
  }
  for (const forbidden of [
    "Bu örnekler mevcut gözlemi temsil eder",
    initial.hiddenEvaluator.strongSignals[0],
    initial.expectedFindings[0]?.description ?? "",
  ]) {
    assert.ok(forbidden);
    assert.equal(
      downloadSurface.includes(forbidden),
      false,
      `download leaked rejected/evaluator content: ${forbidden}`
    );
  }

  const compiledRunTable = generated.publicPack.artifacts.find(
    (artifact) => artifact.id === MAVI_QA_RUN_RESULTS_ID
  );
  assert.ok(compiledRunTable);
  assert.match(JSON.stringify(compiledRunTable.content), /run-41a/);
  assert.match(JSON.stringify(compiledRunTable.content), /B-12/);
  assert.match(JSON.stringify(compiledRunTable.content), /stale/);

  const finalValidation = validateScenarioWorkPack(
    generated.publicPack,
    generated.evaluatorPack,
    {
      evaluationApproach: input.evaluationApproach,
      materialContract: input.materialContract,
      trustedEvaluatorSourceLedger: [],
    }
  );
  assert.equal(finalValidation.ok, true, finalValidation.errors.join("; "));
  assert.equal(
    generated.evaluatorPack.version,
    "scenario-work-pack-evaluation-v3"
  );
  const canonicalCorrected = applyAiWorkPackQuestionEvidenceClosure(
    input,
    canonicalizeAiWorkPackLogicalEvidence(input, corrected).workPack
  ).workPack;
  assert.deepEqual(
    generated.evaluatorPack.answerSectionRubric,
    canonicalCorrected.questions.map((question) => ({
      answerSectionId: question.id,
      measuredCapabilityIds: question.measuredCapabilityIds,
      criteria: question.rubricCriteria,
    })),
    "compiled evaluator v3 must preserve every question-specific criterion without a generic fallback"
  );
  assert.deepEqual(
    generated.evaluatorPack.expectedFindings,
    canonicalCorrected.expectedFindings
  );
  assert.ok(
    generated.evaluatorPack.answerSectionRubric.every((section) =>
      section.criteria.every((criterion) =>
        criterion.evidenceRefs.every((reference) =>
          generated.publicPack.artifacts.some(
            (artifact) =>
              artifact.id === reference.artifactId &&
              artifact.evidenceTier === "core"
          )
        )
      )
    ),
    "every exact evaluator criterion must depend only on core candidate evidence"
  );

  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(generated.generationMetadata.repairApplied, true);
  assert.equal(
    generated.generationMetadata.repairType,
    "CONSTRAINED_SHARED_ISSUE_OWNED_PATCH"
  );
  assert.equal(
    generated.generationMetadata.candidateArtifactPolicyVersion,
    "candidate-artifact-policy-v2"
  );
  assert.equal(
    generated.generationMetadata.candidateArtifactEvidenceContractVersion,
    "candidate-artifact-evidence-contract-v3"
  );
  assert.equal(generated.generationMetadata.evidenceBudgetProfile, "discriminating");
  assert.equal(generated.generationMetadata.initialCandidateArtifactCount, 4);
  assert.equal(generated.generationMetadata.finalCandidateArtifactCount, 4);
  assert.equal(generated.generationMetadata.actualCoreArtifactCount, 4);
  assert.equal(generated.generationMetadata.actualSupportingArtifactCount, 0);
  assert.equal(generated.generationMetadata.exactDuplicateCount, 0);
  assert.equal(generated.generationMetadata.semanticRedundancyCount, 0);
  assert.equal(generated.generationMetadata.redundantArtifactCount, 0);
  assert.equal(generated.generationMetadata.generatedSourceCodeArtifactCount, 1);
  assert.equal(
    generated.generationMetadata.generatedRequiredQuestionReferenceCount,
    4
  );
}

async function assertRepeatedInvalidRepairFailsClosedAtTwoCalls() {
  const { input, initial, capturedFailedRepair } =
    buildMaviLimanQaP21Fixture();
  let calls = 0;
  let observedError: unknown;
  try {
    await generateScenarioDataPack({
      input,
      env: {
        AI_SCENARIO_PROVIDER: "openai",
        OPENAI_API_KEY: "test-key",
        WORK_PACK_VALIDATION_MODE: "strict",
      },
      cacheEnabled: false,
      requestWorkPack: async () => {
        calls += 1;
        const output = calls === 1 ? initial : capturedFailedRepair;
        return { ok: true as const, output, rawOutput: output };
      },
    });
  } catch (error) {
    observedError = error;
  }

  assert.equal(calls, 2, "invalid repair must not trigger a third provider call");
  assert.equal(isScenarioWorkPackGenerationFailedError(observedError), true);
  if (!isScenarioWorkPackGenerationFailedError(observedError)) {
    throw observedError;
  }
  assert.equal(observedError.phase, "validation");
  assert.equal(observedError.retryable, false);
  assert.equal(observedError.attempts, 2);
  assert.match(
    observedError.reasons.join("\n"),
    /REPAIR_PATCH_REFERENCE_NOT_ALLOWED/
  );
  assert.match(
    observedError.reasons.join("\n"),
    /unissued root field/
  );
  assert.equal("caseHash" in observedError, false);
  assert.equal("packHash" in observedError, false);
  assert.doesNotMatch(JSON.stringify(observedError), /"(?:caseHash|packHash)"/);
}

async function main() {
  assertContractVersions();
  assertAuthoritativeP2Budget();
  assertPromptUsesAuthoritativeContractViews();
  assertInitialLiveFailureAndTypedEvidenceSemantics();
  assertCorrectedFixtureIsValidAndContained();
  await assertRepeatedInvalidRepairFailsClosedAtTwoCalls();
  await assertOneInitialAndOneRepairSucceeds();
  console.log("MaviLiman QA P2.1 candidate evidence regression tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
