import { regenerateScenarioDataPackForPackage } from "../lib/scenario-packages-db";

type Args = {
  packageId?: string;
  bypassCache: boolean;
};

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.packageId) {
    throw new Error(
      "Missing --package-id. Usage: npm run scenario-pack:regenerate -- --package-id <id> [--bypass-cache]"
    );
  }
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_SCENARIO_PACK_REGENERATE !== "true"
  ) {
    throw new Error(
      "Refusing to regenerate scenario pack in production without ALLOW_SCENARIO_PACK_REGENERATE=true"
    );
  }

  console.info("[SCENARIO PACK REGENERATE] starting", {
    packageId: args.packageId,
    bypassCache: args.bypassCache,
  });
  const { before, after } = await regenerateScenarioDataPackForPackage(
    args.packageId,
    { bypassCache: args.bypassCache }
  );
  console.info("[SCENARIO PACK REGENERATE] completed", {
    packageId: after.id,
    title: after.title,
    previousSource: before.scenarioDataPackSource ?? null,
    newSource: after.scenarioDataPackSource ?? null,
    model: after.scenarioDataPackGenerationMetadata?.model ?? null,
    generatedAt: after.scenarioDataPackGeneratedAt ?? null,
    cacheStatus: after.scenarioDataPackGenerationMetadata?.cacheStatus ?? null,
    repairCount: after.scenarioDataPackGenerationMetadata?.repairCount ?? null,
    fallbackReason:
      after.scenarioDataPackGenerationMetadata?.fallbackReason ?? null,
  });
}

function parseArgs(argv: string[]): Args {
  const args: Args = { bypassCache: false };
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === "--package-id") {
      args.packageId = argv[index + 1];
      index += 1;
    } else if (item.startsWith("--package-id=")) {
      args.packageId = item.slice("--package-id=".length);
    } else if (item === "--bypass-cache") {
      args.bypassCache = true;
    }
  }
  return args;
}

main().catch((error) => {
  console.error("[SCENARIO PACK REGENERATE] failed", {
    message: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
