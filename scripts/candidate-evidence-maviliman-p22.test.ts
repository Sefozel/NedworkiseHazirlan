import assert from "node:assert/strict";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  applyAiWorkPackQuestionEvidenceClosure,
  buildAiWorkPackPrompt,
  compileAiWorkPackOutput,
  generateScenarioDataPack,
  resolveScenarioWorkPackContractVersions,
  validateAiWorkPackCandidateArtifactBoundary,
  validateAiWorkPackCandidateEvidence,
  validateAiWorkPackEvaluatorIntegrity,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import { CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION } from "../lib/candidate-artifact-content-contract";
import { LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION } from "../lib/logical-evidence-identifier-contract";
import { QUESTION_EVIDENCE_CLOSURE_VERSION } from "../lib/question-evidence-closure";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "../lib/work-pack-repair-patch";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import capturedInitialJson from "./fixtures/candidate-evidence-maviliman-p22-initial.json";
import capturedInputJson from "./fixtures/candidate-evidence-maviliman-p22-input.json";
import capturedRepairJson from "./fixtures/candidate-evidence-maviliman-p22-repair.json";

const ALL_ARTIFACT_IDS = ["art_1", "art_2", "art_3", "art_4"];

const EXPECTED_MEMBERSHIP_ISSUES = [
  ["q1", "q1_r3", "art_3", "method"],
  ["q1", "q1_r3", "art_3", "path"],
  ["q2", "q2_r2", "art_2", "code"],
  ["q3", "q3_r3", "art_1", "message"],
  ["q4", "q4_r3", "art_3", "successResponseSchema"],
] as const;

const EXPECTED_ADDITIONS = [
  {
    questionId: "q1",
    artifactId: "art_3",
    criterionIds: ["q1_r3"],
    fieldIds: ["method", "path"],
    source: "rubric_evidence_ref",
  },
  {
    questionId: "q2",
    artifactId: "art_2",
    criterionIds: ["q2_r2"],
    fieldIds: ["code"],
    source: "rubric_evidence_ref",
  },
  {
    questionId: "q3",
    artifactId: "art_1",
    criterionIds: ["q3_r3"],
    fieldIds: ["message"],
    source: "rubric_evidence_ref",
  },
  {
    questionId: "q4",
    artifactId: "art_3",
    criterionIds: ["q4_r3"],
    fieldIds: ["successResponseSchema"],
    source: "rubric_evidence_ref",
  },
] as const;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function fixture() {
  return {
    input: clone(capturedInputJson) as unknown as ScenarioDataPackBuildInput,
    initial: clone(capturedInitialJson) as unknown as AiWorkPackOutput,
    repair: clone(capturedRepairJson) as unknown as AiWorkPackOutput,
  };
}

function assertJsonByteDeepEqual(
  actual: unknown,
  expected: unknown,
  message: string
) {
  assert.equal(JSON.stringify(actual), JSON.stringify(expected), message);
}

function rubricRefs(output: AiWorkPackOutput) {
  return output.questions.map((question) => ({
    questionId: question.id,
    criteria: question.rubricCriteria.map((criterion) => ({
      criterionId: criterion.id,
      evidenceRefs: criterion.evidenceRefs,
    })),
  }));
}

function assertCapturedRepairChangedOnlyCandidateBrief() {
  const { initial, repair } = fixture();
  const differingTopLevelKeys = Object.keys(initial).filter(
    (key) =>
      JSON.stringify(initial[key as keyof AiWorkPackOutput]) !==
      JSON.stringify(repair[key as keyof AiWorkPackOutput])
  );
  assert.deepEqual(differingTopLevelKeys, ["candidateBrief"]);
  assert.notEqual(repair.candidateBrief.problem, initial.candidateBrief.problem);
  assert.notEqual(repair.candidateBrief.task, initial.candidateBrief.task);
  assertJsonByteDeepEqual(
    repair.candidateBrief.expectedDeliverables,
    initial.candidateBrief.expectedDeliverables,
    "captured repair unexpectedly changed expected deliverables"
  );
}

