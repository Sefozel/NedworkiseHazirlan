"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  Copy,
  Gauge,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type RegressionRunFile = {
  file: string;
  filePath: string;
  raw: string;
  json: RegressionRun;
};

export type ApplicationReevaluationRunFile = {
  file: string;
  filePath: string;
  raw: string;
  json: ApplicationReevaluationRun;
};

type RegressionRun = {
  runId: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  status: "passed" | "failed";
  summary: {
    total: number;
    passed: number;
    failed: number;
  };
  command: string;
  mode: "fresh-evaluation";
  fixtures: RegressionFixtureResult[];
  scoreDriftSummary?: ScoreDriftSummary;
  fixtureDrifts?: FixtureDrift[];
  markdownSummary?: string;
  chatGptCopySummary?: unknown;
};

type ScoreDriftSummary = {
  baselineAvailable: boolean;
  baselineRunId: string | null;
  currentRunId: string;
  baselineStartedAt: string | null;
  currentStartedAt: string | null;
  baselineStatus: "passed" | "failed" | null;
  currentStatus: "passed" | "failed" | null;
  totalFixturesCompared: number;
  newFixtures: number;
  removedFixtures: number;
  changedFixtures: number;
  unchangedFixtures: number;
  segmentChanges: number;
  evidenceConfidenceChanges: number;
  maxOverallDelta: number | null;
  maxTechnicalScenarioDelta: number | null;
  highRiskDrifts: number;
  mediumRiskDrifts: number;
  lowRiskDrifts: number;
  infoDrifts: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "INFO" | "UNKNOWN";
  notableChanges?: Array<{
    fixtureId: string;
    driftRisk: "LOW" | "MEDIUM" | "HIGH" | "INFO" | "UNKNOWN";
    summary: string;
    likelyReason: string;
  }>;
};

type FixtureDrift = {
  fixtureId: string;
  status:
    | "compared"
    | "new_fixture"
    | "removed_fixture"
    | "baseline_unavailable";
  previous?: {
    overallFit?: number | null;
    technicalScenario?: number | null;
    segment?: string | null;
    evidenceConfidence?: string | null;
  } | null;
  current?: {
    overallFit?: number | null;
    technicalScenario?: number | null;
    segment?: string | null;
    evidenceConfidence?: string | null;
  } | null;
  delta?: {
    overallFit?: number | null;
    technicalScenario?: number | null;
  };
  changes?: {
    segmentChanged?: boolean;
    evidenceConfidenceChanged?: boolean;
  };
  driftRisk: "LOW" | "MEDIUM" | "HIGH" | "INFO" | "UNKNOWN";
  likelyReason: string;
};

type RegressionFixtureResult = {
  id: string;
  status: "passed" | "failed";
  technicalScenario?: number;
  overallFit?: number;
  segment?: string;
  evidenceConfidence?: string;
  expected?: {
    technicalScenario?: { min: number; max: number };
    overallFit?: { min: number; max: number };
    allowedSegments?: string[];
    forbiddenSegments?: string[];
  };
  failures?: string[];
  debug?: unknown;
};

type ApplicationReevaluationRun = {
  dryRunId: string;
  relatedNedaRegressionRunId: string | null;
  generatedAt: string;
  applicationReevaluationSummary: ApplicationReevaluationSummary;
  applicationDrifts: ApplicationDrift[];
  applicationReevaluationMarkdownSummary?: string;
  applicationReevaluationChatGptCopySummary?: unknown;
};

type ApplicationReevaluationSummary = {
  runId: string;
  relatedNedaRegressionRunId: string | null;
  generatedAt: string;
  totalApplicationsFound?: number;
  totalApplicationsChecked: number;
  applicationsChecked?: number;
  archivedApplicationsSkipped?: number;
  excludedApplicationsSkipped?: number;
  testApplicationsSkipped?: number;
  applicationsWithStoredEvaluation: number;
  applicationsWithoutStoredEvaluation: number;
  changedApplications: number;
  unchangedApplications: number;
  segmentChanges: number;
  evidenceConfidenceChanges: number;
  maxOverallIncrease: number | null;
  maxOverallDecrease: number | null;
  maxAbsoluteOverallDelta: number | null;
  highRiskChanges: number;
  mediumRiskChanges: number;
  lowRiskChanges: number;
  infoItems: number;
  applicationsWithCompatibilityWarnings?: number;
  highCompatibilityWarnings?: number;
  mediumCompatibilityWarnings?: number;
  moduleMismatchWarnings?: number;
  legacyFormatWarnings?: number;
  componentDataMissingWarnings?: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "INFO" | "UNKNOWN";
  notableChanges?: Array<{
    applicationId: string;
    candidateName: string;
    companyName: string | null;
    jobTitle: string | null;
    risk: "LOW" | "MEDIUM" | "HIGH" | "INFO" | "UNKNOWN";
    summary: string;
    likelyReason: string;
  }>;
};

