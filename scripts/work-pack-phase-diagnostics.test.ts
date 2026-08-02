import assert from "node:assert/strict";
import {
  applyAiWorkPackQuestionEvidenceClosure,
  buildAiWorkPackRepairPatchContract,
  canonicalizeAiWorkPackLogicalEvidence,
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
  validateAiWorkPackCandidateArtifactBoundary,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import { applyWorkPackRepairPatch } from "../lib/work-pack-repair-patch";
import {
  classifyWorkPackIssueDisposition,
  degradedWorkPackHttpResult,
  toCompanyWorkPackDegradedView,
} from "../lib/work-pack-diagnostics";
import { getAiDebugPayloadBlocksForTab } from "../lib/ai-debug-payload-view";
import type { AiDebugPayloadEvent } from "../lib/ai-debug-payloads.types";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";
import capturedMavilimanInitial from "./fixtures/candidate-evidence-maviliman-p23-initial.json";
import capturedMavilimanInput from "./fixtures/candidate-evidence-maviliman-p23-input.json";
import capturedMavilimanRepairPatch from "./fixtures/candidate-evidence-maviliman-p23-repair-patch.json";

const previousDebugFlag = process.env.ENABLE_AI_DEBUG_PAYLOADS;
process.env.ENABLE_AI_DEBUG_PAYLOADS = "false";

async function main() {
  try {
    await exactMavilimanDegradedFixture();
    await validOutputStillBuilds();
    await hiddenEvaluatorLeakStillBlocks();
    await unrenderableArtifactStillBlocks();
    console.log("Phase-aware Work-pack diagnostics tests passed");
  } finally {
    if (previousDebugFlag === undefined) {
      delete process.env.ENABLE_AI_DEBUG_PAYLOADS;
    } else {
      process.env.ENABLE_AI_DEBUG_PAYLOADS = previousDebugFlag;
    }
  }
}

void main();

async function exactMavilimanDegradedFixture() {
  const captured = capturedMavilimanWorkPack();
  const input = captured.input;
  const initial = liveEvaluatorFailure(captured.output);
  const repair = structuredClone(initial);
  repair.candidateBrief.task = `${repair.candidateBrief.task} `;
  let calls = 0;
  let observed: unknown;

  try {
    await generateScenarioDataPack({
      input,
      env: {
        AI_SCENARIO_PROVIDER: "openai",
        OPENAI_API_KEY: "test-key",
        ENABLE_AI_DEBUG_PAYLOADS: "false",
      },
      cacheEnabled: false,
      requestWorkPack: async () => {
        calls += 1;
        const output = calls === 1 ? initial : repair;
        return { ok: true as const, output, rawOutput: output };
      },
    });
  } catch (error) {
    observed = error;
  }

  assert.equal(calls, 2, "the degraded case must use one bounded repair");
  assert.equal(isScenarioWorkPackGenerationFailedError(observed), true);
  if (!isScenarioWorkPackGenerationFailedError(observed)) return;
  assert.equal(observed.outcome, "DEGRADED_UNREPAIRED");
  assert.equal(observed.retryable, false);
  assert.ok(observed.candidateSafePreview);
  assert.ok(observed.diagnostics);

  const diagnostics = observed.diagnostics!;
  assert.equal(diagnostics.initialOutputAvailable, true);
  assert.equal(diagnostics.repairAttempted, true);
  assert.equal(diagnostics.repairResponseAvailable, true);
  assert.equal(diagnostics.repairApplied, false);
  assert.equal(diagnostics.repairProgress, "NONE");
  assert.equal(diagnostics.resolvedIssueCount, 0);
  assert.equal(diagnostics.finalPreviewAvailable, true);
  assert.equal(diagnostics.candidateSafePreviewBuilt, true);
  assert.equal(diagnostics.candidatePublishable, false);
  assert.equal(diagnostics.automatedEvaluationEnabled, false);
  assert.equal(diagnostics.scenarioPackageReady, false);
  assert.ok(diagnostics.stages.initialAiOutput);
  assert.ok(diagnostics.stages.initialValidation);
  assert.ok(diagnostics.stages.repairRequest);
  assert.ok(diagnostics.stages.repairResponse);
  assert.ok(diagnostics.stages.repairMergeResult);
  assert.ok(diagnostics.stages.finalValidation);
  assert.ok(diagnostics.stages.finalUsedPreviewOutput);

  const codes = new Set(diagnostics.remainingIssueCodes);
  assert.ok(codes.has("EVALUATOR_RUBRIC_CAPABILITY_MISMATCH"));
  assert.ok(codes.has("EVALUATOR_RUBRIC_CONTRADICTION"));
  assert.ok(codes.has("EVALUATOR_DISQUALIFIER_POLARITY_INVALID"));
  assert.ok(codes.has("EVALUATOR_REPAIR_NO_PROGRESS"));

  const capability = diagnostics.issues.find(
    (issue) => issue.code === "EVALUATOR_RUBRIC_CAPABILITY_MISMATCH"
  );
  const contradiction = diagnostics.issues.find(
    (issue) => issue.code === "EVALUATOR_RUBRIC_CONTRADICTION"
  );
  const noProgress = diagnostics.issues.find(
    (issue) => issue.code === "EVALUATOR_REPAIR_NO_PROGRESS"
  );
  assert.equal(capability?.originStage, "AI_GENERATION");
  assert.equal(
    capability?.target,
    "questions[q3].rubricCriteria[q3_rc3].capabilityId"
  );
  assert.equal(
    capability?.detectedStage,
    "FINAL_VALIDATION"
  );
  assert.equal(contradiction?.originStage, "VALIDATOR_RULE");
  assert.equal(noProgress?.originStage, "AI_REPAIR");
  assert.equal(noProgress?.detectedStage, "FINAL_VALIDATION");

  const serializedPreview = JSON.stringify(observed.candidateSafePreview);
  assert.doesNotMatch(
    serializedPreview,
    /rubricCriteria|expectedFindings|hiddenEvaluator|provenanceLedger|repairRequest|EVALUATOR_/i
  );
  assert.ok(observed.candidateSafePreview!.artifacts.length > 0);
  assert.equal(observed.candidateSafePreview!.questions.length, 4);

  const companyView = toCompanyWorkPackDegradedView(diagnostics);
  assert.ok(companyView);
  assert.equal("target" in companyView!.issues[0], false);
  const http = degradedWorkPackHttpResult(companyView!);
  assert.equal(http.status, 200);
  assert.equal(http.body.ok, true);
  assert.equal(http.body.status, "DEGRADED_UNREPAIRED");
  assert.equal(http.body.scenarioPackageReady, false);
  assert.equal(http.body.candidatePublishable, false);
  assert.equal(http.body.automatedEvaluationEnabled, false);
  assert.equal(
    JSON.stringify(http.body.preview).includes("capabilityId"),
    false
  );

  const debugEvent: AiDebugPayloadEvent = {
    id: "work-pack-degraded-debug",
    stage: "work_pack_generation",
    provider: "internal",
    status: "failed",
    createdAt: new Date(0).toISOString(),
    systemOutput: {
      initialAiOutput: diagnostics.stages.initialAiOutput,
      initialValidation: diagnostics.stages.initialValidation,
      repairRequest: diagnostics.stages.repairRequest,
      repairResponse: diagnostics.stages.repairResponse,
      repairMergeResult: diagnostics.stages.repairMergeResult,
      finalValidation: diagnostics.stages.finalValidation,
      finalUsedPreviewOutput: diagnostics.stages.finalUsedPreviewOutput,
      phaseDiagnostics: diagnostics,
    },
  };
  const blockKeys = getAiDebugPayloadBlocksForTab(
    debugEvent,
    "system_outputs"
  ).map((block) => block.key);
  assert.deepEqual(blockKeys.slice(0, 8), [
    "phaseDiagnostics",
    "initialAiOutput",
    "initialValidation",
    "repairRequest",
    "repairResponse",
    "repairMergeResult",
    "finalValidation",
    "finalUsedPreviewOutput",
  ]);
}

function capturedMavilimanWorkPack() {
  const input = structuredClone(
    capturedMavilimanInput
  ) as unknown as ScenarioDataPackBuildInput;
  const initial = structuredClone(
    capturedMavilimanInitial
  ) as unknown as AiWorkPackOutput;
  const canonical = canonicalizeAiWorkPackLogicalEvidence(input, initial);
  const contract = buildAiWorkPackRepairPatchContract({
    output: canonical.workPack,
    logicalEvidenceCanonicalization: canonical,
  });
  assert.ok(contract);
  const applied = applyWorkPackRepairPatch({
    workPack: canonical.workPack,
    contract,
    patch: structuredClone(capturedMavilimanRepairPatch),
  });
  if (!applied.ok) throw new Error(applied.safeMessage);
  const boundary = validateAiWorkPackCandidateArtifactBoundary(
    input,
    applied.workPack
  );
  assert.equal(boundary.ok, true);
  const closure = applyAiWorkPackQuestionEvidenceClosure(
    input,
    applied.workPack,
    boundary.projection,
    boundary.issues
  );
  return { input, output: closure.workPack };
}

async function validOutputStillBuilds() {
  const input = buildAiWorkPackTestInput();
  const output = buildValidAiWorkPackOutput();
  const built = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
      ENABLE_AI_DEBUG_PAYLOADS: "false",
    },
    cacheEnabled: false,
    requestWorkPack: async () => ({
      ok: true as const,
      output,
      rawOutput: output,
    }),
  });
  assert.equal(built.validation.ok, true);
  assert.equal(built.generationMetadata.source, "AI_GENERATED");
  assert.equal(
    classifyWorkPackIssueDisposition({
      issues: [],
      structuralParseSucceeded: true,
      candidateSafetyPassed: true,
      candidateRenderable: true,
      candidateSafePreviewBuilt: true,
    }),
    "VALID"
  );
}

