import assert from "node:assert/strict";
import {
  compileAiWorkPackOutput,
  isEvaluatorIntegrityValidationError,
} from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

function main() {
  const input = buildAiWorkPackTestInput();
  const validOutput = buildValidAiWorkPackOutput();

  const missingArtifact = buildValidAiWorkPackOutput({
    questions: validOutput.questions.map((question, index) =>
      index === 0
        ? {
            ...question,
            referencedArtifactIds: ["art_usage_table", "missing_artifact"],
          }
        : question
    ),
  });
  const missingArtifactResult = compileAiWorkPackOutput(input, missingArtifact);
  assert.equal(missingArtifactResult.validation.ok, false);
  assert.match(
    missingArtifactResult.validation.errors.join("\n"),
    /references missing artifact missing_artifact/
  );

  const missingRule = buildValidAiWorkPackOutput({
    businessRules: [],
  });
  assert.throws(
    () => compileAiWorkPackOutput(input, missingRule),
    (error: unknown) =>
      isEvaluatorIntegrityValidationError(error) &&
      error.issues.some(
        (issue) => issue.code === "EVALUATOR_EXPECTED_FINDING_UNSUPPORTED"
      )
  );

  console.log("artifact-solvability tests passed");
}

main();
