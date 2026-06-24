import fs from "node:fs";
import path from "node:path";
import {
  archiveReasonLabels,
  type ArchiveReason,
} from "@/lib/admin/application-cleanup-constants";
import { prisma } from "@/lib/prisma";
import type { CompatibilityWarning } from "@/lib/evaluation/application-reevaluation";

export type ArchiveSuggestionConfidence = "LOW" | "MEDIUM" | "HIGH";

export type ApplicationCleanupRow = {
  applicationId: string;
  candidateName: string;
  candidateEmail: string | null;
  companyName: string | null;
  jobTitle: string | null;
  roleFamily: string | null;
  seniority: string | null;
  overallFit: number | null;
  segment: string | null;
  evidenceConfidence: string | null;
  evaluationSource: string | null;
  evaluationConfigVersion: string | null;
  appliedAt: string | null;
  evaluationUpdatedAt: string | null;
  status: string;
  archivedAt: string | null;
  archivedBy: string | null;
  archiveReason: string | null;
  archiveReasonNote: string | null;
  excludedFromReevaluation: boolean;
  isTestApplication: boolean;
  compatibilityWarnings: CompatibilityWarning[];
  hasLegacyCompatibilityWarning: boolean;
  hasTestDummySuspicion: boolean;
  suggestedForArchive: boolean;
  suggestedArchiveReasons: string[];
  suggestedArchiveConfidence: ArchiveSuggestionConfidence | null;
};

export type ApplicationCleanupSummary = {
  generatedAt: string;
  totalApplications: number;
  suggestedForArchive: number;
  highConfidenceSuggestions: number;
  mediumConfidenceSuggestions: number;
  lowConfidenceSuggestions: number;
  alreadyArchived: number;
  excludedFromReevaluation: number;
  testDummySuspicion: number;
  legacyWarningCount: number;
};

export type ApplicationCleanupReview = {
  generatedAt: string;
  summary: ApplicationCleanupSummary;
  rows: ApplicationCleanupRow[];
  chatGptCopySummary: {
    markdownSummary: string;
    compactJson: {
      summary: ApplicationCleanupSummary;
      suggestedArchiveCandidates: Array<Record<string, unknown>>;
    };
  };
};

type LatestDryRunIndex = Map<
  string,
  {
    compatibilityWarnings: CompatibilityWarning[];
  }
>;

const applicationRunsDir = path.join(
  process.cwd(),
  "tests/evaluation/application-runs"
);

const dryRunFilePattern =
  /^application-reevaluation-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/;

const testDummyPattern =
  /\b(test|qa|demo|dummy|regression|fixture|seed)\b|yanıt vermemeli|zayıf teknik cevap|güçlü teknik cevap|ai test|aı test|sefa özel/i;

const legacyWarningCodes = new Set([
  "LEGACY_APPLICATION_FORMAT_MISMATCH",
  "SCENARIO_PACKAGE_MISMATCH",
  "COMPONENT_DATA_MISSING",
  "RUBRIC_VERSION_CHANGED",
]);

export function isValidArchiveReason(reason: unknown): reason is ArchiveReason {
  return (
    typeof reason === "string" &&
    Object.prototype.hasOwnProperty.call(archiveReasonLabels, reason)
  );
}

