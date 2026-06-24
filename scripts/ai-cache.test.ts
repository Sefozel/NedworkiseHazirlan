import assert from "node:assert/strict";
import {
  buildOpenAiCallCacheKey,
  isOpenAiCacheBypass,
  sha256Json,
} from "../lib/ai-call-cache";
import { buildEvaluationPlanCacheIdentity } from "../lib/evaluation-framework/cache";
import { getEvaluationPlanConfig } from "../lib/evaluation-framework/env";
import { buildEvaluationPlanInput } from "../lib/evaluation-framework/input";

function main() {
  assertOpenAiCacheKeyChangesOnCriticalDimensions();
  assertEvaluationIntentChangesPlanCacheKey();
  assertBypassFlagParsing();
  console.log("ai-cache.test.ts PASS");
}

function assertOpenAiCacheKeyChangesOnCriticalDimensions() {
  const base = {
    cacheScope: "job_intelligence" as const,
    inputHash: "input-hash",
    model: "gpt-5.4-mini",
    promptVersion: "prompt-v1",
    schemaVersion: "schema-v1",
    frameworkVersion: "catalog-v1",
    companyContextHash: sha256Json({ company: "NEDA", sector: "Other" }),
    jobTextHash: sha256Json("Full Stack Developer"),
    payloadHash: sha256Json({ raw: "payload" }),
  };
  const key = buildOpenAiCallCacheKey(base);
  assert.notEqual(buildOpenAiCallCacheKey({ ...base, model: "gpt-5.4" }), key);
  assert.notEqual(
    buildOpenAiCallCacheKey({ ...base, promptVersion: "prompt-v2" }),
    key
  );
  assert.notEqual(
    buildOpenAiCallCacheKey({ ...base, schemaVersion: "schema-v2" }),
    key
  );
  assert.notEqual(
    buildOpenAiCallCacheKey({
      ...base,
      companyContextHash: sha256Json({ company: "NEDA", sector: "SaaS" }),
    }),
    key
  );
}

function assertEvaluationIntentChangesPlanCacheKey() {
  const config = getEvaluationPlanConfig({
    OPENAI_API_KEY: "test-key",
    EVALUATION_PLAN_MODEL: "gpt-5.4-mini",
  });
  const common = {
    approvedJobAnalysisId: "job-1",
    jobTitle: "Full Stack Developer",
    roleFamily: "Full-stack",
    specialization: "JavaScript Full Stack",
    seniority: "Mid",
    sector: "Other",
    productType: "Software platform",
    targetUsers: ["Engineering teams"],
    realJobProblem: "Build reliable full-stack features",
    responsibilities: ["Build React and Node.js features"],
    coreSkills: ["React", "Node.js", "REST API"],
    supportingSkills: ["SQL"],
    preferredSkills: ["AI integration"],
    model: config.model,
  };
  const balanced = buildEvaluationPlanCacheIdentity({
    input: buildEvaluationPlanInput({
      ...common,
      evaluationIntent: "balanced_evidence",
    }),
    config,
  });
  const quick = buildEvaluationPlanCacheIdentity({
    input: buildEvaluationPlanInput({
      ...common,
      evaluationIntent: "quick_screening",
    }),
    config,
  });
  assert.notEqual(
    buildOpenAiCallCacheKey(balanced),
    buildOpenAiCallCacheKey(quick)
  );
}

function assertBypassFlagParsing() {
  assert.equal(isOpenAiCacheBypass({ forceRefresh: true }), true);
  assert.equal(isOpenAiCacheBypass({ bypassCache: true }), true);
  assert.equal(isOpenAiCacheBypass({ forceRefresh: false }), false);
  assert.equal(isOpenAiCacheBypass(null), false);
}

main();