function assertExactClosureAndCompilation() {
  const { input, initial } = fixture();
  const initialBoundary = validateAiWorkPackCandidateArtifactBoundary(
    input,
    initial
  );
  assert.equal(
    initialBoundary.ok,
    true,
    JSON.stringify(initialBoundary.issues, null, 2)
  );

  const beforeClosure = validateAiWorkPackEvaluatorIntegrity(
    input,
    initial,
    initialBoundary.projection
  );
  assert.equal(beforeClosure.ok, false);
  assert.deepEqual(
    beforeClosure.issues.map((issue) => [
      issue.code,
      "answerSectionId" in issue ? issue.answerSectionId ?? null : null,
      "criterionId" in issue ? issue.criterionId ?? null : null,
      "artifactId" in issue ? issue.artifactId ?? null : null,
      "fieldId" in issue ? issue.fieldId ?? null : null,
    ]),
    EXPECTED_MEMBERSHIP_ISSUES.map(
      ([questionId, criterionId, artifactId, fieldId]) => [
        "EVALUATOR_EVIDENCE_NOT_REFERENCED_BY_QUESTION",
        questionId,
        criterionId,
        artifactId,
        fieldId,
      ]
    ),
    "captured initial output must reproduce only the exact five live membership failures"
  );

  const closure = applyAiWorkPackQuestionEvidenceClosure(
    input,
    initial,
    initialBoundary.projection
  );
  assert.equal(closure.version, QUESTION_EVIDENCE_CLOSURE_VERSION);
  assert.equal(closure.applied, true);
  assert.equal(closure.canonicalizedQuestionCount, 4);
  assert.equal(closure.canonicalizedArtifactMembershipCount, 4);
  assert.deepEqual(closure.additions, EXPECTED_ADDITIONS);
  assert.deepEqual(closure.unresolvedIssues, []);
  assert.deepEqual(closure.issueCodes, []);
  for (const question of closure.workPack.questions) {
    assert.deepEqual(question.referencedArtifactIds, ALL_ARTIFACT_IDS);
  }

  assertJsonByteDeepEqual(
    closure.workPack.artifacts,
    initial.artifacts,
    "closure changed artifact bytes"
  );
  assertJsonByteDeepEqual(
    closure.workPack.candidateBrief,
    initial.candidateBrief,
    "closure changed candidateBrief bytes"
  );
  assertJsonByteDeepEqual(
    closure.workPack.questions.map((question) => question.referencedEvidenceIds),
    initial.questions.map((question) => question.referencedEvidenceIds),
    "closure changed the separate referencedEvidenceIds namespace"
  );
  assertJsonByteDeepEqual(
    rubricRefs(closure.workPack),
    rubricRefs(initial),
    "closure changed rubric evidence refs"
  );

  const closedBoundary = validateAiWorkPackCandidateArtifactBoundary(
    input,
    closure.workPack
  );
  assert.equal(
    closedBoundary.ok,
    true,
    JSON.stringify(closedBoundary.issues, null, 2)
  );
  const p2 = validateAiWorkPackCandidateEvidence(
    input,
    closure.workPack,
    closedBoundary.projection
  );
  assert.equal(p2.ok, true, JSON.stringify(p2.issues, null, 2));
  assert.equal(p2.plan.coreArtifactIds.length, 4);
  assert.equal(p2.plan.supportingArtifactIds.length, 0);
  assert.equal(p2.plan.redundantArtifactIds.length, 0);
  assert.deepEqual(new Set(p2.plan.coreArtifactIds), new Set(ALL_ARTIFACT_IDS));
  const closedEvaluator = validateAiWorkPackEvaluatorIntegrity(
    input,
    closure.workPack,
    closedBoundary.projection
  );
  assert.equal(
    closedEvaluator.ok,
    true,
    JSON.stringify(closedEvaluator.issues, null, 2)
  );

  const compiled = compileAiWorkPackOutput(input, initial);
  assert.equal(compiled.validation.ok, true, compiled.validation.errors.join("; "));
  assert.equal(compiled.questionEvidenceClosure.applied, true);
  assert.deepEqual(compiled.questionEvidenceClosure.additions, EXPECTED_ADDITIONS);
  assert.equal(compiled.publicPack.durationMinutes, 45);
  assert.equal(compiled.publicPack.artifacts.length, 4);
  assert.equal(compiled.publicPack.answerSections.length, 4);
  assert.ok(
    compiled.publicPack.artifacts.every(
      (artifact) => artifact.evidenceTier === "core"
    )
  );
  for (const section of compiled.publicPack.answerSections) {
    assert.deepEqual(section.relevantArtifactIds, ALL_ARTIFACT_IDS);
  }

  for (const section of compiled.publicPack.answerSections) {
    const rubric = compiled.evaluatorPack.answerSectionRubric.find(
      (candidate) => candidate.answerSectionId === section.id
    );
    assert.ok(rubric, `missing evaluator rubric for ${section.id}`);
    assert.ok(
      rubric.criteria.every((criterion) =>
        criterion.evidenceRefs.every((reference) =>
          section.relevantArtifactIds.includes(reference.artifactId)
        )
      ),
      `candidate/evaluator membership disagreement for ${section.id}`
    );
  }
  for (const entry of compiled.evaluatorPack.artifactEvidenceMap) {
    const candidateSectionIds = compiled.publicPack.answerSections
      .filter((section) => section.relevantArtifactIds.includes(entry.artifactId))
      .map((section) => section.id);
    assert.deepEqual(entry.answerSectionIds, candidateSectionIds);
  }
}

