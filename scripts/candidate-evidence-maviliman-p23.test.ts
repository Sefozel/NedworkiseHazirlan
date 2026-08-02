import assert from "node:assert/strict";

import { buildCandidateScenarioWorkPackDto } from "../lib/candidate-scenario-package";
import {
  CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
} from "../lib/candidate-artifact-content-contract";
import {
  LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
} from "../lib/logical-evidence-identifier-contract";
import { QUESTION_EVIDENCE_CLOSURE_VERSION } from "../lib/question-evidence-closure";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  LogicalEvidenceIdentifierValidationError,
  ScenarioWorkPackGenerationFailedError,
  applyAiWorkPackQuestionEvidenceClosure,
  buildAiWorkPackPrompt,
  buildAiWorkPackRepairPatchContract,
  buildAiWorkPackRepairPatchPrompt,
  canonicalizeAiWorkPackLogicalEvidence,
  compileAiWorkPackOutput,
  generateScenarioDataPack,
  resolveCandidateEvidenceBudgetForWorkPack,
  resolveScenarioWorkPackContractVersions,
  validateAiWorkPackCandidateArtifactBoundary,
  validateAiWorkPackCandidateEvidence,
  validateAiWorkPackEvaluatorIntegrity,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import {
  WORK_PACK_REPAIR_PATCH_VERSION,
  applyWorkPackRepairPatch,
  buildWorkPackRepairPatchJsonSchema,
} from "../lib/work-pack-repair-patch";
import capturedInitialJson from "./fixtures/candidate-evidence-maviliman-p23-initial.json";
import capturedInputJson from "./fixtures/candidate-evidence-maviliman-p23-input.json";
import capturedOldRepairJson from "./fixtures/candidate-evidence-maviliman-p23-old-repair.json";
import capturedRepairPatchJson from "./fixtures/candidate-evidence-maviliman-p23-repair-patch.json";

const ART_4_FIELD_IDS = [
  "run_id",
  "environment",
  "api_dock",
  "ws_dock",
  "ui_dock",
  "result",
] as const;
const ALL_ARTIFACT_IDS = ["art_1", "art_2", "art_3", "art_4", "art_5"];
const PLACEHOLDER_REF = {
  artifactId: "art_4",
  fieldId: "$visibleColumnId",
} as const;
const FINAL_Q1_C1_REFS = [
  { artifactId: "art_2", fieldId: "message" },
  { artifactId: "art_4", fieldId: "ui_dock" },
  { artifactId: "art_4", fieldId: "result" },
] as const;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function fixture() {
  return {
    input: clone(capturedInputJson) as unknown as ScenarioDataPackBuildInput,
    initial: clone(capturedInitialJson) as unknown as AiWorkPackOutput,
    oldRepair: clone(capturedOldRepairJson) as unknown as AiWorkPackOutput,
    repairPatch: clone(capturedRepairPatchJson),
  };
}

function artifact(output: AiWorkPackOutput, id: string) {
  const found = output.artifacts.find((candidate) => candidate.id === id);
  assert.ok(found, `missing fixture artifact ${id}`);
  return found;
}

function criterion(output: AiWorkPackOutput, questionId: string, criterionId: string) {
  const question = output.questions.find((candidate) => candidate.id === questionId);
  assert.ok(question, `missing fixture question ${questionId}`);
  const found = question.rubricCriteria.find(
    (candidate) => candidate.id === criterionId
  );
  assert.ok(found, `missing fixture criterion ${criterionId}`);
  return found;
}

function evaluatorIssueTuple(issue: ReturnType<typeof validateAiWorkPackEvaluatorIntegrity>["issues"][number]) {
  return [
    issue.code,
    "answerSectionId" in issue ? issue.answerSectionId ?? null : null,
    "criterionId" in issue ? issue.criterionId ?? null : null,
    "artifactId" in issue ? issue.artifactId ?? null : null,
    "fieldId" in issue ? issue.fieldId ?? null : null,
  ];
}

