import { importTaxonomyDataset } from "../lib/role-intelligence/importer";
import type { TaxonomyProviderName } from "../lib/role-intelligence/types";

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const provider = providerFromArgs(args);
  const source = args.source;
  if (!source) {
    throw new Error("Missing --source <file-or-directory>");
  }
  const result = await importTaxonomyDataset({
    provider,
    source,
    dryRun: args["dry-run"] === "true" || args.dryRun === "true",
    activate: args.activate === "true",
    version: args.version,
  });
  console.log(JSON.stringify(result, null, 2));
}

function providerFromArgs(args: Record<string, string | undefined>) {
  const raw = args.provider ?? process.env.TAXONOMY_PROVIDER;
  if (raw === "esco" || raw === "onet") return raw as Exclude<TaxonomyProviderName, "neda">;
  throw new Error("Missing or invalid provider. Use --provider esco|onet.");
}

function parseArgs(values: string[]) {
  const result: Record<string, string | undefined> = {};
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (!value.startsWith("--")) continue;
    const key = value.slice(2);
    const next = values[index + 1];
    if (!next || next.startsWith("--")) {
      result[key] = "true";
    } else {
      result[key] = next;
      index += 1;
    }
  }
  return result;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
