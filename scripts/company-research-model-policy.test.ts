import assert from "node:assert/strict";
import { researchCompanyContext } from "../lib/company-research";

async function main() {
  let requestBody: Record<string, unknown> | null = null;
  const result = await researchCompanyContext({
    companyName: "Offline Fixture Company",
    jobText: "Offline Fixture Company is hiring a Backend Engineer.",
    env: {
      OPENAI_API_KEY: "offline-placeholder",
      COMPANY_RESEARCH_MODEL: "must-not-route",
      JOB_INTELLIGENCE_MODEL: "must-not-route-from-job-lane",
    },
    fetchImpl: async (_url, init) => {
      requestBody = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({ error: { message: "offline fixture" } }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    },
  });

  assert.equal(result.status, "failed");
  assert.equal(result.model, "gpt-5.4-mini-2026-03-17");
  // TS'in akış analizi fetchImpl closure'ındaki atamayı göremiyor ve değişkeni
  // null'a daraltıyor; ?. sonrası dal never oluyor. Bildirilen tipi geri veriyoruz.
  const captured = requestBody as Record<string, unknown> | null;
  assert.equal(captured?.model, "gpt-5.4-mini-2026-03-17");
  assert.deepEqual(captured?.reasoning, { effort: "low" });
  console.log(
    "company-research-model-policy.test.ts PASS (network calls: 0)"
  );
}

main();
