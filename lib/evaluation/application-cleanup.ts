import fs from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import type {
  ApplicationDrift,
  ApplicationReevaluationRun,
} from "@/lib/evaluation/application-reevaluation";

export type ArchiveReason =
  | "TEST_DATA"
  | "LEGACY_FORMAT"
  | "DUPLICATE"
  | "WRONG_APPLICATION"
  | "USER_REQUEST"
  | "CLEANUP"
  | "OTHER";

export type ArchiveSuggestion = {
  suggestedForArchive: boolean;
  suggestedArchiveReasons: string[];
  suggestedArchiveConfidence: "LOW" | "MEDIUM" | "HIGH";
  testOrDummySuspected: boolean;
  legacyWarningSuspected: boolean;
};

export type CleanupReviewRow = {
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
  appliedAt: string;
  evaluationUpdatedAt: string | null;
  archivedAt: string | null;
  archivedBy: string | null;
  archiveReason: string | null;
  archiveReasonNote: string | null;
  excludedFromReevaluation: boolean;
  isTestApplication: boolean;
  compatibilityWarnings: ApplicationDrift["compatibilityWarnings"];
  suggestion: ArchiveSuggestion;
};

export type CleanupReviewResult = {
  generatedAt: string;
  summary: {
    totalApplications: number;
    suggestedForArchive: number;
    highConfidenceSuggestions: number;
    mediumConfidenceSuggestions: number;
    lowConfidenceSuggestions: number;
    alreadyArchived: number;
    excludedFromReevaluation: number;
    testOrDummySuspected: number;
    legacyWarningSuspected: number;
  };
  rows: CleanupReviewRow[];
  markdownSummary: string;
  chatGptCopySummary: {
    markdownSummary: string;
    compactJson: {
      summary: CleanupReviewResult["summary"];
      suggestedArchiveCandidates: Array<Record<string, unknown>>;
    };
  };
};

const applicationRunsDir = path.join(
  process.cwd(),
  "tests/evaluation/application-runs"
);

const testNamePattern =
  /(test|qa|demo|dummy|yanıt vermemeli|zayıf teknik cevap|güçlü teknik cevap|aı test|ai test|regression|fixture|seed)/i;

const legacyWarningCodes = new Set([
  "LEGACY_APPLICATION_FORMAT_MISMATCH",
  "SCENARIO_PACKAGE_MISMATCH",
  "COMPONENT_DATA_MISSING",
  "RUBRIC_VERSION_CHANGED",
]);