function assertPromptAndVersions() {
  const { input } = fixture();
  assert.equal(AI_SCENARIO_WORK_PACK_PROMPT_VERSION, "ai-scenario-work-pack-v11");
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
  assert.equal(versions.promptVersion, "ai-scenario-work-pack-v11");
  assert.equal(versions.compilerVersion, "ai-artifact-generator-v12");
  assert.equal(
    versions.candidateArtifactEvidenceContractVersion,
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION
  );
  assert.equal(
    versions.logicalEvidenceIdentifierContractVersion,
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
  );
  assert.equal(
    versions.workPackRepairPatchVersion,
    WORK_PACK_REPAIR_PATCH_VERSION
  );
  assert.equal(
    versions.questionEvidenceClosureVersion,
    QUESTION_EVIDENCE_CLOSURE_VERSION
  );

  const userPrompt = buildAiWorkPackPrompt(input).find(
    (message) => message.role === "user"
  );
  assert.ok(userPrompt);
  const payload = JSON.parse(userPrompt.content) as { outputRules?: unknown };
  const rules = Array.isArray(payload.outputRules)
    ? payload.outputRules.join("\n")
    : "";
  assert.match(
    rules,
    /Include every artifactId used by that question's rubricCriteria\[\]\.evidenceRefs/
  );
  assert.match(
    rules,
    /referencedEvidenceIds is a separate opaque business-rule\/evidence namespace/
  );
}

async function assertOneGenerationAndNoRepair() {
  const { input, initial } = fixture();
  let generationCalls = 0;
  let repairCalls = 0;
  const generated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "p22-fixture-key",
      WORK_PACK_VALIDATION_MODE: "strict",
      ENABLE_AI_DEBUG_PAYLOADS: "false",
    },
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      if (options.repairInstructions?.length) repairCalls += 1;
      else generationCalls += 1;
      assert.equal(options.promptVersion, "ai-scenario-work-pack-v11");
      assert.equal(options.schemaVersion, "ai-scenario-work-pack-schema-v6");
      assert.equal(options.repairSourceOutput, undefined);
      return { ok: true as const, output: initial, rawOutput: initial };
    },
  });

  assert.equal(generationCalls, 1);
  assert.equal(repairCalls, 0);
  assert.equal(generated.validation.ok, true, generated.validation.errors.join("; "));
  assert.equal(generated.generationMetadata.repairCount, 0);
  assert.equal(generated.generationMetadata.repairApplied, false);
  assert.equal(
    generated.generationMetadata.promptVersion,
    "ai-scenario-work-pack-v11"
  );
  assert.equal(
    generated.generationMetadata.artifactGeneratorVersion,
    "ai-artifact-generator-v12"
  );
  assert.equal(
    generated.generationMetadata.candidateArtifactEvidenceContractVersion,
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION
  );
  assert.equal(
    generated.generationMetadata.logicalEvidenceIdentifierContractVersion,
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
  );
  assert.equal(
    generated.generationMetadata.workPackRepairPatchVersion,
    WORK_PACK_REPAIR_PATCH_VERSION
  );
  assert.equal(
    generated.generationMetadata.questionEvidenceClosureVersion,
    QUESTION_EVIDENCE_CLOSURE_VERSION
  );
  assert.equal(generated.generationMetadata.questionEvidenceClosureApplied, true);
  assert.equal(generated.generationMetadata.canonicalizedQuestionCount, 4);
  assert.equal(
    generated.generationMetadata.canonicalizedArtifactMembershipCount,
    4
  );
  assert.equal(
    generated.generationMetadata.unresolvedQuestionEvidenceMembershipCount,
    0
  );
  assert.equal(
    generated.generationMetadata.repairAvoidedByQuestionEvidenceClosure,
    true
  );
  assert.deepEqual(
    generated.generationMetadata.questionEvidenceClosureIssueCodes,
    []
  );
  assert.equal(generated.generationMetadata.actualCoreArtifactCount, 4);
  assert.equal(generated.generationMetadata.actualSupportingArtifactCount, 0);
  assert.equal(generated.publicPack.durationMinutes, 45);
  for (const section of generated.publicPack.answerSections) {
    assert.deepEqual(section.relevantArtifactIds, ALL_ARTIFACT_IDS);
  }
}

async function main() {
  assertCapturedRepairChangedOnlyCandidateBrief();
  assertPromptAndVersions();
  assertExactClosureAndCompilation();
  await assertOneGenerationAndNoRepair();
  console.log("MaviLiman P2.2 exact question evidence closure test passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
