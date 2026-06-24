import { createHash } from "node:crypto";
import type { SavedJobAnalysis } from "@/lib/job-analysis-db";
import {
  buildEvidenceCatalog,
  toModelEvidenceCatalog,
} from "@/lib/job-intelligence/evidence-catalog";
import type {
  JobIntelligenceConfig,
  JobIntelligenceInput,
} from "@/lib/job-intelligence/types";

export function buildJobIntelligenceInput(
  analysis: SavedJobAnalysis
): JobIntelligenceInput {
  const catalog = buildEvidenceCatalog(analysis.jobPostText);
  return {
    jobPosting: {
      rawText: analysis.jobPostText,
      sourceType: "pasted_text",
      evidenceCatalog: toModelEvidenceCatalog(catalog),
    },
    accountCompanyContext: {
      name: analysis.companyName || null,
      sector: analysis.sector || null,
      productType: analysis.productType || null,
      targetUsers: splitTargetUsers(analysis.targetUsers),
      publicDescription: analysis.companyDescription || null,
    },
    analysisContext: {
      accountCompanyMayDifferFromPostingCompany: true,
      mode: "shadow",
    },
  };
}

export function buildJobIntelligenceInputHash({
  input,
  config,
}: {
  input: JobIntelligenceInput;
  config: Pick<
    JobIntelligenceConfig,
    "model" | "reasoningEffort" | "promptVersion" | "schemaVersion"
  >;
}) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        normalizedJobText: normalizeJobTextForHash(input.jobPosting.rawText),
        evidenceCatalogVersion: input.jobPosting.evidenceCatalog?.catalogVersion,
        evidenceCatalogSourceHash: input.jobPosting.evidenceCatalog?.sourceHash,
        accountCompanyContext: normalizeAccountCompanyContext(
          input.accountCompanyContext
        ),
        modelRequested: config.model,
        reasoningEffort: config.reasoningEffort,
        promptVersion: config.promptVersion,
        schemaVersion: config.schemaVersion,
      })
    )
    .digest("hex");
}

export function normalizeJobTextForHash(value: string) {
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

function normalizeAccountCompanyContext(
  value: JobIntelligenceInput["accountCompanyContext"]
) {
  return {
    name: value.name?.trim() || null,
    sector: value.sector?.trim() || null,
    productType: value.productType?.trim() || null,
    targetUsers: value.targetUsers.map((item) => item.trim()).filter(Boolean),
    publicDescription: value.publicDescription?.trim() || null,
  };
}

function splitTargetUsers(value: string) {
  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);
}