export async function getApplicationCleanupReview(): Promise<CleanupReviewResult> {
  const generatedAt = new Date().toISOString();
  const latestDryRunByApplicationId = loadLatestApplicationDryRunWarningMap();
  const rows = await prisma.candidateApplication.findMany({
    orderBy: { appliedAt: "desc" },
    include: {
      evaluation: true,
    },
  });
  const jobMap = await loadJobMetadata(rows.map((row) => row.jobAnalysisId));
  const reviewRows = rows.map<CleanupReviewRow>((row) => {
    const job = row.jobAnalysisId ? jobMap.get(row.jobAnalysisId) : undefined;
    const dryRunItem = latestDryRunByApplicationId.get(row.id);
    const compatibilityWarnings = dryRunItem?.compatibilityWarnings ?? [];
    const suggestion = buildArchiveSuggestion({
      candidateName: row.fullName,
      candidateEmail: row.email,
      evaluationConfigVersion: row.evaluation?.evaluationConfigVersion ?? null,
      compatibilityWarnings,
      scenarioPackageSnapshotMissing: Boolean(
        row.scenarioPackageId && !row.scenarioPackageSnapshotJson
      ),
      isTestApplication: row.isTestApplication,
    });
    return {
      applicationId: row.id,
      candidateName: row.fullName,
      candidateEmail: row.email,
      companyName: job?.companyName ?? null,
      jobTitle: job?.jobTitle ?? null,
      roleFamily: job?.roleFamily ?? null,
      seniority: job?.seniority ?? null,
      overallFit: row.evaluation?.overallFit ?? null,
      segment: row.evaluation?.segment ?? null,
      evidenceConfidence: row.evaluation?.evidenceConfidence ?? null,
      evaluationSource: row.evaluation?.evaluationSource ?? null,
      evaluationConfigVersion: row.evaluation?.evaluationConfigVersion ?? null,
      appliedAt: row.appliedAt.toISOString(),
      evaluationUpdatedAt: row.evaluation?.updatedAt.toISOString() ?? null,
      archivedAt: row.archivedAt?.toISOString() ?? null,
      archivedBy: row.archivedBy,
      archiveReason: row.archiveReason,
      archiveReasonNote: row.archiveReasonNote,
      excludedFromReevaluation: row.excludedFromReevaluation,
      isTestApplication: row.isTestApplication,
      compatibilityWarnings,
      suggestion,
    };
  });

  const summary = {
    totalApplications: reviewRows.length,
    suggestedForArchive: reviewRows.filter(
      (row) => row.suggestion.suggestedForArchive
    ).length,
    highConfidenceSuggestions: reviewRows.filter(
      (row) => row.suggestion.suggestedArchiveConfidence === "HIGH"
    ).length,
    mediumConfidenceSuggestions: reviewRows.filter(
      (row) => row.suggestion.suggestedArchiveConfidence === "MEDIUM"
    ).length,
    lowConfidenceSuggestions: reviewRows.filter(
      (row) => row.suggestion.suggestedArchiveConfidence === "LOW"
    ).length,
    alreadyArchived: reviewRows.filter((row) => row.archivedAt).length,
    excludedFromReevaluation: reviewRows.filter(
      (row) => row.excludedFromReevaluation
    ).length,
    testOrDummySuspected: reviewRows.filter(
      (row) => row.suggestion.testOrDummySuspected
    ).length,
    legacyWarningSuspected: reviewRows.filter(
      (row) => row.suggestion.legacyWarningSuspected
    ).length,
  };
  const markdownSummary = buildCleanupMarkdownSummary({
    generatedAt,
    summary,
    rows: reviewRows,
  });

  return {
    generatedAt,
    summary,
    rows: reviewRows,
    markdownSummary,
    chatGptCopySummary: {
      markdownSummary,
      compactJson: {
        summary,
        suggestedArchiveCandidates: reviewRows
          .filter((row) => row.suggestion.suggestedForArchive)
          .slice(0, 50)
          .map((row) => ({
            applicationId: row.applicationId,
            companyName: row.companyName,
            jobTitle: row.jobTitle,
            candidateName: row.candidateName,
            candidateEmail: row.candidateEmail,
            overallFit: row.overallFit,
            segment: row.segment,
            archivedAt: row.archivedAt,
            excludedFromReevaluation: row.excludedFromReevaluation,
            suggestedArchiveReasons: row.suggestion.suggestedArchiveReasons,
            suggestedArchiveConfidence:
              row.suggestion.suggestedArchiveConfidence,
            compatibilityWarnings: row.compatibilityWarnings?.map((warning) => ({
              code: warning.code,
              severity: warning.severity,
            })),
          })),
      },
    },
  };
}

export function buildArchiveSuggestion({
  candidateName,
  candidateEmail,
  evaluationConfigVersion,
  compatibilityWarnings = [],
  scenarioPackageSnapshotMissing = false,
  isTestApplication = false,
}: {
  candidateName: string;
  candidateEmail?: string | null;
  evaluationConfigVersion?: string | null;
  compatibilityWarnings?: ApplicationDrift["compatibilityWarnings"];
  scenarioPackageSnapshotMissing?: boolean;
  isTestApplication?: boolean;
}): ArchiveSuggestion {
  const reasons: string[] = [];
  const identityText = `${candidateName} ${candidateEmail ?? ""}`;
  const testOrDummySuspected =
    isTestApplication || testNamePattern.test(identityText);
  const legacyWarnings = (compatibilityWarnings ?? []).filter((warning) =>
    legacyWarningCodes.has(warning.code)
  );
  const legacyWarningSuspected = legacyWarnings.length > 0;
  const seedOrLegacyConfig = /seed|regression|old|legacy|demo|fixture/i.test(
    evaluationConfigVersion ?? ""
  );

  if (testOrDummySuspected) reasons.push("Test/dummy name pattern");
  if (legacyWarningSuspected) {
    reasons.push(
      `Compatibility warning: ${legacyWarnings
        .map((warning) => warning.code)
        .join(", ")}`
    );
  }
  if (seedOrLegacyConfig) reasons.push("Seed/demo/legacy evaluation config");
  if (scenarioPackageSnapshotMissing) reasons.push("Scenario package snapshot missing");

  let confidence: ArchiveSuggestion["suggestedArchiveConfidence"] = "LOW";
  if (
    testOrDummySuspected &&
    (legacyWarningSuspected || seedOrLegacyConfig || scenarioPackageSnapshotMissing)
  ) {
    confidence = "HIGH";
  } else if (testOrDummySuspected) {
    confidence = "HIGH";
  } else if (legacyWarningSuspected && seedOrLegacyConfig) {
    confidence = "MEDIUM";
  } else if (legacyWarningSuspected || seedOrLegacyConfig || scenarioPackageSnapshotMissing) {
    confidence = "LOW";
  }

  return {
    suggestedForArchive: reasons.length > 0,
    suggestedArchiveReasons: reasons,
    suggestedArchiveConfidence: confidence,
    testOrDummySuspected,
    legacyWarningSuspected,
  };
}

