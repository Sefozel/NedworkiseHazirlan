import assert from "node:assert/strict";
import { getAiPromptRegistry } from "../lib/admin/ai-prompt-registry";
import { getAiScenarioGenerationConfig } from "../lib/ai-scenario-generation/env";
import { getEvaluationPlanConfig } from "../lib/evaluation-framework/env";
import { getJobIntelligenceConfig } from "../lib/job-intelligence/config";
import { generateAiNarrative } from "../lib/neda-human-report/ai-narrative/generator";
import {
  NEDA_MANUAL_JUDGE_CALIBRATION_MODEL,
  NEDA_OPENAI_MODEL_POLICY,
  getNedaOpenAiLanePolicy,
  resolveManualJudgeCalibrationModel,
} from "../lib/openai-model-policy";
import {
  resolveSemanticJudgeExecutionConfig,
  type SemanticJudgeProviderAdapter,
} from "../lib/semantic-judge-execution";
import { resolveWorkPackGenerationExecutionIdentity } from "../lib/scenario-work-pack-ai";
import {
  DEFAULT_OPENAI_REALTIME_MODEL,
  buildOpenAIRealtimeSessionConfig,
} from "../lib/verify-voice/openai-realtime-config";

async function main() {
  assert.deepEqual(NEDA_OPENAI_MODEL_POLICY, {
    JOB_INTELLIGENCE: {
      model: "gpt-5.4-mini-2026-03-17",
      reasoningEffort: "medium",
    },
    COMPANY_RESEARCH: {
      model: "gpt-5.4-mini-2026-03-17",
      reasoningEffort: "low",
    },
    EVALUATION_PLAN: {
      model: "gpt-5.6-terra",
      reasoningEffort: "medium",
    },
    SCENARIO_SUGGESTIONS: {
      model: "gpt-5.4-mini-2026-03-17",
      reasoningEffort: "medium",
    },
    WORK_PACK: {
      model: "gpt-5.6-terra",
      reasoningEffort: "medium",
    },
    HUMAN_NARRATIVE: {
      model: "gpt-4.1-mini-2025-04-14",
      reasoningEffort: null,
    },
    REALTIME_VOICE: {
      model: "gpt-realtime-2.1-mini",
      reasoningEffort: null,
    },
    ASSESSMENT_DESIGN_JUDGE: {
      model: "gpt-5.6-terra",
      reasoningEffort: "high",
    },
    CANDIDATE_INTEGRITY_JUDGE: {
      model: "gpt-5.6-terra",
      reasoningEffort: "high",
    },
  });

  const job = getJobIntelligenceConfig({
    JOB_INTELLIGENCE_MODEL: "must-not-route",
    JOB_INTELLIGENCE_REASONING_EFFORT: "low",
  });
  assert.equal(job.model, getNedaOpenAiLanePolicy("JOB_INTELLIGENCE").model);
  assert.equal(job.reasoningEffort, "medium");

  const evaluation = getEvaluationPlanConfig({
    EVALUATION_PLAN_MODEL: "must-not-route",
  });
  assert.equal(
    evaluation.model,
    getNedaOpenAiLanePolicy("EVALUATION_PLAN").model
  );
  assert.equal(evaluation.reasoningEffort, "medium");

  const scenario = getAiScenarioGenerationConfig({
    AI_SCENARIO_MODEL: "must-not-route",
  });
  assert.equal(
    scenario.model,
    getNedaOpenAiLanePolicy("SCENARIO_SUGGESTIONS").model
  );
  assert.equal(scenario.reasoningEffort, "medium");

  const workPackIdentity = resolveWorkPackGenerationExecutionIdentity({
    AI_SCENARIO_MODEL: "scenario-lane-must-not-route-work-pack",
    SCENARIO_CASE_MODEL: "legacy-case-model-must-not-route",
    SCENARIO_ARTIFACT_MODEL: "legacy-artifact-model-must-not-route",
  });
  assert.equal(
    workPackIdentity.configuration.model,
    getNedaOpenAiLanePolicy("WORK_PACK").model
  );

  const realtime = buildOpenAIRealtimeSessionConfig({
    OPENAI_REALTIME_MODEL: "must-not-route",
  });
  assert.equal(realtime.session.model, DEFAULT_OPENAI_REALTIME_MODEL);
  assert.equal(
    realtime.session.model,
    getNedaOpenAiLanePolicy("REALTIME_VOICE").model
  );

  const humanNarrative = await generateAiNarrative(
    {} as Parameters<typeof generateAiNarrative>[0],
    {
      env: {
        NEDA_HUMAN_REPORT_AI_ENABLED: "true",
        NEDA_HUMAN_REPORT_AI_MODEL: "must-not-route",
      },
    }
  );
  assert.equal(humanNarrative.status, "skipped_missing_api_key");
  assert.equal(
    humanNarrative.model,
    getNedaOpenAiLanePolicy("HUMAN_NARRATIVE").model
  );

  const baseJudgeConfig = {
    provider: "openai" as const,
    model: "must-not-route",
    apiKey: "offline-placeholder",
    timeoutMs: 1_000,
    maxInputBytes: 10_000,
    maxAttempts: 2 as const,
    supportsStrictStructuredOutput: true,
  };
  assert.equal(
    resolveSemanticJudgeExecutionConfig(
      "assessment_design",
      baseJudgeConfig
    ).model,
    getNedaOpenAiLanePolicy("ASSESSMENT_DESIGN_JUDGE").model
  );
  assert.equal(
    resolveSemanticJudgeExecutionConfig(
      "candidate_integrity",
      {
        ...baseJudgeConfig,
        model: NEDA_MANUAL_JUDGE_CALIBRATION_MODEL,
      }
    ).model,
    getNedaOpenAiLanePolicy("CANDIDATE_INTEGRITY_JUDGE").model
  );

  assert.equal(
    resolveSemanticJudgeExecutionConfig("assessment_design", {
      ...baseJudgeConfig,
      model: NEDA_MANUAL_JUDGE_CALIBRATION_MODEL,
      modelSelection: "manual_calibration",
    }).model,
    NEDA_MANUAL_JUDGE_CALIBRATION_MODEL
  );
  assert.throws(
    () =>
      resolveSemanticJudgeExecutionConfig("assessment_design", {
        ...baseJudgeConfig,
        model: "gpt-5.6",
        modelSelection: "manual_calibration",
      }),
    /manual judge calibration model must be gpt-5\.6-sol/
  );
  assert.equal(
    resolveManualJudgeCalibrationModel(NEDA_MANUAL_JUDGE_CALIBRATION_MODEL),
    NEDA_MANUAL_JUDGE_CALIBRATION_MODEL
  );
  assert.throws(
    () => resolveManualJudgeCalibrationModel("gpt-5.4-mini-2026-03-17"),
    /manual judge calibration model must be gpt-5\.6-sol/
  );

  const fakeAdapter: SemanticJudgeProviderAdapter = Object.freeze({
    version: "semantic-judge-provider-adapter-v1",
    async execute() {
      return {
        status: "PROVIDER_ERROR",
        retryable: false,
      };
    },
  });
  assert.equal(
    resolveSemanticJudgeExecutionConfig("assessment_design", {
      ...baseJudgeConfig,
      model: "offline-fake-model",
      providerAdapter: fakeAdapter,
    }).model,
    "offline-fake-model",
    "dependency-injected fake model labels must remain available offline"
  );

  const serializedProductionPolicy = JSON.stringify(
    NEDA_OPENAI_MODEL_POLICY
  );
  assert.equal(serializedProductionPolicy.includes('"gpt-5.6"'), false);
  assert.equal(serializedProductionPolicy.includes("gpt-5.6-sol"), false);

  const registryModels = Object.fromEntries(
    getAiPromptRegistry().map((item) => [item.scope, item.model])
  );
  assert.equal(
    registryModels.job_intelligence,
    getNedaOpenAiLanePolicy("JOB_INTELLIGENCE").model
  );
  assert.equal(
    registryModels.evaluation_plan,
    getNedaOpenAiLanePolicy("EVALUATION_PLAN").model
  );
  assert.equal(
    registryModels.scenario_generation,
    getNedaOpenAiLanePolicy("SCENARIO_SUGGESTIONS").model
  );
  assert.equal(
    registryModels.scenario_work_pack,
    getNedaOpenAiLanePolicy("WORK_PACK").model
  );
  assert.equal(
    registryModels.candidate_evaluation,
    getNedaOpenAiLanePolicy("HUMAN_NARRATIVE").model
  );

  console.log("openai-model-policy.test.ts PASS (network calls: 0)");
}

main();
