import assert from "node:assert/strict";
import { compileAiWorkPackOutput } from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

function main() {
  const input = buildAiWorkPackTestInput();

  const missingArtifact = buildValidAiWorkPackOutput({
    questions: [
      {
        ...buildValidAiWorkPackOutput().questions[0],
        referencedArtifactIds: ["art_usage_table", "missing_artifact"],
      },
    ],
  });
  const missingArtifactResult = compileAiWorkPackOutput(input, missingArtifact);
  assert.equal(missingArtifactResult.validation.ok, false);
  assert.match(
    missingArtifactResult.validation.errors.join("\n"),
    /references missing artifact missing_artifact/
  );

  const hiddenRule = buildValidAiWorkPackOutput({
    businessRules: [
      {
        ...buildValidAiWorkPackOutput().businessRules[0],
        candidateVisible: false,
      },
    ],
  });
  const hiddenRuleResult = compileAiWorkPackOutput(input, hiddenRule);
  assert.equal(hiddenRuleResult.validation.ok, false);
  assert.match(
    hiddenRuleResult.validation.errors.join("\n"),
    /requires hidden or missing rules/
  );

  console.log("artifact-solvability tests passed");
}

main();
