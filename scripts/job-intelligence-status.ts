import { loadEnvConfig } from "@next/env";
import { getJobIntelligenceStatusSummary } from "../lib/job-intelligence/runs";
import { prisma } from "../lib/prisma";

loadEnvConfig(process.cwd());

async function main() {
  const summary = await getJobIntelligenceStatusSummary();
  console.log(JSON.stringify(summary, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
