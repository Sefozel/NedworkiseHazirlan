import { getJobAnalysisById } from "@/lib/job-analysis-db";
import { buildEvidenceCatalog } from "@/lib/job-intelligence/evidence-catalog";
import { validateDeterministicFacts } from "@/lib/job-intelligence/deterministic-facts";
import { verifyEvidenceItems } from "@/lib/job-intelligence/evidence-verifier";
import {
  JOB_INTELLIGENCE_VALIDATION_VERSION,
  type EvidenceValidationMetrics,
  type JobIntelligenceValidationReport,
  type ValidationResult,
} from "@/lib/job-intelligence/validation-types";
import { prisma } from "@/lib/prisma";

export async function validateJobIntelligenceRun({
  runId,
  forceNew = false,
}: {
  runId: string;
  forceNew?: boolean;
}) {
  const existingRun = await prisma.jobIntelligenceRun.findUnique({
    where: { id: runId },
  });
  if (!existingRun) throw new Error("Job intelligence run not found");
  if (existingRun.status !== "completed" || !existingRun.outputJson) {
    throw new Error("Job intelligence run must be completed with outputJson before validation");
  }
  const analysis = await getJobAnalysisById(existingRun.jobAnalysisId);
  if (!analysis) throw new Error("Job analysis not found for validation");
  const catalogStarted = Date.now();
  const catalog = buildEvidenceCatalog(analysis.jobPostText);
  const catalogBuildMs = Date.now() - catalogStarted;

  const existing = await prisma.jobIntelligenceValidationRun.findUnique({
    where: {
      jobIntelligenceRunId_validationVersion_catalogVersion: {
        jobIntelligenceRunId: runId,
        validationVersion: JOB_INTELLIGENCE_VALIDATION_VERSION,
        catalogVersion: catalog.catalogVersion,
      },
    },
  });
  if (existing && !forceNew) return existing;

  const validationRun = await prisma.jobIntelligenceValidationRun.upsert({
    where: {
      jobIntelligenceRunId_validationVersion_catalogVersion: {
        jobIntelligenceRunId: runId,
        validationVersion: JOB_INTELLIGENCE_VALIDATION_VERSION,
        catalogVersion: catalog.catalogVersion,
      },
    },
    create: {
      jobIntelligenceRunId: runId,
      validationVersion: JOB_INTELLIGENCE_VALIDATION_VERSION,
      catalogVersion: catalog.catalogVersion,
      status: "processing",
    },
    update: forceNew
      ? {
          status: "processing",
          reportJson: null,
          metricsJson: null,
          errorCode: null,
          errorMessage: null,
          completedAt: null,
        }
      : {},
  });

  try {
    const output = JSON.parse(existingRun.outputJson);
    const report = buildValidationReport({
      jobIntelligenceRunId: runId,
      output,
      catalogBuildMs,
      catalog,
      schemaVersion: existingRun.schemaVersion,
    });
    return await prisma.jobIntelligenceValidationRun.update({
      where: { id: validationRun.id },
      data: {
        status: "completed",
        reportJson: JSON.stringify(report),
        metricsJson: JSON.stringify(report.metrics),
        errorCode: null,
        errorMessage: null,
        completedAt: new Date(),
      },
    });
  } catch (error) {
    return await prisma.jobIntelligenceValidationRun.update({
      where: { id: validationRun.id },
      data: {
        status: "failed",
        errorCode: "VALIDATION_FAILED",
        errorMessage: error instanceof Error ? error.message.slice(0, 500) : "Validation failed.",
        completedAt: new Date(),
      },
    });
  }
}

export async function getLatestValidationReport(jobIntelligenceRunId: string) {
  const row = await prisma.jobIntelligenceValidationRun.findFirst({
    where: { jobIntelligenceRunId, status: "completed" },
    orderBy: { completedAt: "desc" },
  });
  if (!row?.reportJson) return null;
  try {
    return JSON.parse(row.reportJson) as JobIntelligenceValidationReport;
  } catch {
    return null;
  }
}

export function buildValidationReport({
  jobIntelligenceRunId,
  output,
  catalog,
  catalogBuildMs,
  schemaVersion,
}: {
  jobIntelligenceRunId: string;
  output: unknown;
  catalog: ReturnType<typeof buildEvidenceCatalog>;
  catalogBuildMs: number;
  schemaVersion: string;
}): JobIntelligenceValidationReport {
  const quoteStarted = Date.now();
  const { evidenceItems, fieldValidations } = verifyEvidenceItems(output, catalog);
  const quoteVerificationMs = Date.now() - quoteStarted;
  const factStarted = Date.now();
  const deterministicFacts = validateDeterministicFacts(output, catalog);
  const deterministicFactMs = Date.now() - factStarted;
  const metrics = buildMetrics({
    evidenceItems,
    catalogBuildMs,
    quoteVerificationMs,
    deterministicFactMs,
  });
  const evidenceResult = resultFromEvidence(metrics, evidenceItems);
  const deterministicFactResult = resultFromFacts(deterministicFacts);
  const semanticResult: ValidationResult = {
    passed: true,
    score: 1,
    violations: ["Semantic expectations are evaluated in the fixture harness."],
  };
  const overallResult: ValidationResult = {
    passed:
      semanticResult.passed &&
      evidenceResult.passed &&
      deterministicFactResult.passed,
    score:
      Math.round(
        ((semanticResult.score + evidenceResult.score + deterministicFactResult.score) / 3) *
          1000
      ) / 1000,
    violations: [
      ...semanticResult.violations.filter((item) => !semanticResult.passed || item.startsWith("Semantic")),
      ...evidenceResult.violations,
      ...deterministicFactResult.violations,
    ],
  };
  return {
    validationVersion: JOB_INTELLIGENCE_VALIDATION_VERSION,
    catalogVersion: catalog.catalogVersion,
    jobIntelligenceRunId,
    semanticResult,
    evidenceResult,
    deterministicFactResult,
    overallResult,
    evidenceItems,
    fieldValidations,
    deterministicFacts,
    metrics,
    warnings: [
      ...(schemaVersion === "job-intelligence-v1"
        ? [
            {
              code: "legacy_without_span_ids",
              message:
                "Legacy v1 output does not include sourceSpanId; validation searched the catalog globally where possible.",
            },
          ]
        : []),
    ],
  };
}

