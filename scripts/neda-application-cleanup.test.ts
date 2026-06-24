import assert from "node:assert/strict";
import {
  buildArchiveSuggestion,
  buildCleanupMarkdownSummary,
  shouldSelectByDefaultForArchive,
  summarizeCleanupRows,
  type ApplicationCleanupRow,
} from "../lib/admin/application-cleanup";
import { shouldIncludeApplicationInDryRun } from "../lib/evaluation/application-reevaluation";

const legacyWarning = {
  code: "LEGACY_APPLICATION_FORMAT_MISMATCH" as const,
  severity: "HIGH" as const,
  message: "legacy",
  evidence: {},
  recommendedAction: "do_not_update_without_review" as const,
};

function row(partial: Partial<ApplicationCleanupRow>): ApplicationCleanupRow {
  return {
    applicationId: partial.applicationId ?? "app_1",
    candidateName: partial.candidateName ?? "QA Test Adayı",
    candidateEmail: partial.candidateEmail ?? "qa@example.com",
    companyName: partial.companyName ?? "PixelForge",
    jobTitle: partial.jobTitle ?? "Junior Frontend Developer",
    roleFamily: partial.roleFamily ?? "Frontend",
    seniority: partial.seniority ?? "Junior",
    overallFit: partial.overallFit ?? 42,
    segment: partial.segment ?? "D",
    evidenceConfidence: partial.evidenceConfidence ?? "LOW",
    evaluationSource: partial.evaluationSource ?? "MANUAL",
    evaluationConfigVersion:
      partial.evaluationConfigVersion ?? "seed-regression-v1",
    appliedAt: partial.appliedAt ?? "2026-06-09T10:00:00.000Z",
    evaluationUpdatedAt:
      partial.evaluationUpdatedAt ?? "2026-06-09T10:00:00.000Z",
    status: partial.status ?? "evaluated",
    archivedAt: partial.archivedAt ?? null,
    archivedBy: partial.archivedBy ?? null,
    archiveReason: partial.archiveReason ?? null,
    archiveReasonNote: partial.archiveReasonNote ?? null,
    excludedFromReevaluation: partial.excludedFromReevaluation ?? false,
    isTestApplication: partial.isTestApplication ?? false,
    compatibilityWarnings: partial.compatibilityWarnings ?? [legacyWarning],
    hasLegacyCompatibilityWarning:
      partial.hasLegacyCompatibilityWarning ?? true,
    hasTestDummySuspicion: partial.hasTestDummySuspicion ?? true,
    suggestedForArchive: partial.suggestedForArchive ?? true,
    suggestedArchiveReasons: partial.suggestedArchiveReasons ?? [
      "Test/dummy isim veya email pattern'i",
    ],
    suggestedArchiveConfidence:
      partial.suggestedArchiveConfidence ?? "HIGH",
  };
}

{
  const suggestion = buildArchiveSuggestion({
    candidateName: "QA 202605 React API test adayı",
    candidateEmail: "qa-demo@example.com",
    evaluationConfigVersion: "seed-regression-v1",
    scenarioPackageSnapshotJson: null,
    scenarioPackageId: "pkg_1",
    compatibilityWarnings: [legacyWarning],
  });
  assert.equal(suggestion.suggestedForArchive, true);
  assert.equal(suggestion.hasTestDummySuspicion, true);
  assert.equal(suggestion.suggestedArchiveConfidence, "HIGH");
  assert.equal(shouldSelectByDefaultForArchive(suggestion), true);
}

{
  const suggestion = buildArchiveSuggestion({
    candidateName: "Ayşe Demir",
    candidateEmail: "ayse@example.com",
    evaluationConfigVersion: "dynamic-scenario-rubric-v1",
    scenarioPackageSnapshotJson: "{}",
    scenarioPackageId: "pkg_1",
    compatibilityWarnings: [legacyWarning],
  });
  assert.equal(suggestion.suggestedForArchive, true);
  assert.equal(suggestion.hasTestDummySuspicion, false);
  assert.equal(suggestion.suggestedArchiveConfidence, "LOW");
  assert.equal(shouldSelectByDefaultForArchive(suggestion), false);
}

{
  assert.equal(
    shouldIncludeApplicationInDryRun({
      archivedAt: new Date(),
      status: "ARCHIVED",
      excludedFromReevaluation: true,
      isTestApplication: false,
    }),
    false
  );
  assert.equal(
    shouldIncludeApplicationInDryRun({
      archivedAt: null,
      status: "evaluated",
      excludedFromReevaluation: false,
      isTestApplication: false,
    }),
    true
  );
}

{
  const rows = [
    row({ applicationId: "app_1" }),
    row({
      applicationId: "app_2",
      candidateName: "Gerçek Aday",
      candidateEmail: "real@example.com",
      hasTestDummySuspicion: false,
      suggestedArchiveConfidence: "LOW",
      suggestedArchiveReasons: ["Son dry-run compatibility warning taşıyor"],
    }),
    row({
      applicationId: "app_3",
      archivedAt: "2026-06-09T10:00:00.000Z",
      excludedFromReevaluation: true,
    }),
  ];
  const summary = summarizeCleanupRows("2026-06-09T10:00:00.000Z", rows);
  assert.equal(summary.totalApplications, 3);
  assert.equal(summary.suggestedForArchive, 3);
  assert.equal(summary.highConfidenceSuggestions, 2);
  assert.equal(summary.lowConfidenceSuggestions, 1);
  assert.equal(summary.alreadyArchived, 1);
  assert.equal(summary.excludedFromReevaluation, 1);
  const markdown = buildCleanupMarkdownSummary(summary, rows);
  assert.match(markdown, /NEDA Application Cleanup Review/);
  assert.match(markdown, /No application is archived until admin confirms/);
  assert.match(markdown, /QA Test Adayı/);
}

console.log("neda-application-cleanup helper tests passed");
