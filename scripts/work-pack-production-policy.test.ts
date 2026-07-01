import assert from "node:assert/strict";
import {
  generateScenarioDataPack,
  generateScenarioDataPackWithRetry,
  isScenarioWorkPackGenerationFailedError,
} from "../lib/scenario-work-pack-ai";
import { getScenarioPackageVisibilityBlockReason } from "../lib/scenario-package-visibility";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

async function main() {
  const input = buildAiWorkPackTestInput();

  const debugFallback = await generateScenarioDataPack({
    input,
    env: { AI_SCENARIO_PROVIDER: "openai" },
    cacheEnabled: false,
    allowDeterministicFallback: true,
  });
  assert.equal(debugFallback.generationMetadata.source, "DETERMINISTIC_FALLBACK");

  await assert.rejects(
    () =>
      generateScenarioDataPackWithRetry({
        input,
        env: { AI_SCENARIO_PROVIDER: "openai" },
        cacheEnabled: false,
        maxGenerationDurationMs: 50,
        retryDelayMs: 0,
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.code, "WORK_PACK_GENERATION_FAILED");
      assert.equal(error.retryable, false);
      assert.ok(error.reasons.join(" ").includes("API key"));
      return true;
    }
  );

  let requestCount = 0;
  const recovered = await generateScenarioDataPackWithRetry({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    maxGenerationDurationMs: 1_000,
    retryDelayMs: 0,
    requestWorkPack: async () => {
      requestCount += 1;
      if (requestCount <= 2) {
        return { ok: false, errorMessage: "transient model failure" };
      }
      return {
        ok: true,
        output: buildValidAiWorkPackOutput(),
        rawOutput: buildValidAiWorkPackOutput(),
      };
    },
  });
  assert.equal(recovered.generationMetadata.source, "AI_GENERATED");
  assert.equal(recovered.generationMetadata.generationAttempts, 2);
  assert.equal(recovered.validation.ok, true, recovered.validation.errors.join("; "));

  await assert.rejects(
    () =>
      generateScenarioDataPackWithRetry({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        maxGenerationDurationMs: 20,
        retryDelayMs: 0,
        maxAttempts: 2,
        requestWorkPack: async () => ({
          ok: false,
          errorMessage: "persistent model failure",
        }),
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.code, "WORK_PACK_GENERATION_FAILED");
      assert.ok(error.attempts >= 1);
      assert.ok(error.reasons.join(" ").includes("persistent model failure"));
      return true;
    }
  );

  assert.equal(
    getScenarioPackageVisibilityBlockReason({
      scenarioDataPackSource: "DETERMINISTIC_FALLBACK",
    }),
    "fallback_package"
  );
  assert.equal(
    getScenarioPackageVisibilityBlockReason({
      scenarioDataPackSource: "AI_GENERATED",
      scenarioDataPackGenerationMetadata: {
        source: "AI_GENERATED",
        validationReport: { ok: true },
      },
    }),
    null
  );
  assert.equal(
    getScenarioPackageVisibilityBlockReason({
      scenarioDataPackSource: "AI_GENERATED",
      scenarioDataPackGenerationMetadata: {
        source: "AI_GENERATED",
        fallbackReason: "legacy fallback metadata",
      },
    }),
    "fallback_package"
  );
  assert.equal(
    getScenarioPackageVisibilityBlockReason({
      scenarioDataPackSource: "AI_GENERATED",
      scenarioDataPackGenerationMetadata: {
        source: "AI_GENERATED",
        validationReport: { ok: false },
      },
    }),
    "validation_failed"
  );

  console.log("work-pack-production-policy tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