export async function archiveApplications({
  applicationIds,
  reason,
  note,
}: {
  applicationIds: string[];
  reason: ArchiveReason;
  note?: string;
}) {
  const ids = Array.from(new Set(applicationIds.filter(Boolean)));
  const result = await prisma.candidateApplication.updateMany({
    where: { id: { in: ids } },
    data: {
      status: "ARCHIVED",
      archivedAt: new Date(),
      archivedBy: "admin-local",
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

export async function restoreApplications(applicationIds: string[]) {
  const ids = Array.from(new Set(applicationIds.filter(Boolean)));
  const candidates = await prisma.candidateApplication.findMany({
    where: { id: { in: ids } },
    select: { id: true, evaluation: { select: { id: true } } },
  });
  let restored = 0;
  for (const candidate of candidates) {
    await prisma.candidateApplication.update({
      where: { id: candidate.id },
      data: {
        status: candidate.evaluation ? "evaluated" : "submitted",
        archivedAt: null,
        archivedBy: null,
        archiveReason: null,
        archiveReasonNote: null,
        excludedFromReevaluation: false,
      },
    });
    restored += 1;
  }
  return {
    restored,
    skipped: ids.length - restored,
    failed: [] as Array<Record<string, unknown>>,
  };
}

export async function setApplicationsExcludedFromReevaluation({
  applicationIds,
  excluded,
}: {
  applicationIds: string[];
  excluded: boolean;
}) {
  const ids = Array.from(new Set(applicationIds.filter(Boolean)));
  const result = await prisma.candidateApplication.updateMany({
    where: { id: { in: ids }, archivedAt: null },
    data: { excludedFromReevaluation: excluded },
  });
  return {
    updated: result.count,
    skipped: ids.length - result.count,
    failed: [] as Array<Record<string, unknown>>,
  };
}

function buildCleanupMarkdownSummary({
  generatedAt,
  summary,
  rows,
}: {
  generatedAt: string;
  summary: CleanupReviewResult["summary"];
  rows: CleanupReviewRow[];
}) {
  const suggested = rows
    .filter((row) => row.suggestion.suggestedForArchive)
    .slice(0, 20)
    .map((row, index) =>
      [
        `${index + 1}. ${row.companyName ?? "Firma yok"} / ${row.jobTitle ?? "Rol yok"} / ${row.candidateName}`,
        `   Reason: ${row.suggestion.suggestedArchiveReasons.join(", ")}`,
        `   Confidence: ${row.suggestion.suggestedArchiveConfidence}`,
      ].join("\n")
    );
  return [
    "NEDA Application Cleanup Review",
    `Generated at: ${generatedAt}`,
    "",
    "Summary",
    `Total applications: ${summary.totalApplications}`,
    `Suggested for archive: ${summary.suggestedForArchive}`,
    `High confidence suggestions: ${summary.highConfidenceSuggestions}`,
    `Medium confidence suggestions: ${summary.mediumConfidenceSuggestions}`,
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

function loadLatestApplicationDryRunWarningMap() {
  const runs = loadApplicationRuns();
  const latest = runs[0];
  const map = new Map<string, ApplicationDrift>();
  for (const item of latest?.applicationDrifts ?? []) {
    map.set(item.applicationId, item);
  }
  return map;
}

function loadApplicationRuns() {
  if (!fs.existsSync(applicationRunsDir)) return [];
  return fs
    .readdirSync(applicationRunsDir)
    .filter((file) => /^application-reevaluation-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/.test(file))
    .map((file) => {
      try {
        return JSON.parse(
          fs.readFileSync(path.join(applicationRunsDir, file), "utf8")
        ) as ApplicationReevaluationRun;
      } catch {
        return null;
      }
    })
    .filter((item): item is ApplicationReevaluationRun => Boolean(item))
    .sort((a, b) =>
      String(b.generatedAt ?? "").localeCompare(String(a.generatedAt ?? ""))
    );
}