function assertExactCapturedFailureAndCanonicalDefaults() {
  const { input, initial, oldRepair } = fixture();
  assert.equal(initial.durationMinutes, 45);
  assert.equal(initial.artifacts.length, 5);
  assert.deepEqual(artifact(initial, "art_4").referencedFieldIds, [
    "$visibleColumnId",
  ]);
  assert.deepEqual(
    criterion(initial, "q_1", "q1_c1").evidenceRefs,
    [{ artifactId: "art_2", fieldId: "message" }, PLACEHOLDER_REF]
  );

  const initialArt5 = artifact(initial, "art_5").content;
  assert.equal(initialArt5.device, "desktop");
  assert.equal(initialArt5.screenName, "Shipment summary panel");
  assert.equal(
    initialArt5.context,
    "Rıhtım değişikliği yapıldıktan sonra özet panelde görülen durumlar"
  );

  const budget = resolveCandidateEvidenceBudgetForWorkPack(input);
  assert.equal(budget.profileId, "discriminating");
  assert.equal(budget.targetCoreArtifacts, 5);
  assert.equal(budget.maximumCandidateVisibleArtifacts, 5);

  const boundary = validateAiWorkPackCandidateArtifactBoundary(input, initial);
  assert.equal(boundary.ok, false);
  assert.deepEqual(
    boundary.issues.map((issue) => [
      issue.code,
      issue.artifactId,
      issue.fieldPath,
    ]),
    ["device", "screenName", "context"].map((fieldPath) => [
      "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
      "art_5",
      fieldPath,
    ])
  );

  const evaluator = validateAiWorkPackEvaluatorIntegrity(
    input,
    initial,
    boundary.projection
  );
  assert.equal(evaluator.ok, false);
  assert.deepEqual(evaluator.issues.map(evaluatorIssueTuple), [
    [
      "EVALUATOR_EVIDENCE_PLACEHOLDER_ID",
      "q_1",
      "q1_c1",
      "art_4",
      "$visibleColumnId",
    ],
    [
      "EVALUATOR_EVIDENCE_NOT_REFERENCED_BY_QUESTION",
      "q_3",
      "q3_c3",
      "art_4",
      "environment",
    ],
    [
      "EVALUATOR_EVIDENCE_NOT_REFERENCED_BY_QUESTION",
      "q_3",
      "q3_c3",
      "art_4",
      "result",
    ],
  ]);
  assert.throws(
    () => compileAiWorkPackOutput(input, initial),
    LogicalEvidenceIdentifierValidationError
  );

  const canonical = canonicalizeAiWorkPackLogicalEvidence(input, initial);
  assert.equal(canonical.ok, false);
  assert.equal(canonical.placeholderIdentifierCount, 2);
  assert.equal(canonical.deterministicIdentifierReplacementCount, 0);
  assert.equal(canonical.stateCardDefaultedPathCount, 3);
  assert.equal(canonical.unresolvedConcreteIdentifierIssueCount, 1);
  assert.deepEqual(canonical.placeholderIdentifierPaths, [
    "artifacts.3.referencedFieldIds.0",
    "questions.0.rubricCriteria.0.evidenceRefs.1.fieldId",
  ]);
  assert.deepEqual(
    canonical.issues.map((issue) => [issue.code, issue.severity]),
    [
      ["ARTIFACT_REFERENCED_FIELD_PLACEHOLDER", "canonicalized"],
      ["EVALUATOR_EVIDENCE_PLACEHOLDER_ID", "unresolved"],
    ]
  );
  assert.deepEqual(
    artifact(canonical.workPack, "art_4").referencedFieldIds,
    ART_4_FIELD_IDS
  );
  assert.deepEqual(
    criterion(canonical.workPack, "q_1", "q1_c1").evidenceRefs,
    [{ artifactId: "art_2", fieldId: "message" }, PLACEHOLDER_REF],
    "an ambiguous six-column placeholder must not be guessed"
  );
  const canonicalArt5Artifact = artifact(canonical.workPack, "art_5");
  const canonicalArt5 = canonicalArt5Artifact.content;
  assert.equal(canonicalArt5.device, null);
  assert.equal(canonicalArt5.screenName, null);
  assert.equal(canonicalArt5.context, null);
  assert.match(canonicalArt5Artifact.candidateDescription, /desktop/);
  assert.match(
    canonicalArt5Artifact.candidateDescription,
    /Shipment summary panel/
  );
  assert.match(
    canonicalArt5Artifact.candidateDescription,
    /Rıhtım değişikliği yapıldıktan sonra/
  );

  assert.notDeepEqual(oldRepair.candidateBrief, initial.candidateBrief);
  assert.notDeepEqual(oldRepair.questions, initial.questions);
  assert.deepEqual(artifact(oldRepair, "art_4").referencedFieldIds, [
    "$visibleColumnId",
  ]);
  assert.deepEqual(
    criterion(oldRepair, "q_1", "q1_c1").evidenceRefs,
    [{ artifactId: "art_2", fieldId: "message" }, PLACEHOLDER_REF],
    "the captured full-pack repair must reproduce the sticky invalid pointer"
  );
  const oldRepairArt5 = artifact(oldRepair, "art_5").content;
  assert.equal(oldRepairArt5.device, null);
  assert.equal(oldRepairArt5.screenName, null);
  assert.equal(oldRepairArt5.context, null);

  return canonical;
}

