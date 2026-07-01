import assert from "node:assert/strict";
import { generateScenarioDataPack } from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

async function main() {
  const input = buildAiWorkPackTestInput();
  const output = buildValidAiWorkPackOutput();
  const result = await generateScenarioDataPack({
    input,
    cacheEnabled: false,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      AI_SCENARIO_API_KEY: "test-key",
      AI_SCENARIO_MODEL: "unit-work-pack-model",
    },
    requestWorkPack: async () => ({
      ok: true,
      output,
      rawOutput: output,
      tokenUsage: { input_tokens: 100, output_tokens: 200 },
    }),
  });

  assert.equal(result.generationMetadata.source, "AI_GENERATED");
  assert.equal(result.generationMetadata.model, "unit-work-pack-model");
  assert.equal(result.generationMetadata.cacheStatus, "not_used");
  assert.equal(result.validation.ok, true, result.validation.errors.join("; "));
  assert.equal(result.publicPack.scenarioFormat, "internal_tool_implementation");

  const artifactTypes = result.publicPack.artifacts.map((artifact) => artifact.type);
  for (const required of ["data", "api", "database", "ui_ux", "testing"] as const) {
    assert.ok(artifactTypes.includes(required), `missing ${required} artifact`);
  }

  const serialized = JSON.stringify(result.publicPack);
  assert.match(serialized, /liters_per_100_km/);
  assert.match(serialized, /14\.5 L\/100 km/);
  assert.doesNotMatch(
    serialized,
    /VH-014|VH-022|VH-031|TR-FLEET|REVIEW_THRESHOLD_LITERS_PER_100_KM|17 L\/100 km/
  );
  assert.doesNotMatch(serialized, /hiddenEvaluator|answerSectionRubric|expectedFindings/);

  const dataArtifact = result.publicPack.artifacts.find(
    (artifact) => artifact.id === "art_usage_table"
  );
  assert.ok(dataArtifact);
  const rows = (dataArtifact.content as { rows?: Array<Record<string, unknown>> }).rows ?? [];
  assert.equal(rows[0]?.liters_per_100_km, 15.8);
  assert.equal(rows[0]?.status, "needs_review");
  assert.equal(rows[1]?.status, "ok");

  console.log("ai-artifact-generation tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
