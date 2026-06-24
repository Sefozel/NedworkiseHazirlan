import { prisma } from "../lib/prisma";
import {
  buildOpenAiCallCacheKey,
  writeOpenAiCallCache,
} from "../lib/ai-call-cache";
import {
  buildJobIntelligenceInputFromRawText,
  type AiJobAnalysisDraft,
} from "../lib/ai-job-analysis/draft";
import { buildJobIntelligenceCacheIdentity } from "../lib/job-intelligence/cache";
import { getJobIntelligenceConfig } from "../lib/job-intelligence/config";
import { validateJobIntelligenceOutput } from "../lib/job-intelligence/schema";
import { buildJobIntelligenceInputHash } from "../lib/job-intelligence/input";

type BackfillStats = {
  scanned: number;
  eligible: number;
  skipped: number;
  skippedSchemaOrVersion: number;
  skippedMissingContext: number;
  skippedContaminationRisk: number;
  skippedDuplicate: number;
  created: number;
  dryRun: boolean;
};

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const dryRun = args["dry-run"] === true;
  const config = getJobIntelligenceConfig();
  const rows = await prisma.jobAnalysis.findMany({
    where: {
      OR: [
        { aiJobAnalysisDraftJson: { not: null } },
        {
          jobIntelligenceRuns: {
            some: {
              status: "completed",
              outputJson: { not: null },
            },
          },
        },
      ],
    },
    include: {
      companyProfile: true,
      jobIntelligenceRuns: {
        where: {
          status: "completed",
          outputJson: { not: null },
        },
        orderBy: [{ completedAt: "desc" }, { createdAt: "desc" }],
      },
    },
  });

  const stats: BackfillStats = {
    scanned: rows.length,
    eligible: 0,
    skipped: 0,
    skippedSchemaOrVersion: 0,
    skippedMissingContext: 0,
    skippedContaminationRisk: 0,
    skippedDuplicate: 0,
    created: 0,
    dryRun,
  };

  for (const row of rows) {
    const context = {
      jobAnalysisId: row.id,
      companyProfileId: row.companyProfileId,
    };
    if (!row.jobPostText?.trim()) {
      skip(stats, "skippedMissingContext", context, "missing_raw_job_text");
      continue;
    }
    if (!hasCompleteCompanyContext(row.companyProfile)) {
      skip(stats, "skippedMissingContext", context, "missing_company_context");
      continue;
    }

    const run = row.jobIntelligenceRuns.find(
      (candidate) =>
        candidate.modelRequested === config.model &&
        candidate.promptVersion === config.promptVersion &&
        candidate.schemaVersion === config.schemaVersion &&
        candidate.reasoningEffort === config.reasoningEffort
    );
    if (!run?.outputJson) {
      const draft = parseDraft(row.aiJobAnalysisDraftJson);
      const draftReason = draft
        ? "missing_exact_completed_run_for_current_prompt_version"
        : "missing_schema_valid_ai_job_analysis_draft";
      skip(stats, "skippedSchemaOrVersion", context, draftReason);
      continue;
    }

    let rawOutput: unknown;
    try {
      rawOutput = JSON.parse(run.outputJson);
    } catch {
      skip(stats, "skippedSchemaOrVersion", context, "run_output_json_invalid");
      continue;
    }
    const validated = validateJobIntelligenceOutput(rawOutput);
    if (!validated.success) {
      skip(stats, "skippedSchemaOrVersion", context, "run_output_schema_invalid");
      continue;
    }

    const input = buildJobIntelligenceInputFromRawText({
      rawJobPostText: row.jobPostText,
      accountCompanyContext: {
        name: row.companyProfile.companyName,
        sector: row.companyProfile.sector,
        productType: row.companyProfile.productType,
        targetUsers: splitTargetUsers(row.companyProfile.targetUsers),
        publicDescription: row.companyProfile.companyDescription,
      },
    });
    const recomputedInputHash = buildJobIntelligenceInputHash({ input, config });
    if (run.inputHash !== recomputedInputHash) {
      skip(stats, "skippedSchemaOrVersion", context, "input_hash_mismatch");
      continue;
    }

    if (hasContextContaminationRisk(row.jobPostText, validated.data)) {
      skip(stats, "skippedContaminationRisk", context, "context_contamination_risk");
      continue;
    }

    const identity = buildJobIntelligenceCacheIdentity({ input, config });
    const cacheKey = buildOpenAiCallCacheKey(identity);
    const existing = await prisma.openAiCallCache.findUnique({
      where: { cacheKey },
      select: { id: true },
    });
    if (existing) {
      stats.skippedDuplicate += 1;
      log("skipped", context, "duplicate_cache_key");
      continue;
    }

    stats.eligible += 1;
    if (dryRun) {
      log("skipped", context, "dry_run_eligible");
      continue;
    }

    const write = await writeOpenAiCallCache({
      identity,
      responseJson: validated.data,
      metadataJson: {
        backfilledFrom: "JobIntelligenceRun",
        jobIntelligenceRunId: run.id,
        openaiResponseId: run.openaiResponseId,
        usage: safeJson(run.usageJson),
      },
    });
    if (write.status === "created") {
      stats.created += 1;
      log("created", context, "created");
    } else {
      stats.skippedDuplicate += 1;
      log("skipped", context, write.status);
    }
  }

  stats.skipped =
    stats.skippedSchemaOrVersion +
    stats.skippedMissingContext +
    stats.skippedContaminationRisk +
    stats.skippedDuplicate;
  console.log("[AI CACHE BACKFILL] summary", JSON.stringify(stats, null, 2));
  await prisma.$disconnect();
}

