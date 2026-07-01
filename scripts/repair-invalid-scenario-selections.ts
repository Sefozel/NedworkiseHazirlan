import { readFileSync } from "node:fs";
import { prisma } from "../lib/prisma";

type Args = {
  analysisId?: string;
  apply: boolean;
};

function parseArgs(argv: string[]): Args {
  const args: Args = { apply: false };
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === "--apply") {
      args.apply = true;
      continue;
    }
    if (item === "--analysis-id") {
      args.analysisId = argv[index + 1];
      index += 1;
      continue;
    }
    if (item.startsWith("--analysis-id=")) {
      args.analysisId = item.slice("--analysis-id=".length);
    }
  }
  return args;
}

function assertSchemaModels() {
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  for (const modelName of ["JobAnalysis", "ScenarioSuggestion", "ScenarioPackage"]) {
    if (!new RegExp(`model\\s+${modelName}\\s+\\{`).test(schema)) {
      throw new Error(`[SCENARIO SELECTION REPAIR] missing Prisma model: ${modelName}`);
    }
  }
}

function assertSafeApply() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const nodeEnv = process.env.NODE_ENV ?? "";
  const remotePostgres =
    /^postgres(?:ql)?:\/\//i.test(databaseUrl) &&
    !/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(databaseUrl);
  const productionLike =
    nodeEnv === "production" ||
    remotePostgres ||
    /prod|production|neon|supabase|railway|render|aws|rds/i.test(databaseUrl);
  if (productionLike) {
    throw new Error(
      "[SCENARIO SELECTION REPAIR] refusing --apply against production-like DATABASE_URL"
    );
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  assertSchemaModels();
  if (args.apply) assertSafeApply();

  const selectedSuggestions = await prisma.scenarioSuggestion.findMany({
    where: {
      isSelected: true,
      ...(args.analysisId ? { jobAnalysisId: args.analysisId } : {}),
    },
    orderBy: { selectedAt: "asc" },
    include: {
      jobAnalysis: {
        select: {
          id: true,
          jobTitle: true,
          scenarioPackage: {
            select: { id: true, sourceScenarioSuggestionId: true },
          },
        },
      },
    },
  });

  let invalidCount = 0;
  let clearedCount = 0;
  for (const suggestion of selectedSuggestions) {
    const pkg = suggestion.jobAnalysis.scenarioPackage;
    const invalid = !pkg;
    const status = invalid ? "invalid_partial_selection" : "valid_selected_package";
    console.log(
      `[SCENARIO SELECTION REPAIR] analysisId=${suggestion.jobAnalysisId} suggestionId=${suggestion.id} status=${status} packageId=${pkg?.id ?? "none"} title=${JSON.stringify(suggestion.title)}`
    );
    if (!invalid) continue;
    invalidCount += 1;
    if (args.apply) {
      await prisma.scenarioSuggestion.update({
        where: { id: suggestion.id },
        data: { isSelected: false, selectedAt: null },
      });
      clearedCount += 1;
      console.log(
        `[SCENARIO SELECTION REPAIR] analysisId=${suggestion.jobAnalysisId} suggestionId=${suggestion.id} action=cleared`
      );
    }
  }

  console.log(
    `[SCENARIO SELECTION REPAIR] mode=${args.apply ? "apply" : "dry-run"} scanned=${selectedSuggestions.length} invalid=${invalidCount} cleared=${clearedCount}`
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