function buildMetrics({
  evidenceItems,
  catalogBuildMs,
  quoteVerificationMs,
  deterministicFactMs,
}: {
  evidenceItems: Array<{
    matchStatus: string;
    isVerified: boolean;
    violationCategory: string;
  }>;
  catalogBuildMs: number;
  quoteVerificationMs: number;
  deterministicFactMs: number;
}): EvidenceValidationMetrics {
  const categoryCounts: Record<string, number> = {};
  for (const item of evidenceItems) {
    categoryCounts[item.violationCategory] = (categoryCounts[item.violationCategory] ?? 0) + 1;
  }
  const total = evidenceItems.length;
  const verified = evidenceItems.filter((item) => item.isVerified).length;
  return {
    totalEvidence: total,
    exactMatchCount: evidenceItems.filter((item) => item.matchStatus === "exact_match").length,
    normalizedMatchCount: evidenceItems.filter((item) => item.matchStatus === "normalized_match").length,
    wrongSpanCount: evidenceItems.filter((item) => item.matchStatus === "wrong_span_exact_match").length,
    repeatedAmbiguousCount: evidenceItems.filter((item) => item.matchStatus === "repeated_quote_ambiguous").length,
    nearMatchCount: evidenceItems.filter((item) => item.matchStatus === "near_match").length,
    unsupportedCount: evidenceItems.filter((item) =>
      ["not_found", "span_valid_quote_mismatch"].includes(item.matchStatus)
    ).length,
    invalidSpanCount: evidenceItems.filter((item) => item.matchStatus === "invalid_span_id").length,
    emptyQuoteCount: evidenceItems.filter((item) => item.matchStatus === "empty_quote").length,
    verifiedCount: verified,
    quoteValidityRate: total ? Math.round((verified / total) * 1000) / 1000 : 1,
    categoryCounts,
    catalogBuildMs,
    quoteVerificationMs,
    deterministicFactMs,
    totalValidationMs: catalogBuildMs + quoteVerificationMs + deterministicFactMs,
  };
}

function resultFromEvidence(
  metrics: EvidenceValidationMetrics,
  evidenceItems: Array<{ matchStatus: string; fieldPath: string; originalQuote: string }>
): ValidationResult {
  const hardFailures = evidenceItems.filter((item) =>
    ["not_found", "invalid_span_id", "empty_quote", "span_valid_quote_mismatch"].includes(item.matchStatus)
  );
  return {
    passed: hardFailures.length === 0,
    score: metrics.quoteValidityRate,
    violations: hardFailures.slice(0, 10).map((item) => `${item.fieldPath}: ${item.matchStatus}`),
  };
}

function resultFromFacts(report: {
  compensation: { status: string };
  experience: { status: string };
  explicitTitleMarkers: { status: string };
  companyName: { status: string };
  employmentType: { status: string };
  location: { status: string };
  workModel: { status: string };
  technologies: Array<{ status: string; technology: string }>;
}): ValidationResult {
  const conflicts = [
    ["compensation", report.compensation.status],
    ["experience", report.experience.status],
    ["explicitTitleMarkers", report.explicitTitleMarkers.status],
    ["companyName", report.companyName.status],
    ["employmentType", report.employmentType.status],
    ["location", report.location.status],
    ["workModel", report.workModel.status],
    ...report.technologies.map((item) => [`technology:${item.technology}`, item.status]),
  ].filter(([, status]) => status === "conflict");
  const checked = 7 + report.technologies.length;
  return {
    passed: conflicts.length === 0,
    score: checked ? Math.round(((checked - conflicts.length) / checked) * 1000) / 1000 : 1,
    violations: conflicts.slice(0, 10).map(([field]) => `${field}: conflict`),
  };
}

export function validationSummary(report: JobIntelligenceValidationReport | null) {
  if (!report) return null;
  return {
    validationVersion: report.validationVersion,
    catalogVersion: report.catalogVersion,
    semanticResult: report.semanticResult,
    evidenceResult: report.evidenceResult,
    deterministicFactResult: report.deterministicFactResult,
    overallResult: report.overallResult,
    metrics: report.metrics,
    topEvidenceViolations: report.evidenceItems
      .filter((item) => !item.isVerified)
      .slice(0, 10)
      .map((item) => ({
        fieldPath: item.fieldPath,
        sourceSpanId: item.sourceSpanId,
        matchStatus: item.matchStatus,
        category: item.violationCategory,
        matchedSpanId: item.matchedSpanId,
        similarityScore: item.similarityScore,
        message: item.message,
      })),
    deterministicFacts: report.deterministicFacts,
  };
}
