import { prisma } from "../lib/prisma";
import { inspectJobIntelligenceRun } from "../lib/job-intelligence/runs";

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args["job-analysis-id"]) {
    throw new Error("Usage: npm run job-intelligence:inspect -- --job-analysis-id <id>");
  }
  const inspection = await inspectJobIntelligenceRun(args["job-analysis-id"]);
  console.log(JSON.stringify(inspection, null, 2));
}

function parseArgs(argv: string[]) {
  const args: Record<string, string> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      args[key] = "true";
      continue;
    }
    args[key] = next;
    index += 1;
  }
  return args;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
