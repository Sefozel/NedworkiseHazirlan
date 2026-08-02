import assert from "node:assert/strict";
import {
  AiDebugDatabaseSchemaRequiredError,
  assertAiDebugEventStorageSchemaReady,
} from "../lib/ai-debug-payloads";

async function main() {
  const expected = process.argv[2];
  assert.ok(
    expected === "missing" || expected === "ready",
    "Expected probe mode: missing | ready"
  );

  if (expected === "missing") {
    await assert.rejects(
      () => assertAiDebugEventStorageSchemaReady(),
      (error: unknown) =>
        error instanceof AiDebugDatabaseSchemaRequiredError &&
        error.code === "AI_DEBUG_DATABASE_MIGRATION_REQUIRED"
    );
  } else {
    await assertAiDebugEventStorageSchemaReady();
  }

  console.log(`ai-debug-schema-probe.ts PASS (${expected})`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
