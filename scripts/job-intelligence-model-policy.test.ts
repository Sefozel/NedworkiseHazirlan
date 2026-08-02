import assert from "node:assert/strict";
import { buildJobIntelligenceCacheIdentity } from "../lib/job-intelligence/cache";
import { getJobIntelligenceConfig } from "../lib/job-intelligence/config";
import { requestJobIntelligence } from "../lib/job-intelligence/openai-client";
import type { JobIntelligenceInput } from "../lib/job-intelligence/types";

async function main() {
  const config = getJobIntelligenceConfig({
    OPENAI_JOB_INTELLIGENCE_MODE: "shadow",
    OPENAI_API_KEY: "offline-placeholder",
    JOB_INTELLIGENCE_MODEL: "must-not-route",
    JOB_INTELLIGENCE_REASONING_EFFORT: "low",
  });
  assert.equal(config.model, "gpt-5.4-mini-2026-03-17");
  assert.equal(config.reasoningEffort, "medium");
  const input = sampleInput();
  const cacheIdentity = buildJobIntelligenceCacheIdentity({ input, config });
  assert.equal(cacheIdentity.model, config.model);
  assert.notEqual(
    cacheIdentity.inputHash,
    buildJobIntelligenceCacheIdentity({
      input,
      config: { ...config, reasoningEffort: "low" },
    }).inputHash,
    "reasoning effort must participate in the Job Intelligence cache identity"
  );

  const requests: Array<Record<string, unknown>> = [];
  let attempt = 0;
  const result = await requestJobIntelligence(input, config, {
    sleep: async () => undefined,
    fetchImpl: async (_url, init) => {
      requests.push(JSON.parse(String(init?.body)));
      attempt += 1;
      return new Response(
        JSON.stringify({
          error: {
            code: attempt === 1 ? "rate_limit" : "invalid_request",
            message: "offline fixture",
          },
        }),
        {
          status: attempt === 1 ? 429 : 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    },
  });

  assert.equal(result.ok, false);
  assert.equal(requests.length, 2);
  assert.deepEqual(
    requests.map((request) => request.model),
    ["gpt-5.4-mini-2026-03-17", "gpt-5.4-mini-2026-03-17"]
  );
  assert.deepEqual(
    requests.map((request) => request.reasoning),
    [{ effort: "medium" }, { effort: "medium" }]
  );
  console.log(
    "job-intelligence-model-policy.test.ts PASS (network calls: 0)"
  );
}

function sampleInput(): JobIntelligenceInput {
  return {
    jobPosting: {
      rawText:
        "Title: Backend Engineer. Required TypeScript, REST API and SQL.",
      sourceType: "pasted_text",
    },
    accountCompanyContext: {
      name: "Offline Fixture Company",
      sector: "Software",
      productType: "Platform",
      targetUsers: ["Engineering teams"],
      publicDescription: "Offline fixture.",
    },
    analysisContext: {
      accountCompanyMayDifferFromPostingCompany: true,
      mode: "shadow",
    },
  };
}

main();
