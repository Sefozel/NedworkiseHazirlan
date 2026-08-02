import assert from "node:assert/strict";
import {
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
} from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

async function main() {
  const input = buildAiWorkPackTestInput();
  const output = buildValidAiWorkPackOutput();
  let requestCount = 0;
  const requestWorkPack = async () => {
    requestCount += 1;
    return {
      ok: true as const,
      output,
      rawOutput: output,
      tokenUsage: { input_tokens: 50, output_tokens: 120 },
    };
  };

  const first = await generateScenarioDataPack({
    input,
    cacheEnabled: false,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      AI_SCENARIO_API_KEY: "test-key",
      AI_SCENARIO_MODEL: "unit-work-pack-model",
    },
    requestWorkPack,
  });
  const second = await generateScenarioDataPack({
    input,
    cacheEnabled: false,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      AI_SCENARIO_API_KEY: "test-key",
      AI_SCENARIO_MODEL: "unit-work-pack-model",
    },
    requestWorkPack,
  });

  assert.equal(first.publicPack.packHash, second.publicPack.packHash);
  assert.equal(first.generationMetadata.source, "AI_GENERATED");
  assert.equal(second.generationMetadata.source, "AI_GENERATED");
  assert.equal(requestCount, 2);

  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input,
        cacheEnabled: false,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          AI_SCENARIO_MODEL: "unit-work-pack-model",
        },
        requestWorkPack,
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.code, "WORK_PACK_GENERATION_FAILED");
      assert.equal(error.retryable, false);
      assert.match(error.reasons.join(" "), /API key/i);
      return true;
    }
  );
  assert.equal(requestCount, 2, "missing API key must not call OpenAI");

  console.log("assessment-snapshot-consistency tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