async function hiddenEvaluatorLeakStillBlocks() {
  const input = buildAiWorkPackTestInput();
  const leaking = buildValidAiWorkPackOutput();
  leaking.artifacts[0].candidateDescription =
    leaking.hiddenEvaluator.strongSignals[0];
  let calls = 0;
  let observed: unknown;
  try {
    await generateScenarioDataPack({
      input,
      env: {
        AI_SCENARIO_PROVIDER: "openai",
        OPENAI_API_KEY: "test-key",
        ENABLE_AI_DEBUG_PAYLOADS: "false",
      },
      cacheEnabled: false,
      requestWorkPack: async () => {
        calls += 1;
        return { ok: true as const, output: leaking, rawOutput: leaking };
      },
    });
  } catch (error) {
    observed = error;
  }
  assert.equal(calls, 2);
  assert.equal(isScenarioWorkPackGenerationFailedError(observed), true);
  if (!isScenarioWorkPackGenerationFailedError(observed)) return;
  assert.equal(observed.outcome, "BLOCKED_UNSAFE");
  assert.equal(observed.candidateSafePreview, undefined);
  assert.match(observed.reasons.join("\n"), /HIDDEN_FINDING_OVERLAP/);
}

async function unrenderableArtifactStillBlocks() {
  const input = buildAiWorkPackTestInput();
  const unrenderable = buildValidAiWorkPackOutput() as AiWorkPackOutput & {
    artifacts: Array<{ content: Record<string, unknown> }>;
  };
  const table = unrenderable.artifacts[0].content;
  const rows = table.rows as Array<{ cells: Array<Record<string, unknown>> }>;
  rows[0].cells[0].cellValue = { nested: "not-a-transport-value" };
  let calls = 0;
  let observed: unknown;
  try {
    await generateScenarioDataPack({
      input,
      env: {
        AI_SCENARIO_PROVIDER: "openai",
        OPENAI_API_KEY: "test-key",
        ENABLE_AI_DEBUG_PAYLOADS: "false",
      },
      cacheEnabled: false,
      requestWorkPack: async () => {
        calls += 1;
        return {
          ok: true as const,
          output: unrenderable,
          rawOutput: unrenderable,
        };
      },
    });
  } catch (error) {
    observed = error;
  }
  assert.equal(calls, 2);
  assert.equal(isScenarioWorkPackGenerationFailedError(observed), true);
  if (!isScenarioWorkPackGenerationFailedError(observed)) return;
  assert.equal(observed.outcome, "UNRENDERABLE");
  assert.equal(observed.candidateSafePreview, undefined);
}