type ApplicationDrift = {
  applicationId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  roleFamily?: string | null;
  seniority?: string | null;
  stored?: {
    overallFit?: number | null;
    technicalScenario?: number | null;
    segment?: string | null;
    evidenceConfidence?: string | null;
    motivationScore?: number | null;
    motivationContribution?: number | null;
    githubScore?: number | null;
    githubContribution?: number | null;
    englishFitScore?: number | null;
    englishContribution?: number | null;
    workStyleScore?: number | null;
    workStyleContribution?: number | null;
    candidateSkillMatchContribution?: number | null;
    weightedTotal?: number | null;
    weightedRawTotal?: number | null;
    baseTotalBeforeBoost?: number | null;
  } | null;
  fresh?: {
    overallFit?: number | null;
    technicalScenario?: number | null;
    segment?: string | null;
    evidenceConfidence?: string | null;
    motivationScore?: number | null;
    motivationContribution?: number | null;
    githubScore?: number | null;
    githubContribution?: number | null;
    englishFitScore?: number | null;
    englishContribution?: number | null;
    workStyleScore?: number | null;
    workStyleContribution?: number | null;
    candidateSkillMatchContribution?: number | null;
    weightedTotal?: number | null;
    weightedRawTotal?: number | null;
    baseTotalBeforeBoost?: number | null;
  } | null;
  delta: Record<string, number | boolean | string[] | null>;
  risk: "LOW" | "MEDIUM" | "HIGH" | "INFO" | "UNKNOWN";
  changeType: string;
  likelyReason: string;
  compatibilityWarnings?: Array<{
    code: string;
    severity: "LOW" | "MEDIUM" | "HIGH";
    message: string;
    evidence?: Record<string, unknown>;
    recommendedAction?: string;
  }>;
  hasCompatibilityWarnings?: boolean;
  highestCompatibilitySeverity?: "LOW" | "MEDIUM" | "HIGH" | null;
  recommendedAction:
    | "safe_to_update"
    | "review_before_update"
    | "do_not_update_without_review"
    | "skipped";
  needsReview: boolean;
};