function assertConstrainedContractPromptSchemaAndMerge(
  canonical: ReturnType<typeof canonicalizeAiWorkPackLogicalEvidence>
) {
  const { repairPatch } = fixture();
  const contract = buildAiWorkPackRepairPatchContract({
    output: canonical.workPack,
    logicalEvidenceCanonicalization: canonical,
  });
  assert.ok(contract);
  assert.equal(contract.version, WORK_PACK_REPAIR_PATCH_VERSION);
  assert.equal(contract.evaluatorEvidenceReplacements.length, 1);
  assert.equal(contract.expectedFindingEvidenceReplacements.length, 0);
  const issued = contract.evaluatorEvidenceReplacements[0];
  assert.equal(issued.questionId, "q_1");
  assert.equal(issued.criterionId, "q1_c1");
  assert.equal(issued.oldRefKey, "art_4:$visibleColumnId");
  assert.deepEqual(
    issued.allowedReplacementRefKeys.filter((key) => key.startsWith("art_4:")),
    ART_4_FIELD_IDS.map((fieldId) => `art_4:${fieldId}`)
  );
  assert.equal(issued.allowedReplacementRefKeys.length, 6);
  assert.equal(
    issued.allowedReplacementRefKeys.includes("art_4:$visibleColumnId"),
    false
  );
  assert.equal(
    issued.allowedReplacementRefKeys.includes("art_4:not_a_column"),
    false
  );

  const prompt = buildAiWorkPackRepairPatchPrompt(canonical.workPack, contract);
  assert.deepEqual(prompt.map((message) => message.role), ["system", "user"]);
  const patchPayload = JSON.parse(prompt[1].content) as Record<string, unknown>;
  assert.deepEqual(Object.keys(patchPayload).sort(), [
    "evaluatorEvidenceIssues",
    "expectedFindingEvidenceIssues",
    "rules",
    "task",
    "version",
  ]);
  for (const forbiddenKey of [
    "artifacts",
    "candidateBrief",
    "durationMinutes",
    "previousWorkPackForBoundedRepair",
    "questions",
  ]) {
    assert.equal(forbiddenKey in patchPayload, false);
  }

  type RepairSchemaView = {
    additionalProperties: boolean;
    properties: {
      evaluatorEvidenceReplacements: {
        minItems: number;
        maxItems: number;
        items: {
          additionalProperties: boolean;
          properties: {
            replacementRefKeys: { items: { enum: string[] } };
          };
        };
      };
    };
  };
  const schema = buildWorkPackRepairPatchJsonSchema(
    contract
  ) as RepairSchemaView;
  const evaluatorSchema = schema.properties.evaluatorEvidenceReplacements;
  const replacementEnum =
    evaluatorSchema.items.properties.replacementRefKeys.items.enum;
  assert.equal(schema.additionalProperties, false);
  assert.equal(evaluatorSchema.minItems, 1);
  assert.equal(evaluatorSchema.maxItems, 1);
  assert.equal(evaluatorSchema.items.additionalProperties, false);
  assert.deepEqual(replacementEnum, issued.allowedReplacementRefKeys);
  assert.equal(replacementEnum.includes("art_4:$visibleColumnId"), false);
  assert.equal(replacementEnum.includes("art_4:not_a_column"), false);

  const candidateBriefBefore = JSON.stringify(canonical.workPack.candidateBrief);
  const artifactsBefore = JSON.stringify(canonical.workPack.artifacts);
  const unaffectedQuestionsBefore = JSON.stringify(
    canonical.workPack.questions.slice(1)
  );
  const applied = applyWorkPackRepairPatch({
    workPack: canonical.workPack,
    contract,
    patch: repairPatch,
  });
  if (!applied.ok) throw new Error(applied.safeMessage);
  assert.equal(applied.ok, true);
  assert.equal(applied.appliedReplacementCount, 1);
  assert.equal(applied.changedReferenceOwnerCount, 1);
  assert.deepEqual(
    criterion(applied.workPack, "q_1", "q1_c1").evidenceRefs,
    FINAL_Q1_C1_REFS
  );
  assert.equal(JSON.stringify(applied.workPack.candidateBrief), candidateBriefBefore);
  assert.equal(JSON.stringify(applied.workPack.artifacts), artifactsBefore);
  assert.equal(
    JSON.stringify(applied.workPack.questions.slice(1)),
    unaffectedQuestionsBefore
  );
  assert.equal(applied.workPack.durationMinutes, 45);
  assert.equal(JSON.stringify(applied.workPack).includes("$visibleColumnId"), false);

  return { contract, workPack: applied.workPack };
}

