import assert from "node:assert/strict";
import {
  generateScenarioDataPack,
  resolveScenarioWorkPackProviderEndpoint,
  resolveScenarioWorkPackProviderUrl,
  ScenarioWorkPackTestProviderConfigurationError,
} from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

const PRODUCTION_URL = "https://api.openai.com/v1/responses";
const LOOPBACK_URL = "http://127.0.0.1:43123/v1/responses";

async function main() {
  const originalFetch = globalThis.fetch;
  let fetchCount = 0;
  let externalFetchCount = 0;
  globalThis.fetch = (async (input) => {
    fetchCount += 1;
    const rawUrl =
      typeof input === "string" || input instanceof URL
        ? input.toString()
        : input.url;
    const parsed = new URL(rawUrl);
    const hostname =
      parsed.hostname === "[::1]" ? "::1" : parsed.hostname;
    if (
      parsed.protocol !== "http:" ||
      !["127.0.0.1", "localhost", "::1"].includes(hostname)
    ) {
      externalFetchCount += 1;
    }
    throw new Error("No fetch is permitted in the resolver security test.");
  }) as typeof fetch;

  try {
    const invalidUrls: Array<string | undefined> = [
      undefined,
      "",
      "   ",
      "not-a-url",
      PRODUCTION_URL,
      "https://example.com/v1/responses",
      "http://example.com:8080/v1/responses",
      "http://localhost.example.com:8080/v1/responses",
      "http://127.0.0.1.example.com:8080/v1/responses",
      "http://localhost@evil.example/v1/responses",
      "http://user:password@localhost:8080/v1/responses",
      "file:///private/tmp/provider",
      "data:text/plain,provider",
      "ftp://localhost:8080/v1/responses",
      "ws://localhost:8080/v1/responses",
      "wss://localhost:8080/v1/responses",
      "https://localhost:8080/v1/responses",
      "http://localhost/v1/responses",
      "http://127.0.0.1/v1/responses",
      "http://[::1]/v1/responses",
    ];

    for (const providerUrl of invalidUrls) {
      assert.throws(
        () =>
          resolveScenarioWorkPackProviderUrl({
            NODE_ENV: "test",
            NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
            NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: providerUrl,
          }),
        isSafeConfigurationError
      );
      await assertRequestBoundaryFailsBeforeProvider(providerUrl);
    }

    for (const providerUrl of [
      LOOPBACK_URL,
      "http://localhost:43124/v1/responses",
      "http://[::1]:43125/v1/responses",
    ]) {
      const endpoint = resolveScenarioWorkPackProviderEndpoint({
        NODE_ENV: "test",
        NEDA_SCENARIO_ROUTE_TEST_MODE: "true",
        NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: providerUrl,
      });
      assert.equal(endpoint.mode, "loopback_test");
      assert.equal(endpoint.url, new URL(providerUrl).toString());
    }

    for (const disabledValue of [undefined, "", "0", "false", "yes", "on"]) {
      assert.equal(
        resolveScenarioWorkPackProviderUrl({
          NODE_ENV: "test",
          NEDA_SCENARIO_ROUTE_TEST_MODE: disabledValue,
          NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL:
            "https://example.com/v1/responses",
        }),
        PRODUCTION_URL
      );
    }
    assert.equal(
      resolveScenarioWorkPackProviderUrl({
        NODE_ENV: "production",
        NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
        NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: LOOPBACK_URL,
      }),
      PRODUCTION_URL,
      "the non-production test override must remain disabled in production"
    );

    await assertImportOrderIsNotSecuritySensitive();
    assert.equal(fetchCount, 0);
    assert.equal(externalFetchCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log(
    "work-pack-test-provider-security.test.ts PASS (fetch calls: 0, OpenAI calls: 0, other external calls: 0)"
  );
}

function isSafeConfigurationError(error: unknown) {
  assert.ok(
    error instanceof ScenarioWorkPackTestProviderConfigurationError
  );
  assert.equal(
    error.code,
    "SCENARIO_WORK_PACK_TEST_PROVIDER_CONFIGURATION_ERROR"
  );
  assert.doesNotMatch(error.message, /password|offline-placeholder|api[_ -]?key/i);
  return true;
}

async function assertRequestBoundaryFailsBeforeProvider(
  providerUrl: string | undefined
) {
  let requestWorkPackCount = 0;
  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input: buildAiWorkPackTestInput(),
        env: {
          NODE_ENV: "test",
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "offline-placeholder",
          NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
          NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: providerUrl,
          ENABLE_AI_DEBUG_PAYLOADS: "false",
        },
        cacheEnabled: false,
        requestWorkPack: async () => {
          requestWorkPackCount += 1;
          const output = buildValidAiWorkPackOutput();
          return { ok: true, output, rawOutput: output };
        },
      }),
    isSafeConfigurationError
  );
  assert.equal(requestWorkPackCount, 0);
}

async function assertImportOrderIsNotSecuritySensitive() {
  const previousMode = process.env.NEDA_SCENARIO_ROUTE_TEST_MODE;
  const previousUrl =
    process.env.NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL;
  try {
    process.env.NEDA_SCENARIO_ROUTE_TEST_MODE = "1";
    delete process.env.NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL;
    assert.throws(
      () => resolveScenarioWorkPackProviderUrl(),
      isSafeConfigurationError
    );

    process.env.NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL = LOOPBACK_URL;
    assert.equal(
      resolveScenarioWorkPackProviderUrl(),
      new URL(LOOPBACK_URL).toString()
    );
  } finally {
    restoreEnvironment("NEDA_SCENARIO_ROUTE_TEST_MODE", previousMode);
    restoreEnvironment(
      "NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL",
      previousUrl
    );
  }
}

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

main();