function parseArgs(args: string[]) {
  const out: Record<string, boolean | string> = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = args[index + 1];
    if (!next || next.startsWith("--")) {
      out[key] = true;
    } else {
      out[key] = next;
      index += 1;
    }
  }
  return out;
}

function hasCompleteCompanyContext(companyProfile: {
  companyName: string;
  sector: string;
  productType: string;
  targetUsers: string;
  companyDescription: string;
}) {
  return Boolean(
    companyProfile.companyName?.trim() &&
      companyProfile.sector?.trim() &&
      companyProfile.productType?.trim() &&
      companyProfile.targetUsers?.trim() &&
      companyProfile.companyDescription?.trim()
  );
}

function parseDraft(value: string | null): AiJobAnalysisDraft | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<AiJobAnalysisDraft>;
    if (
      parsed?.schemaVersion === "ai-job-analysis-v2" &&
      parsed.rawOpenAiSnapshot &&
      validateJobIntelligenceOutput(parsed.rawOpenAiSnapshot).success
    ) {
      return parsed as AiJobAnalysisDraft;
    }
  } catch {
    return null;
  }
  return null;
}

function hasContextContaminationRisk(rawJobText: string, output: unknown) {
  const raw = rawJobText.toLocaleLowerCase("en-US");
  const rendered = JSON.stringify(output).toLocaleLowerCase("en-US");
  const suspicious = [
    "patroni",
    "ha cluster",
    "backup/recovery",
    "backup recovery",
    "replication lag",
    "database administrator",
    "dba",
  ];
  for (const phrase of suspicious) {
    if (!rendered.includes(phrase)) continue;
    if (raw.includes(phrase)) continue;
    if (
      (phrase === "database administrator" || phrase === "dba") &&
      /\b(database administrator|dba|backup|recovery|replication|failover|cluster|on-call|monitoring)\b/i.test(
        rawJobText
      )
    ) {
      continue;
    }
    return true;
  }
  return false;
}

function splitTargetUsers(value: string) {
  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function skip(
  stats: BackfillStats,
  key:
    | "skippedSchemaOrVersion"
    | "skippedMissingContext"
    | "skippedContaminationRisk",
  context: Record<string, string>,
  reason: string
) {
  stats[key] += 1;
  log("skipped", context, reason);
}

function log(
  status: "created" | "skipped",
  context: Record<string, string>,
  reason: string
) {
  console.log(
    `[AI CACHE BACKFILL] scope=job_intelligence status=${status} reason=${reason}`,
    context
  );
}

function safeJson(value: string | null) {
  if (!value) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

main().catch(async (error) => {
  console.error("[AI CACHE BACKFILL] failed", error);
  await prisma.$disconnect();
  process.exit(1);
});