function assertClosedEvidencePlanEvaluatorCompileAndDto(
  patched: AiWorkPackOutput,
  contract: NonNullable<ReturnType<typeof buildAiWorkPackRepairPatchContract>>
) {
  const { input, repairPatch } = fixture();
  const canonical = canonicalizeAiWorkPackLogicalEvidence(input, patched);
  assert.equal(canonical.ok, true, JSON.stringify(canonical.issues, null, 2));
  assert.equal(canonical.placeholderIdentifierCount, 0);
  assert.equal(canonical.deterministicIdentifierReplacementCount, 0);
  assert.equal(canonical.unresolvedConcreteIdentifierIssueCount, 0);
  const secondCanonical = canonicalizeAiWorkPackLogicalEvidence(
    input,
    canonical.workPack
  );
  assert.equal(secondCanonical.ok, true);
  assert.equal(
    JSON.stringify(secondCanonical.workPack),
    JSON.stringify(canonical.workPack),
    "logical evidence canonicalization must be idempotent"
  );

  const boundary = validateAiWorkPackCandidateArtifactBoundary(
    input,
    canonical.workPack
  );
  assert.equal(boundary.ok, true, JSON.stringify(boundary.issues, null, 2));
  const closure = applyAiWorkPackQuestionEvidenceClosure(
    input,
    canonical.workPack,
    boundary.projection,
    boundary.issues
  );
  assert.equal(closure.version, QUESTION_EVIDENCE_CLOSURE_VERSION);
  assert.equal(closure.applied, true);
  assert.deepEqual(closure.additions, [
    {
      questionId: "q_3",
      artifactId: "art_4",
      source: "rubric_evidence_ref",
      criterionIds: ["q3_c3"],
      fieldIds: ["environment", "result"],
    },
  ]);
  const q3 = closure.workPack.questions.find((question) => question.id === "q_3");
  assert.ok(q3);
  assert.equal(q3.referencedArtifactIds.includes("art_4"), true);

  const closedBoundary = validateAiWorkPackCandidateArtifactBoundary(
    input,
    closure.workPack
  );
  assert.equal(closedBoundary.ok, true);
  const p2 = validateAiWorkPackCandidateEvidence(
    input,
    closure.workPack,
    closedBoundary.projection
  );
  assert.equal(p2.ok, true, JSON.stringify(p2.issues, null, 2));
  assert.deepEqual(p2.plan.coreArtifactIds, [
    "art_4",
    "art_1",
    "art_2",
    "art_3",
    "art_5",
  ]);
  assert.deepEqual(p2.plan.supportingArtifactIds, []);
  assert.deepEqual(p2.plan.redundantArtifactIds, []);
  assert.deepEqual(
    new Set(p2.plan.coreArtifactIds),
    new Set(ALL_ARTIFACT_IDS),
    "the authoritative planner currently proves five core artifacts"
  );
  const evaluator = validateAiWorkPackEvaluatorIntegrity(
    input,
    closure.workPack,
    closedBoundary.projection
  );
  assert.equal(evaluator.ok, true, JSON.stringify(evaluator.issues, null, 2));

  const compiledA = compileAiWorkPackOutput(input, patched);
  const compiledB = compileAiWorkPackOutput(input, patched);
  assert.equal(compiledA.validation.ok, true);
  assert.equal(compiledA.publicPack.caseHash, compiledB.publicPack.caseHash);
  assert.equal(compiledA.publicPack.packHash, compiledB.publicPack.packHash);
  assert.equal(compiledA.publicPack.durationMinutes, 45);
  assert.equal(compiledA.publicPack.artifacts.length, 5);
  assert.equal(
    compiledA.publicPack.artifacts.every(
      (candidate) => candidate.evidenceTier === "core"
    ),
    true
  );
  assert.equal(
    compiledA.publicPack.answerSections
      .find((section) => section.id === "q_3")
      ?.relevantArtifactIds.includes("art_4"),
    true
  );
  assert.equal(
    JSON.stringify(compiledA.publicPack).includes("$visibleColumnId"),
    false
  );
  assert.equal(
    JSON.stringify(compiledA.evaluatorPack).includes("$visibleColumnId"),
    false
  );

  const reorderedPatch = clone(repairPatch) as {
    evaluatorEvidenceReplacements: Array<{ replacementRefKeys: string[] }>;
  };
  reorderedPatch.evaluatorEvidenceReplacements[0].replacementRefKeys.reverse();
  const source = canonicalizeAiWorkPackLogicalEvidence(
    input,
    fixture().initial
  ).workPack;
  const reorderedApplied = applyWorkPackRepairPatch({
    workPack: source,
    contract,
    patch: reorderedPatch,
  });
  if (!reorderedApplied.ok) throw new Error(reorderedApplied.safeMessage);
  assert.equal(reorderedApplied.ok, true);
  assert.equal(JSON.stringify(reorderedApplied.workPack), JSON.stringify(patched));
  const reorderedCompiled = compileAiWorkPackOutput(
    input,
    reorderedApplied.workPack
  );
  assert.equal(reorderedCompiled.publicPack.caseHash, compiledA.publicPack.caseHash);
  assert.equal(reorderedCompiled.publicPack.packHash, compiledA.publicPack.packHash);

  const dto = buildCandidateScenarioWorkPackDto(compiledA.publicPack, {
    evaluationApproach: input.evaluationApproach,
    selectedScenarioSnapshot: input.selectedScenarioSnapshot,
    candidateTask: input.candidateTask,
    scenarioType: input.scenarioType,
  });
  const dtoArt4 = dto.artifacts.find((candidate) => candidate.id === "art_4");
  assert.ok(dtoArt4);
  const dtoTable = dtoArt4.content as {
    columns: Array<{ name: string }>;
  };
  assert.deepEqual(
    dtoTable.columns.map((column) => column.name),
    ART_4_FIELD_IDS
  );
  assert.equal(
    dto.answerSections
      .find((section) => section.id === "q_3")
      ?.relevantArtifactIds.includes("art_4"),
    true
  );
  const serializedDto = JSON.stringify(dto);
  for (const forbidden of [
    "$visibleColumnId",
    "rubricCriteria",
    "expectedFindings",
    "hiddenEvaluator",
    "repairPatchContract",
    "placeholderIdentifierCount",
    "logicalEvidenceIdentifierContractVersion",
    "constrainedRepairChoiceCount",
  ]) {
    assert.equal(
      serializedDto.includes(forbidden),
      false,
      `candidate DTO leaked ${forbidden}`
    );
  }

  return compiledA;
}

