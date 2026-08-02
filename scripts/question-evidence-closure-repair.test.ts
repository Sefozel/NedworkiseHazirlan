import assert from "node:assert/strict";
import {
  applyAiWorkPackEvaluatorIntegrityRepair,
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
  validateAiWorkPackCandidateArtifactBoundary,
  validateAiWorkPackEvaluatorIntegrity,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import capturedInitialJson from "./fixtures/candidate-evidence-maviliman-p22-initial.json";
import capturedInputJson from "./fixtures/candidate-evidence-maviliman-p22-input.json";
import capturedRepairJson from "./fixtures/candidate-evidence-maviliman-p22-repair.json";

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

function questionMemberships(output: AiWorkPackOutput) {
  return output.questions.map((question) => ({
    id: question.id,
    referencedArtifactIds: question.referencedArtifactIds,
  }));
}

function assertIssueOwnedMembershipMerge() {
  const { input, initial, repair } = fixture();
  const boundary = validateAiWorkPackCandidateArtifactBoundary(input, initial);
  assert.equal(boundary.ok, true, JSON.stringify(boundary.issues));
  const validation = validateAiWorkPackEvaluatorIntegrity(
    input,
    initial,
    boundary.projection
  );
  assert.equal(validation.issues.length, 5);
  assert.ok(
    validation.issues.every(
      (issue) =>
        issue.code === "EVALUATOR_EVIDENCE_NOT_REFERENCED_BY_QUESTION"
    )
  );

  for (const question of repair.questions) {
    question.referencedArtifactIds = ["art_1", "art_2", "art_3", "art_4"];
  }
  const merged = applyAiWorkPackEvaluatorIntegrityRepair(
    initial,
    repair,
    validation.issues
  ) as AiWorkPackOutput;

  assert.ok(
    merged.questions.every(
      (question) =>
        JSON.stringify(question.referencedArtifactIds) ===
        JSON.stringify(["art_1", "art_2", "art_3", "art_4"])
    ),
    "issue-owned repair must accept only the legitimate membership additions"
  );
  assert.deepEqual(
    merged.questions.map((question) => question.referencedEvidenceIds),
    initial.questions.map((question) => question.referencedEvidenceIds),
    "the separate referencedEvidenceIds namespace is not repair-owned"
  );
  assert.deepEqual(
    merged.questions.map((question) => question.rubricCriteria),
    initial.questions.map((question) => question.rubricCriteria)
  );
  assert.deepEqual(merged.candidateBrief, initial.candidateBrief);
  assert.deepEqual(merged.artifacts, initial.artifacts);
  assert.notDeepEqual(questionMemberships(merged), questionMemberships(initial));
}

async function assertWordingOnlyRepairIsNoProgress() {
  const { input, initial } = fixture();
  const invalid = clone(initial);
  invalid.questions[0]!.rubricCriteria[0]!.evidenceRefs[0]!.fieldId =
    "missing_runtime_field";
  const wordingOnly = clone(invalid);
  wordingOnly.candidateBrief.problem =
    "Unrelated wording-only mutation that must not count as repair progress.";
  let calls = 0;

  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "p22-repair-progress-fixture",
          WORK_PACK_VALIDATION_MODE: "strict",
          ENABLE_AI_DEBUG_PAYLOADS: "false",
        },
        cacheEnabled: false,
        requestWorkPack: async () => {
          calls += 1;
          const output = calls === 1 ? invalid : wordingOnly;
          return { ok: true as const, output, rawOutput: output };
        },
      }),
    (error) => {
      assert.ok(isScenarioWorkPackGenerationFailedError(error));
      assert.equal(error.attempts, 2);
      assert.match(error.reasons.join("\n"), /EVALUATOR_REPAIR_NO_PROGRESS/);
      return true;
    }
  );
  assert.equal(calls, 2, "the bounded contract remains generation + one repair");
}

async function main() {
  assertIssueOwnedMembershipMerge();
  await assertWordingOnlyRepairIsNoProgress();
  console.log("question evidence closure repair ownership tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
