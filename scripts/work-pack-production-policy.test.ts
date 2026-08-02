import assert from "node:assert/strict";
import {
  compileAiWorkPackOutput,
  generateScenarioDataPack,
  generateScenarioDataPackWithRetry,
  isScenarioWorkPackGenerationFailedError,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import { getScenarioPackageVisibilityBlockReason } from "../lib/scenario-package-visibility";
import {
  parseScenarioWorkPack,
  validateScenarioWorkPack,
} from "../lib/scenario-work-pack";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";
import { flushAiDebugPayloadEventWrites } from "../lib/ai-debug-payloads";

const stateCards = [
  ["Web - Talep alındı", "web"],
  ["Mobil - Talep alındı", "mobile"],
  ["Web - Evrak bekleniyor", "web"],
  ["Mobil - Evrak bekleniyor", "mobile"],
  ["Web - Sonuçlandı", "web"],
  ["Mobil - Sonuçlandı", "mobile"],
].map(([stateName, platform]) => ({
  stateName,
  platform,
  currentBehavior: `${stateName} mevcut davranışı`,
  issue: null,
  userImpact: null,
  designDecisionNeeded: null,
}));

function buildStateCardsOutput(): AiWorkPackOutput {
  const output = buildValidAiWorkPackOutput();
  return {
    ...output,
    artifacts: [
      ...output.artifacts.filter((artifact) => artifact.id !== "art_ui_states"),
      {
        id: "art_state_cards",
        type: "state_cards",
        assessmentRole: "current_state_evidence",
        subtype: "platform_state_comparison",
        title: "Web ve mobil durum kartları karşılaştırması",
        candidateDescription:
          "Web ve mobilde gözlenen mevcut durumların karşılaştırması.",
        mimeType: "application/json",
        fileName: "platform-state-cards.json",
        content: artifactContent({ stateCards, states: [] }),
        referencedEntityIds: [],
        referencedFieldIds: [],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
    ],
    questions: output.questions.map((question) =>
      question.id === "q_ui_flow"
        ? {
            ...question,
            referencedArtifactIds: ["art_state_cards"],
            rubricCriteria: question.rubricCriteria.map((criterion) => ({
              ...criterion,
              evidenceRefs: [
                {
                  artifactId: "art_state_cards",
                  fieldId: "currentBehavior",
                },
              ],
            })),
          }
        : question
    ),
    ownershipPrompts: output.ownershipPrompts.map((prompt) => ({
      ...prompt,
      relevantArtifactIds: prompt.relevantArtifactIds.map((artifactId) =>
        artifactId === "art_ui_states" ? "art_state_cards" : artifactId
      ),
    })),
  };
}

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((nextResolve) => {
    resolve = nextResolve;
  });
  return { promise, resolve };
}

async function main() {
  const input = buildAiWorkPackTestInput();

  const compiledStateCards = compileAiWorkPackOutput(
    input,
    buildStateCardsOutput()
  );
  assert.equal(
    compiledStateCards.validation.ok,
    true,
    compiledStateCards.validation.errors.join("; ")
  );
  const compiledArtifact = compiledStateCards.publicPack.artifacts.find(
    (artifact) => artifact.id === "art_state_cards"
  );
  assert.ok(compiledArtifact);
  assert.equal(compiledArtifact.type, "state_cards");
  assert.equal(
    (compiledArtifact.content as { cards: unknown[] }).cards.length,
    6
  );

  const legacyEmptyPack = structuredClone(compiledStateCards.publicPack);
  const legacyEmptyArtifact = legacyEmptyPack.artifacts.find(
    (artifact) => artifact.id === "art_state_cards"
  );
  assert.ok(legacyEmptyArtifact);
  legacyEmptyArtifact.content = { kind: "state_cards", cards: [] };
  const emptyValidation = validateScenarioWorkPack(
    legacyEmptyPack,
    compiledStateCards.evaluatorPack
  );
  assert.equal(emptyValidation.ok, false);
  assert.match(
    emptyValidation.errors.join("; "),
    /art_state_cards state_cards primary content.*cards.*too small/i
  );
  const legacyRead = parseScenarioWorkPack(JSON.stringify(legacyEmptyPack));
  assert.ok(legacyRead, "legacy empty state_cards package must remain readable");
  const legacyReadArtifact = legacyRead.artifacts.find(
    (artifact) => artifact.id === "art_state_cards"
  );
  assert.deepEqual(legacyReadArtifact?.content, {
    kind: "state_cards",
    cards: [],
  });

  const whitespacePack = structuredClone(compiledStateCards.publicPack);
  const whitespaceArtifact = whitespacePack.artifacts.find(
    (artifact) => artifact.id === "art_state_cards"
  );
  assert.ok(whitespaceArtifact);
  const whitespaceCards = (
    whitespaceArtifact.content as { cards: Array<{ stateName: string }> }
  ).cards;
  whitespaceCards[0].stateName = "   ";
  const whitespaceValidation = validateScenarioWorkPack(whitespacePack);
  assert.equal(whitespaceValidation.ok, false);
  assert.match(
    whitespaceValidation.errors.join("; "),
    /art_state_cards state_cards primary content.*stateName/i
  );

  const duplicatePack = structuredClone(compiledStateCards.publicPack);
  const duplicateArtifact = duplicatePack.artifacts.find(
    (artifact) => artifact.id === "art_state_cards"
  );
  assert.ok(duplicateArtifact);
  const duplicateCards = (
    duplicateArtifact.content as { cards: Array<Record<string, unknown>> }
  ).cards;
  duplicateCards[1] = structuredClone(duplicateCards[0]);
  const duplicateValidation = validateScenarioWorkPack(duplicatePack);
  assert.equal(duplicateValidation.ok, false);
  assert.match(
    duplicateValidation.errors.join("; "),
    /art_state_cards state_cards primary content.*duplicate state card/i
  );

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
  const retryPolicies: Array<{
    model: string;
    reasoningEffort: string;
    providerMode: string;
    providerUrl: string;
  }> = [];
  const recovered = await generateScenarioDataPackWithRetry({
    input,
    env: {
      NODE_ENV: "test",
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
      AI_SCENARIO_MODEL: "__FORBIDDEN_LEGACY_MODEL__",
      SCENARIO_CASE_MODEL: "__FORBIDDEN_LEGACY_MODEL__",
      SCENARIO_ARTIFACT_MODEL: "__FORBIDDEN_LEGACY_MODEL__",
      NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
      NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL:
        "http://127.0.0.1:43127/v1/responses",
    },
    cacheEnabled: false,
    maxGenerationDurationMs: 1_000,
    retryDelayMs: 0,
    requestWorkPack: async (options) => {
      requestCount += 1;
      retryPolicies.push({
        model: options.model,
        reasoningEffort: options.reasoningEffort,
        providerMode: options.providerEndpoint.mode,
        providerUrl: options.providerEndpoint.url,
      });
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
  assert.equal(recovered.generationMetadata.model, "gpt-5.6-terra");
  assert.equal(retryPolicies.length, 3);
  assert.equal(
    retryPolicies.every(
      (policy) =>
        policy.model === "gpt-5.6-terra" &&
        policy.reasoningEffort === "medium" &&
        policy.providerMode === "loopback_test" &&
        policy.providerUrl ===
          "http://127.0.0.1:43127/v1/responses"
    ),
    true,
    "initial, bounded internal retry and outer retry must keep one Work Pack model and endpoint"
  );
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

  const deadlineObserved = deferred<void>();
  const releaseTimedOutRequest = deferred<void>();
  let timedOutRequestCount = 0;
  let timedOutRequestSettled = false;
  let outerSettled = false;
  const timedOutGeneration = generateScenarioDataPackWithRetry({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    maxGenerationDurationMs: 5,
    retryDelayMs: 0,
    maxAttempts: 1,
    requestWorkPack: async ({ signal }) => {
      timedOutRequestCount += 1;
      if (signal?.aborted) {
        deadlineObserved.resolve();
      } else {
        signal?.addEventListener(
          "abort",
          () => deadlineObserved.resolve(),
          { once: true }
        );
      }
      await deadlineObserved.promise;
      await releaseTimedOutRequest.promise;
      timedOutRequestSettled = true;
      return { ok: false, errorMessage: "controlled aborted request" };
    },
  });
  const observedTimedOutGeneration = timedOutGeneration.then(
    (value) => {
      outerSettled = true;
      return { ok: true as const, value };
    },
    (error: unknown) => {
      outerSettled = true;
      return { ok: false as const, error };
    }
  );
  await deadlineObserved.promise;
  assert.equal(timedOutRequestCount, 1);
  assert.equal(timedOutRequestSettled, false);
  assert.equal(outerSettled, false);
  releaseTimedOutRequest.resolve();
  const timedOutResult = await observedTimedOutGeneration;
  assert.equal(timedOutResult.ok, false);
  if (!timedOutResult.ok) {
    assert.equal(
      isScenarioWorkPackGenerationFailedError(timedOutResult.error),
      true
    );
    assert.match(
      timedOutResult.error instanceof Error
        ? timedOutResult.error.message
        : String(timedOutResult.error),
      /timed out/i
    );
  }
  assert.equal(timedOutRequestSettled, true);
  assert.equal(timedOutRequestCount, 1);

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

  await flushAiDebugPayloadEventWrites();
  console.log("work-pack-production-policy tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
