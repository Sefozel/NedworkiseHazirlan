import assert from "node:assert/strict";
import { compileAiWorkPackOutput } from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

function main() {
  const input = buildAiWorkPackTestInput();
  const output = buildValidAiWorkPackOutput();
  const valid = compileAiWorkPackOutput(input, output);
  assert.equal(valid.validation.ok, true, valid.validation.errors.join("; "));

  const invalidMetric = buildValidAiWorkPackOutput();
  const table = invalidMetric.artifacts.find((artifact) => artifact.id === "art_usage_table");
  assert.ok(table);
  const rows = table.content.rows as Array<Record<string, unknown>>;
  rows[0].liters_per_100_km = 99;

  assert.throws(
    () => compileAiWorkPackOutput(input, invalidMetric),
    /Computed metric mismatch/
  );

  console.log("artifact-data-compiler tests passed");
}

main();
