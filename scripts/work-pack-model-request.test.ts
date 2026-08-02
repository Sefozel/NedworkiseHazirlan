import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { generateScenarioDataPack } from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

type ProviderCaseOptions = {
  listenHost: string;
  urlHost: string;
  input: ScenarioDataPackBuildInput;
  outputs: unknown[];
};

async function main() {
  const originalFetch = globalThis.fetch;
  const fetchedUrls: string[] = [];
  const externalUrls: string[] = [];
  globalThis.fetch = (async (input, init) => {
    const rawUrl =
      typeof input === "string" || input instanceof URL
        ? input.toString()
        : input.url;
    const parsed = new URL(rawUrl);
    const hostname =
      parsed.hostname === "[::1]" ? "::1" : parsed.hostname;
    fetchedUrls.push(parsed.toString());
    if (
      parsed.protocol !== "http:" ||
      !["127.0.0.1", "localhost", "::1"].includes(hostname)
    ) {
      externalUrls.push(parsed.toString());
      throw new Error(
        "Offline Work Pack test blocked a non-loopback fetch before network I/O."
      );
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  let localRequestCount = 0;
  let ipv6SkippedReason: string | undefined;
  try {
    const basicInput = buildAiWorkPackTestInput();
    const basicOutput = buildValidAiWorkPackOutput();
    const ipv4 = await runProviderCase({
      listenHost: "127.0.0.1",
      urlHost: "127.0.0.1",
      input: basicInput,
      outputs: [basicOutput],
    });
    localRequestCount += ipv4.requests.length;
    assertSingleModelRequest(ipv4.requests);

    const localhost = await runProviderCase({
      listenHost: "localhost",
      urlHost: "localhost",
      input: basicInput,
      outputs: [basicOutput],
    });
    localRequestCount += localhost.requests.length;
    assertSingleModelRequest(localhost.requests);

    try {
      const ipv6 = await runProviderCase({
        listenHost: "::1",
        urlHost: "[::1]",
        input: basicInput,
        outputs: [basicOutput],
      });
      localRequestCount += ipv6.requests.length;
      assertSingleModelRequest(ipv6.requests);
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "";
      if (!["EAFNOSUPPORT", "EADDRNOTAVAIL"].includes(code)) throw error;
      ipv6SkippedReason = code;
    }

    assert.equal(externalUrls.length, 0);
    assert.equal(
      fetchedUrls.length,
      localRequestCount,
      "every allowed fetch must terminate at the captured fake provider"
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log(
    `work-pack-model-request.test.ts PASS (OpenAI calls: 0, other external calls: 0, loopback fake-provider calls: ${localRequestCount}, IPv6: ${
      ipv6SkippedReason ? `SKIP ${ipv6SkippedReason}` : "PASS"
    })`
  );
}

async function runProviderCase({
  listenHost,
  urlHost,
  input,
  outputs,
}: ProviderCaseOptions) {
  const requests: Array<Record<string, unknown>> = [];
  const server = createServer(async (request, response) => {
    try {
      assert.equal(request.method, "POST");
      assert.equal(request.url, "/v1/responses");
      const chunks: Buffer[] = [];
      for await (const chunk of request) {
        chunks.push(Buffer.from(chunk));
      }
      requests.push(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      const output = outputs[requests.length - 1];
      assert.notEqual(
        output,
        undefined,
        "fake provider received an unexpected extra request"
      );
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          id: `offline-work-pack-response-${requests.length}`,
          status: "completed",
          output_text: JSON.stringify(output),
          usage: { input_tokens: 0, output_tokens: 0, total_tokens: 0 },
        })
      );
    } catch (error) {
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, listenHost, () => resolve());
  });

  try {
    const address = server.address() as AddressInfo;
    const providerUrl = `http://${urlHost}:${address.port}/v1/responses`;
    const result = await generateScenarioDataPack({
      input,
      env: {
        NODE_ENV: "test",
        AI_SCENARIO_PROVIDER: "openai",
        OPENAI_API_KEY: "offline-placeholder",
        AI_SCENARIO_MODEL: "scenario-lane-must-not-route",
        SCENARIO_CASE_MODEL: "legacy-case-model-must-not-route",
        SCENARIO_ARTIFACT_MODEL: "legacy-artifact-model-must-not-route",
        NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
        NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: providerUrl,
        ENABLE_AI_DEBUG_PAYLOADS: "false",
      },
      cacheEnabled: false,
    });
    assert.equal(result.generationMetadata.source, "AI_GENERATED");
    assert.equal(result.generationMetadata.model, "gpt-5.6-terra");
    return { requests };
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function assertSingleModelRequest(
  requests: Array<Record<string, unknown>>
) {
  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.model, "gpt-5.6-terra");
  assert.deepEqual(requests[0]?.reasoning, { effort: "medium" });
}

main();