function assertPromptAndVersions() {
  const { input } = fixture();
  assert.equal(AI_SCENARIO_WORK_PACK_PROMPT_VERSION, "ai-scenario-work-pack-v11");
  assert.equal(AI_SCENARIO_WORK_PACK_SCHEMA_VERSION, "ai-scenario-work-pack-schema-v6");
  assert.equal(AI_ARTIFACT_GENERATOR_VERSION, "ai-artifact-generator-v12");
  assert.equal(
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    "candidate-artifact-evidence-contract-v3"
  );
  assert.equal(
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
    "logical-evidence-identifier-contract-v1"
  );
  assert.equal(WORK_PACK_REPAIR_PATCH_VERSION, "work-pack-repair-patch-v1");
  const versions = resolveScenarioWorkPackContractVersions();
  assert.equal(versions.promptVersion, AI_SCENARIO_WORK_PACK_PROMPT_VERSION);
  assert.equal(versions.schemaVersion, AI_SCENARIO_WORK_PACK_SCHEMA_VERSION);
  assert.equal(versions.compilerVersion, AI_ARTIFACT_GENERATOR_VERSION);
  assert.equal(
    versions.candidateArtifactEvidenceContractVersion,
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION
  );
  assert.equal(
    versions.logicalEvidenceIdentifierContractVersion,
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
  );
  assert.equal(versions.workPackRepairPatchVersion, WORK_PACK_REPAIR_PATCH_VERSION);

  const userPrompt = buildAiWorkPackPrompt(input).find(
    (message) => message.role === "user"
  );
  assert.ok(userPrompt);
  const payload = JSON.parse(userPrompt.content) as {
    outputRules?: unknown;
    candidateArtifactContentContracts?: Array<{
      artifactTypes?: string[];
      logicalEvidenceFields?: unknown[];
      dynamicLogicalEvidenceRule?: string | null;
    }>;
  };
  const rules = Array.isArray(payload.outputRules)
    ? payload.outputRules.join("\n")
    : "";
  assert.match(rules, /Never output placeholder, sentinel or template logical evidence IDs/);
  assert.match(rules, /must exactly equal an actual content\.columns\[\]\.id/);
  assert.match(rules, /do not use \$visibleColumnId, \$fieldId, \$columnId, TODO/);
  assert.match(rules, /When evidence needs several table columns, list each concrete column ID separately/);
  assert.match(rules, /flow_map uses steps and edges \(not flowSteps\/flowEdges\)/);
  const tableContract = payload.candidateArtifactContentContracts?.find(
    (candidate) => candidate.artifactTypes?.includes("data_table")
  );
  assert.ok(tableContract);
  assert.deepEqual(tableContract.logicalEvidenceFields, []);
  assert.match(
    tableContract.dynamicLogicalEvidenceRule ?? "",
    /actual columns\[\]\.id value/
  );
  assert.doesNotMatch(
    tableContract.dynamicLogicalEvidenceRule ?? "",
    /\$visibleColumnId/
  );
}