function liveEvaluatorFailure(source: AiWorkPackOutput) {
  const output = structuredClone(source);
  const question = output.questions[2];
  question.id = "q3";
  question.measuredCapabilityIds = ["test_design", "api_testing"];
  const seedCriterion = question.rubricCriteria[0];
  question.rubricCriteria = [
    {
      ...structuredClone(seedCriterion),
      id: "q3_rc1",
      capabilityId: "test_design",
    },
    {
      ...structuredClone(seedCriterion),
      id: "q3_rc2",
      capabilityId: "api_testing",
    },
    {
      ...structuredClone(seedCriterion),
      id: "q3_rc3",
      capabilityId: "verification_quality",
    },
  ];
  question.rubricCriteria[2].strongSignal =
    "Aynı senaryoda zaman bağımlı okuma yerine koşul tamamlanma sinyaliyle assertion yapmayı savunur.";
  question.rubricCriteria[2].weakSignal =
    "Gözlemi ölçülebilir bir sinyale bağlamaz.";
  question.rubricCriteria[2].disqualifyingError =
    "Assertion'ı rastgele süre uzatmaya veya manuel kontrola indirger.";
  output.hiddenEvaluator.strongSignals = [
    output.hiddenEvaluator.strongSignals[0],
    "API ve kullanıcı arayüzü sinyallerini ayrı doğrulama",
    "CI ve local farkını kullanma",
  ];
  output.hiddenEvaluator.disqualifyingErrors = [
    output.hiddenEvaluator.disqualifyingErrors[0],
    "Kanıt toplamadan kesin kök neden ilan etmek",
    "CI farkını yok saymak",
  ];
  return output;
}