export async function buildApplicationCleanupReview(): Promise<ApplicationCleanupReview> {
  const generatedAt = new Date().toISOString();
  const rows = await prisma.candidateApplication.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      evaluation: true,
      role: true,
    },
  });
  const jobMap = await loadJobMetadata(rows.map((row) => row.jobAnalysisId));
  const dryRunIndex = readLatestApplicationDryRunIndex();
  const cleanupRows = rows.map((row) => {
    const job = row.jobAnalysisId ? jobMap.get(row.jobAnalysisId) : undefined;
    const warnings =
      dryRunIndex.get(row.id)?.compatibilityWarnings.filter(Boolean) ?? [];
    const suggestion = buildArchiveSuggestion({
      candidateName: row.fullName,
      candidateEmail: row.email,
      evaluationConfigVersion: row.evaluation?.evaluationConfigVersion ?? null,
      scenarioPackageSnapshotJson: row.scenarioPackageSnapshotJson,
      scenarioPackageId: row.scenarioPackageId,
      compatibilityWarnings: warnings,
    });

    return {
      applicationId: row.id,
      candidateName: row.fullName,
      candidateEmail: row.email ?? null,
      companyName: job?.companyName ?? null,
      jobTitle: job?.jobTitle ?? row.role?.title ?? null,
      roleFamily: job?.roleFamily ?? null,
      seniority: job?.seniority ?? row.experienceLevel ?? null,
      overallFit: row.evaluation?.overallFit ?? null,
      segment: row.evaluation?.segment ?? null,
      evidenceConfidence: row.evaluation?.evidenceConfidence ?? null,
      evaluationSource: row.evaluation?.evaluationSource ?? null,
      evaluationConfigVersion: row.evaluation?.evaluationConfigVersion ?? null,
      appliedAt: row.appliedAt?.toISOString?.() ?? null,
      evaluationUpdatedAt: row.evaluation?.updatedAt?.toISOString?.() ?? null,
      status: row.status,
      archivedAt: row.archivedAt?.toISOString?.() ?? null,
      archivedBy: row.archivedBy ?? null,
      archiveReason: row.archiveReason ?? null,
      archiveReasonNote: row.archiveReasonNote ?? null,
      excludedFromReevaluation: row.excludedFromReevaluation,
      isTestApplication: row.isTestApplication,
      compatibilityWarnings: warnings,
      hasLegacyCompatibilityWarning: warnings.some((warning) =>
        legacyWarningCodes.has(warning.code)
      ),
      hasTestDummySuspicion: suggestion.hasTestDummySuspicion,
      suggestedForArchive: suggestion.suggestedForArchive,
      suggestedArchiveReasons: suggestion.suggestedArchiveReasons,
      suggestedArchiveConfidence: suggestion.suggestedArchiveConfidence,
    } satisfies ApplicationCleanupRow;
  });
  const summary = summarizeCleanupRows(generatedAt, cleanupRows);
  const markdownSummary = buildCleanupMarkdownSummary(summary, cleanupRows);

  return {
    generatedAt,
    summary,
    rows: cleanupRows,
    chatGptCopySummary: {
      markdownSummary,
      compactJson: {
        summary,
        suggestedArchiveCandidates: cleanupRows
          .filter((row) => row.suggestedForArchive)
          .slice(0, 30)
          .map(toCompactCleanupCandidate),
      },
    },
  };
}

export function buildArchiveSuggestion({
  candidateName,
  candidateEmail,
  evaluationConfigVersion,
  scenarioPackageSnapshotJson,
  scenarioPackageId,
  compatibilityWarnings,
}: {
  candidateName: string;
  candidateEmail?: string | null;
  evaluationConfigVersion?: string | null;
  scenarioPackageSnapshotJson?: string | null;
  scenarioPackageId?: string | null;
  compatibilityWarnings?: Array<Pick<CompatibilityWarning, "code">>;
}) {
  const searchable = `${candidateName} ${candidateEmail ?? ""}`.toLowerCase();
  const hasTestDummySuspicion = testDummyPattern.test(searchable);
  const hasLegacyWarning = (compatibilityWarnings ?? []).some((warning) =>
    legacyWarningCodes.has(warning.code)
  );
  const hasSeedOrLegacyConfig =
    typeof evaluationConfigVersion === "string" &&
    /seed|old|legacy|demo|fixture|regression/i.test(evaluationConfigVersion);
  const hasScenarioSnapshotGap =
    Boolean(scenarioPackageId) && !hasNonEmptyJson(scenarioPackageSnapshotJson);

  const reasons: string[] = [];
  if (hasTestDummySuspicion) {
    reasons.push("Test/dummy isim veya email pattern'i");
  }
  if (hasLegacyWarning) {
    reasons.push("Son dry-run compatibility warning taşıyor");
  }
  if (hasSeedOrLegacyConfig) {
    reasons.push("Eski seed/regression/demo evaluation config izlenimi");
  }
  if (hasScenarioSnapshotGap) {
    reasons.push("Senaryo snapshot eksik veya boş görünüyor");
  }

  let confidence: ArchiveSuggestionConfidence | null = null;
  if (
    hasTestDummySuspicion &&
    (hasLegacyWarning || hasSeedOrLegacyConfig || hasScenarioSnapshotGap)
  ) {
    confidence = "HIGH";
  } else if (hasTestDummySuspicion) {
    confidence = "HIGH";
  } else if (hasLegacyWarning && hasSeedOrLegacyConfig) {
    confidence = "MEDIUM";
  } else if (hasLegacyWarning || hasSeedOrLegacyConfig || hasScenarioSnapshotGap) {
    confidence = "LOW";
  }

  return {
    hasTestDummySuspicion,
    suggestedForArchive: reasons.length > 0,
    suggestedArchiveReasons: reasons,
    suggestedArchiveConfidence: confidence,
  };
}