async function assertOneGenerationAndOneConstrainedPatch(
  expectedCaseHash: string,
  expectedPackHash: string
) {
  const { input, initial, repairPatch } = fixture();
  let generationCalls = 0;
  let constrainedPatchCalls = 0;
  let fullPackRepairCalls = 0;
  const generated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "p23-fixture-key",
      WORK_PACK_VALIDATION_MODE: "strict",
      ENABLE_AI_DEBUG_PAYLOADS: "false",
    },
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      assert.equal(options.promptVersion, AI_SCENARIO_WORK_PACK_PROMPT_VERSION);
      assert.equal(options.schemaVersion, AI_SCENARIO_WORK_PACK_SCHEMA_VERSION);
      if (!options.repairSourceOutput) {
        generationCalls += 1;
        assert.equal(options.repairPatchContract, undefined);
        assert.equal(options.repairInstructions, undefined);
        return { ok: true as const, output: initial, rawOutput: initial };
      }

      if (options.repairPatchContract) {
        constrainedPatchCalls += 1;
        assert.equal(options.repairInstructions, undefined);
        assert.deepEqual(
          artifact(options.repairSourceOutput, "art_4").referencedFieldIds,
          ART_4_FIELD_IDS
        );
        const art5 = artifact(options.repairSourceOutput, "art_5").content;
        assert.equal(art5.device, null);
        assert.equal(art5.screenName, null);
        assert.equal(art5.context, null);
        assert.equal(
          options.repairPatchContract.evaluatorEvidenceReplacements[0].oldRefKey,
          "art_4:$visibleColumnId"
        );
        return {
          ok: true as const,
          output: repairPatch,
          rawOutput: repairPatch,
        };
      }

      fullPackRepairCalls += 1;
      return { ok: true as const, output: initial, rawOutput: initial };
    },
  });

  assert.equal(generationCalls, 1);
  assert.equal(constrainedPatchCalls, 1);
  assert.equal(fullPackRepairCalls, 0);
  assert.equal(generated.validation.ok, true, generated.validation.errors.join("; "));
  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(generated.generationMetadata.repairApplied, true);
  assert.equal(
    generated.generationMetadata.repairType,
    "CONSTRAINED_EVALUATOR_EVIDENCE_PATCH"
  );
  assert.equal(generated.generationMetadata.placeholderIdentifierCount, 2);
  assert.equal(generated.generationMetadata.deterministicIdentifierReplacementCount, 0);
  assert.equal(generated.generationMetadata.constrainedRepairChoiceCount, 6);
  assert.equal(generated.generationMetadata.unresolvedConcreteIdentifierIssueCount, 0);
  assert.equal(generated.generationMetadata.repairPatchApplied, true);
  assert.equal(generated.generationMetadata.repairPatchNoProgress, false);
  assert.equal(generated.generationMetadata.actualCoreArtifactCount, 5);
  assert.equal(generated.generationMetadata.actualSupportingArtifactCount, 0);
  assert.equal(generated.publicPack.caseHash, expectedCaseHash);
  assert.equal(generated.publicPack.packHash, expectedPackHash);
  assert.equal(generated.publicPack.durationMinutes, 45);
  assert.equal(generated.publicPack.artifacts.length, 5);
  assert.equal(
    generated.publicPack.answerSections
      .find((section) => section.id === "q_3")
      ?.relevantArtifactIds.includes("art_4"),
    true
  );
  const q1Rubric = generated.evaluatorPack.answerSectionRubric.find(
    (section) => section.answerSectionId === "q_1"
  );
  assert.ok(q1Rubric);
  const q1c1 = q1Rubric.criteria.find((candidate) => candidate.id === "q1_c1");
  assert.ok(q1c1);
  assert.deepEqual(q1c1.evidenceRefs, FINAL_Q1_C1_REFS);
  assert.equal(JSON.stringify(generated.publicPack).includes("$visibleColumnId"), false);
  assert.equal(JSON.stringify(generated.evaluatorPack).includes("$visibleColumnId"), false);
}

