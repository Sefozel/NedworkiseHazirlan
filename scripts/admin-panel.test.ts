import assert from "node:assert/strict";
import { getAdminDashboardStats } from "../lib/admin/admin-dashboard-data";
import { getAiPromptRegistry } from "../lib/admin/ai-prompt-registry";
import { redactSecrets } from "../lib/admin/admin-utils";
import { prisma } from "../lib/prisma";

async function main() {
  const redacted = redactSecrets({
    apiKey: "sk-test",
    nested: { authorization: "Bearer secret", ok: true },
    array: [{ password: "hidden" }],
  }) as Record<string, unknown>;
  assert.equal(redacted.apiKey, "[REDACTED]");
  assert.deepEqual((redacted.nested as Record<string, unknown>).authorization, "[REDACTED]");
  assert.equal(((redacted.array as Array<Record<string, unknown>>)[0]).password, "[REDACTED]");

  const registry = getAiPromptRegistry();
  assert.ok(registry.length >= 4, "AI prompt registry should expose core scopes");
  const serialized = JSON.stringify(registry);
  assert.doesNotMatch(serialized, /sk-[A-Za-z0-9]/);
  assert.doesNotMatch(serialized, /OPENAI_API_KEY/);

  const dashboard = await getAdminDashboardStats();
  assert.ok(dashboard.generatedAt);
  assert.ok(dashboard.cards.totalCompanies >= 0);
  assert.ok(Array.isArray(dashboard.charts.sectorDistribution));
  assert.ok(Array.isArray(dashboard.charts.workPackSourceDistribution));

  console.log("admin-panel tests passed");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