export function shouldSelectByDefaultForArchive(row: {
  suggestedArchiveConfidence: ArchiveSuggestionConfidence | null;
  hasTestDummySuspicion: boolean;
}) {
  return row.suggestedArchiveConfidence === "HIGH" && row.hasTestDummySuspicion;
}

export function buildCleanupMarkdownSummary(
  summary: ApplicationCleanupSummary,
  rows: ApplicationCleanupRow[]
) {
  const suggested = rows
    .filter((row) => row.suggestedForArchive)
    .sort(compareCleanupNotability)
    .slice(0, 20)
    .map((row, index) =>
      [
        `${index + 1}. ${row.companyName ?? "Firma yok"} / ${row.jobTitle ?? "Rol yok"} / ${row.candidateName}`,
        `   Reason: ${row.suggestedArchiveReasons.join(", ") || "n/a"}`,
        `   Confidence: ${row.suggestedArchiveConfidence ?? "n/a"}`,
        `   Archived: ${row.archivedAt ? "yes" : "no"}`,
      ].join("\n")
    );

  return [
    "NEDA Application Cleanup Review",
    `Generated at: ${summary.generatedAt}`,
    "",
    "Summary",
    `Total applications: ${summary.totalApplications}`,
    `Suggested for archive: ${summary.suggestedForArchive}`,
    `High confidence suggestions: ${summary.highConfidenceSuggestions}`,
    `Medium confidence suggestions: ${summary.mediumConfidenceSuggestions}`,
    `Low confidence suggestions: ${summary.lowConfidenceSuggestions}`,
    `Already archived: ${summary.alreadyArchived}`,
    `Excluded from re-evaluation: ${summary.excludedFromReevaluation}`,
    "",
    "Suggested archive candidates",
    ...(suggested.length ? suggested : ["1. No suggested archive candidates."]),
    "",
    "Interpretation hint:",
    "- This is only a cleanup review.",
    "- No application is archived until admin confirms.",
    "- Archived applications are excluded from default re-evaluation dry-runs.",
  ].join("\n");
}

export function summarizeCleanupRows(
  generatedAt: string,
  rows: ApplicationCleanupRow[]
): ApplicationCleanupSummary {
  return {
    generatedAt,
    totalApplications: rows.length,
    suggestedForArchive: rows.filter((row) => row.suggestedForArchive).length,
    highConfidenceSuggestions: rows.filter(
      (row) => row.suggestedArchiveConfidence === "HIGH"
    ).length,
    mediumConfidenceSuggestions: rows.filter(
      (row) => row.suggestedArchiveConfidence === "MEDIUM"
    ).length,
    lowConfidenceSuggestions: rows.filter(
      (row) => row.suggestedArchiveConfidence === "LOW"
    ).length,
    alreadyArchived: rows.filter((row) => row.archivedAt).length,
    excludedFromReevaluation: rows.filter((row) => row.excludedFromReevaluation)
      .length,
    testDummySuspicion: rows.filter((row) => row.hasTestDummySuspicion).length,
    legacyWarningCount: rows.filter((row) => row.hasLegacyCompatibilityWarning)
      .length,
  };
}

export async function archiveApplications({
  applicationIds,
  reason,
  note,
  archivedBy = "admin-local",
}: {
  applicationIds: string[];
  reason: ArchiveReason;
  note?: string | null;
  archivedBy?: string;
}) {
  const ids = uniqueIds(applicationIds);
  if (!ids.length) {
    return { archived: 0, skipped: 0, failed: [], archivedApplicationIds: [] };
  }
  const archivedAt = new Date();
  const result = await prisma.candidateApplication.updateMany({
    where: { id: { in: ids } },
    data: {
      status: "ARCHIVED",
      archivedAt,
      archivedBy,
      archiveReason: reason,
      archiveReasonNote: note?.trim() || null,
      excludedFromReevaluation: true,
    },
  });
  return {
    archived: result.count,
    skipped: ids.length - result.count,
    failed: [] as Array<Record<string, unknown>>,
    archivedApplicationIds: ids,
  };
}