export function NedaRegressionRunsViewer({
  runs,
  applicationRuns,
}: {
  runs: RegressionRunFile[];
  applicationRuns: ApplicationReevaluationRunFile[];
}) {
  const [selectedRunId, setSelectedRunId] = React.useState(
    runs[0]?.json.runId ?? ""
  );
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [applicationRunByRegressionId, setApplicationRunByRegressionId] =
    React.useState(() => groupApplicationRunsByRegressionId(applicationRuns));
  const [applicationActionState, setApplicationActionState] = React.useState<
    "idle" | "running" | "applying" | "applied" | "error"
  >("idle");
  const [applicationError, setApplicationError] = React.useState<string | null>(
    null
  );
  const [applicationFilter, setApplicationFilter] = React.useState<
    "all" | "warnings" | "legacy" | "segment" | "high"
  >("all");
  const [selectedApplicationIds, setSelectedApplicationIds] = React.useState<
    string[]
  >([]);
  const selectedRunFile =
    runs.find((run) => run.json.runId === selectedRunId) ?? runs[0];
  const selectedApplicationRun =
    selectedRunFile &&
    applicationRunByRegressionId[selectedRunFile.json.runId]?.[0];

  const copyText = async (key: string, value: unknown) => {
    const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1400);
  };

  React.useEffect(() => {
    setSelectedApplicationIds([]);
    setApplicationActionState("idle");
    setApplicationError(null);
  }, [selectedRunFile?.json.runId]);

  const runApplicationDryRun = async () => {
    if (!selectedRunFile) return;
    setApplicationActionState("running");
    setApplicationError(null);
    const response = await fetch("/api/admin/neda/application-reevaluation/dry-run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        relatedRegressionRunId: selectedRunFile.json.runId,
      }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok || !result?.run) {
      setApplicationActionState("error");
      setApplicationError(result?.error ?? "Gerçek aday etki analizi başarısız oldu.");
      return;
    }
    setApplicationRunByRegressionId((previous) => ({
      ...previous,
      [selectedRunFile.json.runId]: [
        { file: `${result.run.dryRunId}.json`, filePath: "", raw: "", json: result.run },
        ...(previous[selectedRunFile.json.runId] ?? []),
      ],
    }));
    setSelectedApplicationIds([]);
    setApplicationActionState("idle");
  };

  const applySelectedApplicationChanges = async () => {
    if (!selectedApplicationRun || selectedApplicationIds.length === 0) return;
    const selectedItems =
      selectedApplicationRun?.json.applicationDrifts.filter((item) =>
        selectedApplicationIds.includes(item.applicationId)
      ) ?? [];
    const hasWarningOrHighRisk = selectedItems.some(
      (item) =>
        item.risk === "HIGH" ||
        item.hasCompatibilityWarnings ||
        item.recommendedAction === "do_not_update_without_review"
    );
    const confirmed = window.confirm(
      "Bu işlem seçili adayların kayıtlı değerlendirmelerini güncel evaluator sonucu ile değiştirecek. Eski değerlendirme snapshot/audit olarak korunacak. Devam etmek istiyor musunuz?"
    );
    if (!confirmed) return;
    const confirmHighRisk = hasWarningOrHighRisk
      ? window.confirm(
          "Seçili adaylar içinde compatibility warning veya yüksek risk bulunan başvurular var. Bu adaylarda skor değişimi modül/form/rubric farkından kaynaklanıyor olabilir. Devam etmek istediğinize emin misiniz?"
        )
      : false;
    if (hasWarningOrHighRisk && !confirmHighRisk) return;
    setApplicationActionState("applying");
    setApplicationError(null);
    const response = await fetch("/api/admin/neda/application-reevaluation/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dryRunId: selectedApplicationRun.json.dryRunId,
        applicationIds: selectedApplicationIds,
        confirmHighRisk,
      }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      setApplicationActionState("error");
      setApplicationError(result?.error ?? "Seçili değişiklikler uygulanamadı.");
      return;
    }
    setApplicationActionState("applied");
    setSelectedApplicationIds([]);
  };

  const archiveApplication = async (applicationId: string) => {
    const reason = window.prompt(
      "Arşivleme nedeni yazın: TEST_DATA, LEGACY_FORMAT, DUPLICATE, WRONG_APPLICATION, USER_REQUEST, CLEANUP veya OTHER",
      "LEGACY_FORMAT"
    );
    if (!reason) return;
    const normalizedReason = reason.trim().toUpperCase();
    const note = window.prompt("İsteğe bağlı kısa not ekleyin:", "") ?? "";
    const confirmed = window.confirm(
      "Bu işlem başvuruyu aday listelerinden ve re-evaluation analizlerinden kaldırır. Değerlendirme geçmişi audit amacıyla korunur. Bu işlem kalıcı silme değildir. Devam etmek istiyor musunuz?"
    );
    if (!confirmed) return;
    const response = await fetch(`/api/admin/candidates/${applicationId}/archive`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: normalizedReason, note }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      setApplicationActionState("error");
      setApplicationError(result?.error ?? "Başvuru arşivlenemedi.");
      return;
    }
    setApplicationRunByRegressionId((previous) => {
      if (!selectedRunFile) return previous;
      return {
        ...previous,
        [selectedRunFile.json.runId]: (previous[selectedRunFile.json.runId] ?? []).map(
          (runFile, index) =>
            index === 0
              ? {
                  ...runFile,
                  json: {
                    ...runFile.json,
                    applicationDrifts: runFile.json.applicationDrifts.filter(
                      (item) => item.applicationId !== applicationId
                    ),
                  },
                }
              : runFile
        ),
      };
    });
    setSelectedApplicationIds((previous) =>
      previous.filter((id) => id !== applicationId)
    );
  };

  const archiveSelectedApplications = async () => {
    if (!selectedApplicationIds.length) return;
    const reason = window.prompt(
      "Arşivleme nedeni yazın: TEST_DATA, LEGACY_FORMAT, DUPLICATE, WRONG_APPLICATION, USER_REQUEST, CLEANUP veya OTHER",
      "LEGACY_FORMAT"
    );
    if (!reason) return;
    const normalizedReason = reason.trim().toUpperCase();
    const note = window.prompt("İsteğe bağlı kısa not ekleyin:", "") ?? "";
    const confirmed = window.confirm(
      "Seçili başvurular aday listelerinden ve re-evaluation analizlerinden kaldırılacak. Kayıtlar audit amacıyla korunacak. Bu işlem kalıcı silme değildir. Devam etmek istiyor musunuz?"
    );
    if (!confirmed) return;
    const response = await fetch("/api/admin/applications/archive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationIds: selectedApplicationIds,
        reason: normalizedReason,
        note,
        confirmArchive: true,
      }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      setApplicationActionState("error");
      setApplicationError(result?.error ?? "Seçili başvurular arşivlenemedi.");
      return;
    }
    const archivedIds = new Set(selectedApplicationIds);
    setApplicationRunByRegressionId((previous) => {
      if (!selectedRunFile) return previous;
      return {
        ...previous,
        [selectedRunFile.json.runId]: (previous[selectedRunFile.json.runId] ?? []).map(
          (runFile, index) =>
            index === 0
              ? {
                  ...runFile,
                  json: {
                    ...runFile.json,
                    applicationDrifts: runFile.json.applicationDrifts.filter(
                      (item) => !archivedIds.has(item.applicationId)
                    ),
                  },
                }
              : runFile
        ),
      };
    });
    setSelectedApplicationIds([]);
  };

  const failedPayload = selectedRunFile
    ? {
        runId: selectedRunFile.json.runId,
        summary: selectedRunFile.json.summary,
        failedFixtures: selectedRunFile.json.fixtures
          .filter((fixture) => fixture.status === "failed")
          .map((fixture) => ({
            id: fixture.id,
            actual: {
              technicalScenario: fixture.technicalScenario,
              overallFit: fixture.overallFit,
              segment: fixture.segment,
              evidenceConfidence: fixture.evidenceConfidence,
            },
            expected: fixture.expected,
            failures: fixture.failures ?? [],
            debug: fixture.debug,
          })),
      }
    : null;
  const gptSummaryPayload = selectedRunFile
    ? (selectedRunFile.json.chatGptCopySummary ?? {
        markdownSummary:
          selectedRunFile.json.markdownSummary ??
          "Bu run eski formatta kaydedilmiş; score drift özeti bulunmuyor.",
        compactJson: {
          runId: selectedRunFile.json.runId,
          status: selectedRunFile.json.status,
          summary: selectedRunFile.json.summary,
          scoreDriftSummary: selectedRunFile.json.scoreDriftSummary ?? null,
          fixtureDrifts: selectedRunFile.json.fixtureDrifts ?? [],
          failures: selectedRunFile.json.fixtures
            .filter((fixture) => fixture.status === "failed")
            .map((fixture) => ({
              id: fixture.id,
              failures: fixture.failures ?? [],
            })),
        },
      })
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            NEDA Testleri
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Terminalde çalıştırılan `npm run test:neda` fresh evaluation
            sonuçları.
          </p>
        </div>
        <Badge variant="outline">{runs.length} kayıt</Badge>
      </div>

      {runs.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Henüz NEDA test çalıştırması yok. Terminalde `npm run test:neda`
            çalıştırınca sonuçlar burada görünecek.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          <div className="space-y-2">
            {runs.map((runFile, index) => {
              const run = runFile.json;
              const selected = run.runId === selectedRunFile?.json.runId;
              return (
                <button
                  key={run.runId}
                  type="button"
                  onClick={() => setSelectedRunId(run.runId)}
                  className={cn(
                    "w-full rounded-lg border bg-card p-3 text-left transition hover:border-accent/40 hover:bg-muted/20",
                    selected ? "border-accent shadow-sm" : "border-border"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">Test #{runs.length - index}</p>
                    <RunStatusBadge status={run.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(run.startedAt)}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {run.summary.passed}/{run.summary.total} passed ·{" "}
                    {run.summary.failed} failed · {formatDuration(run.durationMs)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <DriftRiskBadge
                      risk={run.scoreDriftSummary?.riskLevel ?? "UNKNOWN"}
                    />
                    <span>
                      max Δ overall{" "}
                      {run.scoreDriftSummary?.maxOverallDelta ?? "n/a"}
                    </span>
                    <span>
                      segment Δ {run.scoreDriftSummary?.segmentChanges ?? "n/a"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedRunFile && (
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-border bg-muted/30">
                <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <RunStatusBadge status={selectedRunFile.json.status} />
                      <CardTitle className="text-base">
                        {selectedRunFile.json.runId}
                      </CardTitle>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {selectedRunFile.json.command} · {selectedRunFile.json.mode} ·{" "}
                      {selectedRunFile.file}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(selectedRunFile.json.startedAt)} -{" "}
                      {formatDate(selectedRunFile.json.finishedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <CopyButton
                      label="Tüm sonucu kopyala"
                      copied={copiedKey === `${selectedRunFile.json.runId}:full`}
                      onClick={() =>
                        copyText(
                          `${selectedRunFile.json.runId}:full`,
                          selectedRunFile.raw
                        )
                      }
                    />
                    <CopyButton
                      label="Sadece hataları kopyala"
                      copied={copiedKey === `${selectedRunFile.json.runId}:failed`}
                      disabled={selectedRunFile.json.summary.failed === 0}
                      onClick={() =>
                        copyText(`${selectedRunFile.json.runId}:failed`, failedPayload)
                      }
                    />
                    <CopyButton
                      label="GPT özetini kopyala"
                      copied={copiedKey === `${selectedRunFile.json.runId}:gpt`}
                      onClick={() =>
                        copyText(`${selectedRunFile.json.runId}:gpt`, gptSummaryPayload)
                      }
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 p-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <MiniStat
                    label="Toplam"
                    value={String(selectedRunFile.json.summary.total)}
                  />
                  <MiniStat
                    label="Geçen"
                    value={String(selectedRunFile.json.summary.passed)}
                    tone="success"
                  />
                  <MiniStat
                    label="Kalan hata"
                    value={String(selectedRunFile.json.summary.failed)}
                    tone="danger"
                  />
                  <MiniStat
                    label="Süre"
                    value={formatDuration(selectedRunFile.json.durationMs)}
                  />
                </div>

                <ScoreDriftPanel
                  summary={selectedRunFile.json.scoreDriftSummary}
                  fixtureDrifts={selectedRunFile.json.fixtureDrifts ?? []}
                />

                <ApplicationReevaluationPanel
                  run={selectedApplicationRun?.json}
                  actionState={applicationActionState}
                  error={applicationError}
                  selectedApplicationIds={selectedApplicationIds}
                  onRunDryRun={runApplicationDryRun}
                  onCopy={(key, value) =>
                    copyText(`${selectedRunFile.json.runId}:${key}`, value)
                  }
                  copiedKeyPrefix={selectedRunFile.json.runId}
                  copiedKey={copiedKey}
                  onToggleApplication={(applicationId) =>
                    setSelectedApplicationIds((previous) =>
                      previous.includes(applicationId)
                        ? previous.filter((id) => id !== applicationId)
                        : [...previous, applicationId]
                    )
                  }
                  onSelectLowRisk={() =>
                    setSelectedApplicationIds(
                      (selectedApplicationRun?.json.applicationDrifts ?? [])
                        .filter(
                          (item) =>
                            item.risk === "LOW" &&
                            isChangedApplicationDrift(item) &&
                            !item.hasCompatibilityWarnings
                        )
                        .map((item) => item.applicationId)
                    )
                  }
                  filter={applicationFilter}
                  onFilterChange={setApplicationFilter}
                  onClearSelection={() => setSelectedApplicationIds([])}
                  onApplySelected={applySelectedApplicationChanges}
                  onArchiveApplication={archiveApplication}
                  onArchiveSelectedApplications={archiveSelectedApplications}
                />

                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-b3">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                        <th className="px-3 py-2 font-medium">Fixture</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 font-medium">Technical</th>
                        <th className="px-3 py-2 font-medium">Overall</th>
                        <th className="px-3 py-2 font-medium">Segment</th>
                        <th className="px-3 py-2 font-medium">Evidence</th>
                        <th className="px-3 py-2 font-medium">JSON</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedRunFile.json.fixtures.map((fixture) => (
                        <tr
                          key={fixture.id}
                          className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40"
                        >
                          <td className="px-3 py-2 align-top font-medium">
                            {fixture.id}
                            {fixture.failures?.length ? (
                              <div className="mt-2 space-y-1 text-xs text-red-800 dark:text-red-300">
                                {fixture.failures.map((failure) => (
                                  <p key={failure}>{failure}</p>
                                ))}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 align-top">
                            <RunStatusBadge status={fixture.status} />
                          </td>
                          <td className="px-3 py-2 align-top">
                            {fixture.technicalScenario ?? "—"}
                            {fixture.expected?.technicalScenario && (
                              <p className="text-xs text-muted-foreground">
                                exp {fixture.expected.technicalScenario.min}-
                                {fixture.expected.technicalScenario.max}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2 align-top">
                            {fixture.overallFit ?? "—"}
                            {fixture.expected?.overallFit && (
                              <p className="text-xs text-muted-foreground">
                                exp {fixture.expected.overallFit.min}-
                                {fixture.expected.overallFit.max}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2 align-top">
                            {fixture.segment ?? "—"}
                            {fixture.expected?.allowedSegments?.length ? (
                              <p className="text-xs text-muted-foreground">
                                exp {fixture.expected.allowedSegments.join(", ")}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 align-top">
                            {fixture.evidenceConfidence ?? "—"}
                          </td>
                          <td className="px-3 py-2 align-top">
                            <CopyButton
                              label="Fixture JSON kopyala"
                              copied={
                                copiedKey ===
                                `${selectedRunFile.json.runId}:${fixture.id}:json`
                              }
                              onClick={() =>
                                copyText(
                                  `${selectedRunFile.json.runId}:${fixture.id}:json`,
                                  fixture
                                )
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function ScoreDriftPanel({
  summary,
  fixtureDrifts,
}: {
  summary?: ScoreDriftSummary;
  fixtureDrifts: FixtureDrift[];
}) {
  if (!summary) {
    return (
      <div className="rounded-lg border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
        Bu run eski formatta kaydedilmiş; score drift karşılaştırması yok.
      </div>
    );
  }

  if (!summary.baselineAvailable) {
    return (
      <div className="rounded-lg border border-border bg-muted/20 p-4">
        <div className="flex items-center gap-2">
          <DriftRiskBadge risk="UNKNOWN" />
          <p className="font-semibold">Score Drift</p>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Baseline bulunamadı. Bu run için skor drift karşılaştırması
          yapılamadı.
        </p>
      </div>
    );
  }

  const visibleDrifts = fixtureDrifts.filter(
    (drift) =>
      drift.status !== "compared" ||
      drift.driftRisk === "HIGH" ||
      drift.driftRisk === "MEDIUM" ||
      drift.changes?.segmentChanged ||
      drift.changes?.evidenceConfidenceChanged ||
      Number(drift.delta?.overallFit ?? 0) !== 0 ||
      Number(drift.delta?.technicalScenario ?? 0) !== 0
  );

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
        <div>
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-accent" />
            <p className="font-semibold">Score Drift</p>
            <DriftRiskBadge risk={summary.riskLevel} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Baseline: {summary.baselineRunId} · Current: {summary.currentRunId}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Drift pass/fail yerine geçmez; stored aday skorları otomatik
          güncellenmez.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-4">
        <MiniStat
          label="Karşılaştırılan"
          value={String(summary.totalFixturesCompared)}
        />
        <MiniStat
          label="Değişen"
          value={String(summary.changedFixtures)}
          tone={summary.changedFixtures > 0 ? "warning" : "default"}
        />
        <MiniStat
          label="Max overall Δ"
          value={String(summary.maxOverallDelta ?? "n/a")}
        />
        <MiniStat
          label="Segment Δ"
          value={String(summary.segmentChanges)}
          tone={summary.segmentChanges > 0 ? "danger" : "default"}
        />
      </div>

      {summary.notableChanges?.length ? (
        <div className="rounded-lg border border-border bg-muted/20 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Notable changes
          </p>
          <div className="mt-2 space-y-2">
            {summary.notableChanges.map((change) => (
              <div
                key={`${change.fixtureId}:${change.summary}`}
                className="text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <DriftRiskBadge risk={change.driftRisk} />
                  <span className="font-medium">{change.fixtureId}</span>
                </div>
                <p className="mt-1 text-muted-foreground">{change.summary}</p>
                <p className="text-xs text-muted-foreground">
                  {change.likelyReason}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-b3">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
              <th className="px-3 py-2 font-medium">Fixture</th>
              <th className="px-3 py-2 font-medium">Overall</th>
              <th className="px-3 py-2 font-medium">Technical</th>
              <th className="px-3 py-2 font-medium">Segment</th>
              <th className="px-3 py-2 font-medium">Evidence</th>
              <th className="px-3 py-2 font-medium">Risk</th>
              <th className="px-3 py-2 font-medium">Reason</th>
            </tr>
          </thead>
          <tbody>
            {(visibleDrifts.length ? visibleDrifts : fixtureDrifts.slice(0, 6)).map(
              (drift) => (
                <tr
                  key={drift.fixtureId}
                  className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40"
                >
                  <td className="px-3 py-2 align-top font-medium">
                    {drift.fixtureId}
                    {drift.status !== "compared" ? (
                      <p className="text-xs text-muted-foreground">
                        {drift.status}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 align-top">
                    {formatArrow(
                      drift.previous?.overallFit,
                      drift.current?.overallFit,
                      drift.delta?.overallFit
                    )}
                  </td>
                  <td className="px-3 py-2 align-top">
                    {formatArrow(
                      drift.previous?.technicalScenario,
                      drift.current?.technicalScenario,
                      drift.delta?.technicalScenario
                    )}
                  </td>
                  <td className="px-3 py-2 align-top">
                    {drift.previous?.segment ?? "—"} →{" "}
                    {drift.current?.segment ?? "—"}
                  </td>
                  <td className="px-3 py-2 align-top">
                    {drift.previous?.evidenceConfidence ?? "—"} →{" "}
                    {drift.current?.evidenceConfidence ?? "—"}
                  </td>
                  <td className="px-3 py-2 align-top">
                    <DriftRiskBadge risk={drift.driftRisk} />
                  </td>
                  <td className="max-w-[280px] px-3 py-2 align-top text-xs text-muted-foreground">
                    {drift.likelyReason}
                  </td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ApplicationReevaluationPanel({
  run,
  actionState,
  error,
  selectedApplicationIds,
  filter,
  copiedKey,
  copiedKeyPrefix,
  onRunDryRun,
  onCopy,
  onToggleApplication,
  onSelectLowRisk,
  onFilterChange,
  onClearSelection,
  onApplySelected,
  onArchiveApplication,
  onArchiveSelectedApplications,
}: {
  run?: ApplicationReevaluationRun;
  actionState: "idle" | "running" | "applying" | "applied" | "error";
  error: string | null;
  selectedApplicationIds: string[];
  filter: "all" | "warnings" | "legacy" | "segment" | "high";
  copiedKey: string | null;
  copiedKeyPrefix: string;
  onRunDryRun: () => void;
  onCopy: (key: string, value: unknown) => void;
  onToggleApplication: (applicationId: string) => void;
  onSelectLowRisk: () => void;
  onFilterChange: (value: "all" | "warnings" | "legacy" | "segment" | "high") => void;
  onClearSelection: () => void;
  onApplySelected: () => void;
  onArchiveApplication: (applicationId: string) => void;
  onArchiveSelectedApplications: () => void;
}) {
  const changedDrifts = run?.applicationDrifts.filter(isChangedApplicationDrift) ?? [];
  const baseDrifts = changedDrifts.length
    ? changedDrifts
    : run?.applicationDrifts.slice(0, 8) ?? [];
  const visibleDrifts = baseDrifts.filter((item) => {
    if (filter === "warnings") return Boolean(item.hasCompatibilityWarnings);
    if (filter === "legacy") {
      return (item.compatibilityWarnings ?? []).some((warning) =>
        /LEGACY_APPLICATION_FORMAT_MISMATCH|ANSWER_QUALITY_GATE_CHANGED/.test(
          warning.code
        )
      );
    }
    if (filter === "segment") return item.delta.segmentChanged === true;
    if (filter === "high") return item.risk === "HIGH";
    return true;
  });
  const copyPayload =
    run?.applicationReevaluationChatGptCopySummary ?? {
      markdownSummary:
        "Bu dry-run eski formatta kaydedilmiş; aday etki özeti bulunmuyor.",
      compactJson: {
        applicationReevaluationSummary: run?.applicationReevaluationSummary ?? null,
        applicationDrifts: changedDrifts.map(toCompactApplicationCopy),
      },
    };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Gauge className="h-4 w-4 text-accent" />
            <p className="font-semibold">Gerçek Aday Etki Analizi</p>
            {run ? (
              <DriftRiskBadge
                risk={run.applicationReevaluationSummary.riskLevel}
              />
            ) : null}
          </div>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Bu analiz, kayıtlı aday değerlendirmelerini değiştirmez. Güncel NEDA
            evaluator ile yeniden hesaplansa hangi adayların skoru değişirdi,
            bunu dry-run olarak gösterir.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={actionState === "running" || actionState === "applying"}
            onClick={onRunDryRun}
          >
            {actionState === "running"
              ? "Hesaplanıyor..."
              : "Gerçek aday etkisini hesapla"}
          </Button>
          <CopyButton
            label="GPT için aday etki raporunu kopyala"
            disabled={!run}
            copied={copiedKey === `${copiedKeyPrefix}:application-gpt`}
            onClick={() => onCopy("application-gpt", copyPayload)}
          />
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      ) : null}
      {actionState === "applied" ? (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-800 dark:text-emerald-300">
          Seçili aday değerlendirmeleri uygulandı. Sayfayı yenileyerek stored
          skorları kontrol edebilirsiniz.
        </div>
      ) : null}

      {!run ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
          Bu regression run için henüz gerçek aday dry-run sonucu yok.
        </div>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-5">
            <MiniStat
              label="Kontrol edilen"
              value={String(
                run.applicationReevaluationSummary.totalApplicationsChecked
              )}
            />
            <MiniStat
              label="Değişen"
              value={String(
                run.applicationReevaluationSummary.changedApplications
              )}
              tone={
                run.applicationReevaluationSummary.changedApplications > 0
                  ? "warning"
                  : "default"
              }
            />
            <MiniStat
              label="Segment Δ"
              value={String(run.applicationReevaluationSummary.segmentChanges)}
              tone={
                run.applicationReevaluationSummary.segmentChanges > 0
                  ? "danger"
                  : "default"
              }
            />
            <MiniStat
              label="Max düşüş"
              value={formatSigned(
                run.applicationReevaluationSummary.maxOverallDecrease
              )}
            />
            <MiniStat
              label="Warning"
              value={String(
                run.applicationReevaluationSummary
                  .applicationsWithCompatibilityWarnings ?? 0
              )}
              tone={
                (run.applicationReevaluationSummary
                  .applicationsWithCompatibilityWarnings ?? 0) > 0
                  ? "warning"
                  : "default"
              }
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-4">
            <MiniStat
              label="Bulunan"
              value={String(
                run.applicationReevaluationSummary.totalApplicationsFound ??
                  run.applicationReevaluationSummary.totalApplicationsChecked
              )}
            />
            <MiniStat
              label="Arşiv skip"
              value={String(
                run.applicationReevaluationSummary.archivedApplicationsSkipped ?? 0
              )}
            />
            <MiniStat
              label="Hariç skip"
              value={String(
                run.applicationReevaluationSummary.excludedApplicationsSkipped ?? 0
              )}
            />
            <MiniStat
              label="Test skip"
              value={String(
                run.applicationReevaluationSummary.testApplicationsSkipped ?? 0
              )}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              ["all", "Tümü"],
              ["warnings", "Sadece warning"],
              ["legacy", "Legacy/gate şüphesi"],
              ["segment", "Segment değişen"],
              ["high", "HIGH risk"],
            ].map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant={filter === value ? "default" : "outline"}
                size="sm"
                onClick={() => onFilterChange(value as typeof filter)}
              >
                {label}
              </Button>
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <MiniStat
              label="Legacy warning"
              value={String(
                run.applicationReevaluationSummary.legacyFormatWarnings ?? 0
              )}
            />
            <MiniStat
              label="Modül warning"
              value={String(
                run.applicationReevaluationSummary.moduleMismatchWarnings ?? 0
              )}
            />
            <MiniStat
              label="Component eksik"
              value={String(
                run.applicationReevaluationSummary.componentDataMissingWarnings ?? 0
              )}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-sm text-muted-foreground">
              {selectedApplicationIds.length} aday seçili. Compatibility
              warning veya HIGH risk olanlar otomatik seçilmez.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onSelectLowRisk}>
                Uyarısız LOW risk değişiklikleri seç
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onClearSelection}>
                Seçimi temizle
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={
                  selectedApplicationIds.length === 0 ||
                  actionState === "applying" ||
                  actionState === "running"
                }
                onClick={onApplySelected}
              >
                {actionState === "applying"
                  ? "Uygulanıyor..."
                  : "Seçili değişiklikleri uygula"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  selectedApplicationIds.length === 0 ||
                  actionState === "applying" ||
                  actionState === "running"
                }
                onClick={onArchiveSelectedApplications}
              >
                Seçili başvuruları arşivle
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-b3">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Seç</th>
                  <th className="px-3 py-2 font-medium">Firma / Rol</th>
                  <th className="px-3 py-2 font-medium">Aday</th>
                  <th className="px-3 py-2 font-medium">Overall</th>
                  <th className="px-3 py-2 font-medium">Segment</th>
                  <th className="px-3 py-2 font-medium">Evidence</th>
                  <th className="px-3 py-2 font-medium">Risk</th>
                  <th className="px-3 py-2 font-medium">Warning</th>
                  <th className="px-3 py-2 font-medium">Sebep</th>
                  <th className="px-3 py-2 font-medium">Aksiyon</th>
                </tr>
              </thead>
              <tbody>
                {visibleDrifts.map((item) => (
                  <tr
                    key={item.applicationId}
                    className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40"
                  >
                    <td className="px-3 py-2 align-top">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-border"
                        checked={selectedApplicationIds.includes(item.applicationId)}
                        disabled={item.recommendedAction === "skipped"}
                        onChange={() => onToggleApplication(item.applicationId)}
                        aria-label={`${item.candidateName} seç`}
                      />
                    </td>
                    <td className="min-w-[220px] px-3 py-2 align-top">
                      <p className="font-medium">{item.companyName ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.jobTitle ?? "Rol yok"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {[item.roleFamily, item.seniority].filter(Boolean).join(" · ")}
                      </p>
                    </td>
                    <td className="min-w-[180px] px-3 py-2 align-top">
                      <p className="font-medium">{item.candidateName}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.candidateEmail ?? "—"}
                      </p>
                    </td>
                    <td className="px-3 py-2 align-top">
                      {formatArrow(
                        item.stored?.overallFit,
                        item.fresh?.overallFit,
                        item.delta.overallFit as number | null
                      )}
                      <ComponentDeltaList item={item} />
                    </td>
                    <td className="px-3 py-2 align-top">
                      {item.stored?.segment ?? "—"} → {item.fresh?.segment ?? "—"}
                    </td>
                    <td className="px-3 py-2 align-top">
                      {item.stored?.evidenceConfidence ?? "—"} →{" "}
                      {item.fresh?.evidenceConfidence ?? "—"}
                    </td>
                    <td className="px-3 py-2 align-top">
                      <DriftRiskBadge risk={item.risk} />
                    </td>
                    <td className="min-w-[180px] px-3 py-2 align-top">
                      <CompatibilityWarningSummary item={item} />
                    </td>
                    <td className="max-w-[320px] px-3 py-2 align-top text-xs text-muted-foreground">
                      {item.likelyReason}
                    </td>
                    <td className="px-3 py-2 align-top">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onArchiveApplication(item.applicationId)}
                      >
                        Başvuruyu arşivle
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function ComponentDeltaList({ item }: { item: ApplicationDrift }) {
  const rows = (
    [
      ["Technical", item.delta.technicalScenario],
      ["Motivation", item.delta.motivationScore],
      ["GitHub", item.delta.githubScore],
      ["English", item.delta.englishFitScore],
      ["WorkStyle", item.delta.workStyleScore],
      ["Skill match", item.delta.candidateSkillMatchContribution],
    ] as Array<[string, unknown]>
  ).filter(([, value]) => typeof value === "number" && value !== 0);
  if (!rows.length) return null;
  return (
    <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
      {rows.slice(0, 4).map(([label, value]) => (
        <p key={label}>
          {label}: {formatSigned(value as number)}
        </p>
      ))}
    </div>
  );
}

function CompatibilityWarningSummary({ item }: { item: ApplicationDrift }) {
  const warnings = item.compatibilityWarnings ?? [];
  if (!warnings.length) {
    return (
      <Badge variant="outline" className="border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
        Yok
      </Badge>
    );
  }
  const highest = item.highestCompatibilitySeverity ?? warnings[0]?.severity;
  return (
    <div className="space-y-1">
      <Badge
        variant="outline"
        className={cn(
          "text-xs",
          highest === "HIGH"
            ? "border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300"
            : highest === "MEDIUM"
              ? "border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
              : "border-border bg-muted text-foreground"
        )}
      >
        {highest} warning
      </Badge>
      <div className="space-y-1">
        {warnings.slice(0, 3).map((warning) => (
          <p
            key={`${warning.code}:${warning.severity}`}
            className="text-xs text-muted-foreground"
            title={warning.message}
          >
            {shortWarningCode(warning.code)}
          </p>
        ))}
      </div>
    </div>
  );
}

function shortWarningCode(code: string) {
  if (/LEGACY|ANSWER_QUALITY/.test(code)) return "Legacy/gate";
  if (/MODULE/.test(code)) return "Modül farkı";
  if (/COMPONENT/.test(code)) return "Component eksik";
  if (/RUBRIC/.test(code)) return "Rubric farkı";
  if (/SCENARIO/.test(code)) return "Senaryo farkı";
  return code;
}

function RunStatusBadge({ status }: { status: "passed" | "failed" }) {
  return status === "passed" ? (
    <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
      <CheckCircle2 className="h-3.5 w-3.5" /> passed
    </Badge>
  ) : (
    <Badge className="gap-1 bg-red-600 text-white hover:bg-red-600">
      <XCircle className="h-3.5 w-3.5" /> failed
    </Badge>
  );
}

function CopyButton({
  label,
  copied,
  disabled,
  onClick,
}: {
  label: string;
  copied: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={onClick}
    >
      {copied ? (
        <Clipboard className="h-3.5 w-3.5" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {copied ? "Kopyalandı" : label}
    </Button>
  );
}

function MiniStat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "success" | "danger" | "warning";
}) {
  const toneClass =
    tone === "success"
      ? "text-emerald-700 dark:text-emerald-300"
      : tone === "danger"
        ? "text-red-700 dark:text-red-300"
        : tone === "warning"
          ? "text-amber-700 dark:text-amber-300"
        : "text-foreground";
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className={`mt-1 truncate text-sm font-semibold ${toneClass}`}>
        {value}
      </p>
    </div>
  );
}

function DriftRiskBadge({
  risk,
}: {
  risk: "LOW" | "MEDIUM" | "HIGH" | "INFO" | "UNKNOWN";
}) {
  const classes =
    risk === "HIGH"
      ? "border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300"
      : risk === "MEDIUM"
        ? "border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
        : risk === "LOW"
          ? "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300"
          : "border-border bg-muted text-foreground";
  return (
    <Badge variant="outline" className={cn("gap-1", classes)}>
      {risk === "HIGH" || risk === "MEDIUM" ? (
        <AlertTriangle className="h-3 w-3" />
      ) : null}
      Drift {risk}
    </Badge>
  );
}

function formatArrow(
  previous?: number | null,
  current?: number | null,
  delta?: number | null
) {
  const deltaText =
    typeof delta === "number" && delta !== 0
      ? ` (${delta > 0 ? "+" : ""}${delta})`
      : "";
  return `${previous ?? "—"} → ${current ?? "—"}${deltaText}`;
}

function formatSigned(value?: number | null | unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "n/a";
  return `${value > 0 ? "+" : ""}${value}`;
}

function groupApplicationRunsByRegressionId(
  applicationRuns: ApplicationReevaluationRunFile[]
) {
  return applicationRuns.reduce<Record<string, ApplicationReevaluationRunFile[]>>(
    (groups, runFile) => {
      const key = runFile.json.relatedNedaRegressionRunId ?? "unlinked";
      groups[key] = [...(groups[key] ?? []), runFile];
      return groups;
    },
    {}
  );
}

function isChangedApplicationDrift(item: ApplicationDrift) {
  return (
    item.delta.segmentChanged === true ||
    item.delta.evidenceConfidenceChanged === true ||
    Object.values(item.delta).some(
      (value) => typeof value === "number" && value !== 0
    )
  );
}

function toCompactApplicationCopy(item: ApplicationDrift) {
  return {
    applicationId: item.applicationId,
    companyName: item.companyName,
    jobTitle: item.jobTitle,
    candidateName: item.candidateName,
    storedOverall: item.stored?.overallFit ?? null,
    freshOverall: item.fresh?.overallFit ?? null,
    overallDelta: item.delta.overallFit ?? null,
    storedSegment: item.stored?.segment ?? null,
    freshSegment: item.fresh?.segment ?? null,
    risk: item.risk,
    likelyReason: item.likelyReason,
  };
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date(value));
}

function formatDuration(value: number) {
  if (value < 1000) return `${value} ms`;
  return `${(value / 1000).toFixed(1)}s`;
}