async function assertMixedUnsafeRepairFailsClosedWithoutFullPack() {
  const { input, initial, repairPatch } = fixture();
  artifact(initial, "art_5").content.problems = [
    "Provider-authored interpreted problem that requires semantic relocation.",
  ];
  let generationCalls = 0;
  let constrainedPatchCalls = 0;
  let fullPackRepairCalls = 0;

  await assert.rejects(
    generateScenarioDataPack({
      input,
      env: {
        AI_SCENARIO_PROVIDER: "openai",
        OPENAI_API_KEY: "p23-mixed-fail-closed-key",
        WORK_PACK_VALIDATION_MODE: "strict",
        ENABLE_AI_DEBUG_PAYLOADS: "false",
      },
      cacheEnabled: false,
      requestWorkPack: async (options) => {
        if (!options.repairSourceOutput) {
          generationCalls += 1;
          return { ok: true as const, output: initial, rawOutput: initial };
        }
        if (options.repairPatchContract) {
          constrainedPatchCalls += 1;
          assert.equal(options.repairInstructions, undefined);
          assert.equal(
            options.repairPatchContract.evaluatorEvidenceReplacements[0]
              ?.oldRefKey,
            "art_4:$visibleColumnId"
          );
          return {
            ok: true as const,
            output: {
              ...repairPatch,
              candidateBrief: initial.candidateBrief,
            },
            rawOutput: repairPatch,
          };
        }
        fullPackRepairCalls += 1;
        return { ok: true as const, output: initial, rawOutput: initial };
      },
    }),
    (error: unknown) =>
      error instanceof ScenarioWorkPackGenerationFailedError &&
      error.phase === "validation" &&
      error.retryable === false
  );
  assert.equal(generationCalls, 1);
  assert.equal(constrainedPatchCalls, 1);
  assert.equal(fullPackRepairCalls, 0);
}

async function main() {
  assertPromptAndVersions();
  const canonical = assertExactCapturedFailureAndCanonicalDefaults();
  const { contract, workPack } =
    assertConstrainedContractPromptSchemaAndMerge(canonical);
  const compiled = assertClosedEvidencePlanEvaluatorCompileAndDto(
    workPack,
    contract
  );
  await assertOneGenerationAndOneConstrainedPatch(
    compiled.publicPack.caseHash,
    compiled.publicPack.packHash
  );
  await assertMixedUnsafeRepairFailsClosedWithoutFullPack();
  console.log("MaviLiman P2.3 concrete logical evidence regression passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