export async function restoreApplications({
  applicationIds,
}: {
  applicationIds: string[];
}) {
  const ids = uniqueIds(applicationIds);
  if (!ids.length) {
    return { restored: 0, skipped: 0, failed: [] };
  }
  const rows = await prisma.candidateApplication.findMany({
    where: { id: { in: ids } },
    select: { id: true, evaluation: { select: { id: true } } },
  });
  await prisma.$transaction(
    rows.map((row) =>
      prisma.candidateApplication.update({
        where: { id: row.id },
        data: {
          status: row.evaluation ? "evaluated" : "submitted",
          archivedAt: null,
          archivedBy: null,
          archiveReason: null,
          archiveReasonNote: null,
          excludedFromReevaluation: false,
        },
      })
    )
  );
  return {
    restored: rows.length,
    skipped: ids.length - rows.length,
    failed: [] as Array<Record<string, unknown>>,
  };
}

export async function setApplicationsReevaluationExclusion({
  applicationIds,
  excluded,
}: {
  applicationIds: string[];
  excluded: boolean;
}) {
  const ids = uniqueIds(applicationIds);
  if (!ids.length) {
    return { updated: 0, skipped: 0, failed: [] };
  }
  const result = await prisma.candidateApplication.updateMany({
    where: { id: { in: ids } },
    data: { excludedFromReevaluation: excluded },
  });
  return {
    updated: result.count,
    skipped: ids.length - result.count,
    failed: [] as Array<Record<string, unknown>>,
  };
}

function readLatestApplicationDryRunIndex(): LatestDryRunIndex {
  if (!fs.existsSync(applicationRunsDir)) return new Map();
  const file = fs
    .readdirSync(applicationRunsDir)
    .filter((name) => dryRunFilePattern.test(name))
    .sort()
    .at(-1);
  if (!file) return new Map();
  try {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(applicationRunsDir, file), "utf8")
    ) as {
      applicationDrifts?: Array<{
        applicationId?: string;
        compatibilityWarnings?: CompatibilityWarning[];
      }>;
    };
    return new Map(
      (parsed.applicationDrifts ?? [])
        .filter((item) => item.applicationId)
        .map((item) => [
          item.applicationId!,
          { compatibilityWarnings: item.compatibilityWarnings ?? [] },
        ])
    );
  } catch {
    return new Map();
  }
}

async function loadJobMetadata(jobAnalysisIds: Array<string | null>) {
  const ids = Array.from(
    new Set(jobAnalysisIds.filter((id): id is string => Boolean(id)))
  );
  if (!ids.length) return new Map<string, any>();
  const rows = await prisma.jobAnalysis.findMany({
    where: { id: { in: ids } },
    include: { companyProfile: true },
  });
  return new Map(
    rows.map((row) => [
      row.id,
      {
        jobTitle: row.jobTitle,
        roleFamily: row.roleFamily,
        seniority: row.seniority,
        companyName: row.companyProfile.companyName,
      },
    ])
  );
}

function hasNonEmptyJson(value?: string | null) {
  if (!value) return false;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.length > 0;
    if (parsed && typeof parsed === "object") return Object.keys(parsed).length > 0;
    return Boolean(parsed);
  } catch {
    return value.trim().length > 0;
  }
}

function toCompactCleanupCandidate(row: ApplicationCleanupRow) {
  return {
    applicationId: row.applicationId,
    companyName: row.companyName,
    jobTitle: row.jobTitle,
    candidateName: row.candidateName,
    candidateEmail: row.candidateEmail,
    overallFit: row.overallFit,
    segment: row.segment,
    evaluationConfigVersion: row.evaluationConfigVersion,
    suggestedArchiveReasons: row.suggestedArchiveReasons,
    suggestedArchiveConfidence: row.suggestedArchiveConfidence,
    compatibilityWarnings: row.compatibilityWarnings.map((warning) => ({
      code: warning.code,
      severity: warning.severity,
    })),
  };
}

function compareCleanupNotability(a: ApplicationCleanupRow, b: ApplicationCleanupRow) {
  return (
    confidenceRank(b.suggestedArchiveConfidence) -
      confidenceRank(a.suggestedArchiveConfidence) ||
    Number(b.hasTestDummySuspicion) - Number(a.hasTestDummySuspicion) ||
    Number(b.hasLegacyCompatibilityWarning) - Number(a.hasLegacyCompatibilityWarning)
  );
}

function confidenceRank(value: ArchiveSuggestionConfidence | null) {
  if (value === "HIGH") return 3;
  if (value === "MEDIUM") return 2;
  if (value === "LOW") return 1;
  return 0;
}

function uniqueIds(ids: string[]) {
  return Array.from(new Set(ids.filter((id) => typeof id === "string" && id)));
}
