"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Eye,
  Loader2,
  Sparkles,
} from "lucide-react";
import { NedaAiProcessingOverlay } from "@/components/ai/neda-ai-processing-overlay";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Stepper, type StepItem } from "@/components/ui/stepper";
import { Disclosure } from "@/components/ui/disclosure";
import type { JobAnalysisOutput } from "@/lib/job-analysis";
import { sortScenarioSuggestionsByVariant } from "@/lib/scenario-engine";
import { getScenarioPackageVisibilityBlockReason } from "@/lib/scenario-package-visibility";
import type { ReadyScenarioPackage } from "@/lib/scenario-packages-db";
import {
  deriveScenarioDomains,
  deriveScenarioTaxonomy,
  SCENARIO_FORMAT_LABELS,
  type ScenarioFormatKey,
} from "@/lib/scenario-taxonomy";
import type {
  SavedScenarioSuggestion,
  ScenarioGenerationUsage,
} from "@/lib/scenario-suggestions-db";
import { getScenarioSuggestionDisplayModel } from "@/lib/scenario-suggestion-display";
import type {
  CompanyWorkPackDiagnosticsView,
  CompanyWorkPackDegradedView,
  WorkPackIssueOriginStage,
  WorkPackPipelineStage,
} from "@/lib/work-pack-diagnostics";

type ApiResponse = {
  ok: boolean;
  suggestions?: SavedScenarioSuggestion[];
  suggestion?: SavedScenarioSuggestion;
  scenarioPackage?: ReadyScenarioPackage;
  generationUsage?: ScenarioGenerationUsage;
  generationJob?: ScenarioGenerationJobView | null;
  provider?: "openai" | "deterministic_fallback";
  fallbackUsed?: boolean;
  warnings?: string[];
  code?: string;
  phase?: string;
  retryMode?: string;
  retryable?: boolean;
  attempts?: number;
  elapsedMs?: number;
  error?: string;
  message?: string;
  status?: string;
  workPackBuilt?: boolean;
  candidateSafePreviewBuilt?: boolean;
  candidatePublishable?: boolean;
  automatedEvaluationEnabled?: boolean;
  scenarioPackageReady?: boolean;
  initialAiOutputAvailable?: boolean;
  repairAttempted?: boolean;
  repairResponseAvailable?: boolean;
  repairApplied?: boolean;
  repairProgress?: CompanyWorkPackDiagnosticsView["repairProgress"];
  finalPreviewAvailable?: boolean;
  originalIssueCount?: number;
  resolvedIssueCount?: number;
  remainingIssueCount?: number;
  introducedIssueCount?: number;
  remainingIssueCodes?: string[];
  previewRedactionCount?: number;
  previewRedactions?: CompanyWorkPackDegradedView["previewRedactions"];
  issues?: CompanyWorkPackDegradedView["issues"];
  timeline?: CompanyWorkPackDegradedView["timeline"];
  preview?: CompanyWorkPackDegradedView["preview"];
  previewFailureReason?: string;
  workPackDiagnostics?: CompanyWorkPackDiagnosticsView;
};

type ScenarioGenerationJobView = {
  id: string;
  status: string;
  userTitle: string;
  userMessage: string;
  resultScenarioIds?: string[];
};

export function ScenarioSuggestionsSection({
  jobAnalysisId,
  jobAnalysisSummary,
  analysisOutput,
  initialSuggestions,
  initialReadyPackage,
  initialGenerationUsage,
  initialGenerationJob,
  initialDegradedWorkPack = null,
}: {
  jobAnalysisId: string;
  jobAnalysisSummary: {
    companyName: string;
    sector: string;
    roleFamily: string;
    seniority: string;
    jobTitle: string;
    createdAt: string;
  };
  analysisOutput: JobAnalysisOutput;
  initialSuggestions: SavedScenarioSuggestion[];
  initialReadyPackage: ReadyScenarioPackage | null;
  initialGenerationUsage: ScenarioGenerationUsage;
  initialGenerationJob?: ScenarioGenerationJobView | null;
  initialDegradedWorkPack?: CompanyWorkPackDiagnosticsView | null;
}) {
  const [suggestions, setSuggestions] =
    React.useState<SavedScenarioSuggestion[]>(
      sortScenarioSuggestionsByVariant(initialSuggestions)
    );
  const [readyPackage, setReadyPackage] =
    React.useState<ReadyScenarioPackage | null>(initialReadyPackage);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [selectingId, setSelectingId] = React.useState<string | null>(null);
  const [selectionStartedAt, setSelectionStartedAt] = React.useState<number | null>(
    null
  );
  const [selectionElapsedMs, setSelectionElapsedMs] = React.useState(0);
  const [selectionFailure, setSelectionFailure] = React.useState<{
    suggestionId: string;
    retryable: boolean;
    attempts?: number;
    elapsedMs?: number;
  } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [degradedWorkPack, setDegradedWorkPack] =
    React.useState<CompanyWorkPackDiagnosticsView | null>(
      initialDegradedWorkPack
    );
  const [generationUsage, setGenerationUsage] =
    React.useState<ScenarioGenerationUsage>(initialGenerationUsage);
  const [generationStatus, setGenerationStatus] = React.useState<{
    provider?: "openai" | "deterministic_fallback";
    fallbackUsed?: boolean;
    warnings: string[];
  }>({
    provider: initialSuggestions.some((suggestion) => suggestion.isAiGenerated)
      ? "openai"
      : initialSuggestions.length
        ? "deterministic_fallback"
        : undefined,
    fallbackUsed: Boolean(initialGenerationUsage.fallbackMessage),
    warnings: initialGenerationUsage.fallbackMessage
      ? [initialGenerationUsage.fallbackMessage]
      : [],
  });
  const [generationJob, setGenerationJob] =
    React.useState<ScenarioGenerationJobView | null>(
      initialGenerationJob ??
        (initialGenerationUsage.activeJobStatus
        ? {
            id: initialGenerationUsage.activeJobId ?? "active",
            status: initialGenerationUsage.activeJobStatus,
            userTitle:
              initialGenerationUsage.activeJobStatus === "RETRY_WAIT"
                ? "NEDA önerileri iyileştiriyor"
                : "NEDA role özel senaryo önerilerini hazırlıyor",
            userMessage:
              initialGenerationUsage.activeJobMessage ??
              "Panelde çalışmaya devam edebilirsin. Öneriler hazır olduğunda sana bildirim göndereceğiz.",
          }
        : null)
    );
  const [completionMessage, setCompletionMessage] = React.useState<string | null>(
    null
  );
  const selectedSuggestion = suggestions.find((suggestion) => suggestion.isSelected);
  const activeGenerationJob = isActiveGenerationJob(generationJob);
  const stepStates = getWorkflowStepStates({
    hasSuggestions: suggestions.length > 0,
    hasSelectedScenario: Boolean(selectedSuggestion),
    hasReadyPackage: Boolean(readyPackage),
  });

  const generate = async (regenerate = false) => {
    if (activeGenerationJob) return;
    if (regenerate) {
      const confirmed = window.confirm(
        "Yeni senaryo önerileri oluşturulacak. Bu işlem başarılı olursa 1 üretim hakkı kullanır. Mevcut öneriler değişebilir. Devam etmek istiyor musunuz?"
      );
      if (!confirmed) return;
    }
    setIsGenerating(true);
    setError(null);
    setDegradedWorkPack(null);
    const response = await fetch("/api/scenario-suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobAnalysisId, regenerate }),
    });
    const json = (await response.json()) as ApiResponse;
    setIsGenerating(false);

    if (!response.ok || !json.ok || !json.suggestions) {
      setError(json.error ?? "Senaryo önerileri oluşturulamadı.");
      return;
    }
    setSuggestions(sortScenarioSuggestionsByVariant(json.suggestions));
    if (json.generationUsage) setGenerationUsage(json.generationUsage);
    setGenerationJob(json.generationJob ?? generationJob ?? null);
    setGenerationStatus({
      provider: json.provider,
      fallbackUsed: json.fallbackUsed,
      warnings: json.warnings ?? [],
    });
  };

  const refreshGenerationJob = React.useCallback(async () => {
    const response = await fetch(
      `/api/scenario-generation-jobs?jobAnalysisId=${encodeURIComponent(jobAnalysisId)}`,
      { cache: "no-store" }
    ).catch(() => null);
    if (!response?.ok) return;
    const json = (await response.json()) as ApiResponse;
    if (!json.ok) return;
    const wasActive = isActiveGenerationJob(generationJob);
    setGenerationJob(json.generationJob ?? null);
    if (json.suggestions) {
      setSuggestions(sortScenarioSuggestionsByVariant(json.suggestions));
    }
    if (json.generationUsage) setGenerationUsage(json.generationUsage);
    if (
      wasActive &&
      json.generationJob &&
      ["READY", "FALLBACK_READY", "FAILED"].includes(json.generationJob.status)
    ) {
      setCompletionMessage(json.generationJob.userTitle);
      setGenerationStatus((current) => ({
        ...current,
        provider: json.suggestions?.some((suggestion) => suggestion.isAiGenerated)
          ? "openai"
          : current.provider,
        fallbackUsed: json.generationJob?.status !== "READY",
      }));
    }
  }, [generationJob, jobAnalysisId]);

  React.useEffect(() => {
    if (!activeGenerationJob) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshGenerationJob();
      }
    }, 7000);
    return () => window.clearInterval(interval);
  }, [activeGenerationJob, refreshGenerationJob]);

  React.useEffect(() => {
    if (!selectingId || !selectionStartedAt) {
      setSelectionElapsedMs(0);
      return;
    }
    const tick = () => setSelectionElapsedMs(Date.now() - selectionStartedAt);
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [selectingId, selectionStartedAt]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("section") !== "scenario-selection") return;
    window.setTimeout(() => {
      document
        .getElementById("scenario-selection")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  }, []);

  const select = async (suggestionId: string) => {
    if (readyPackage) return;
    setSelectingId(suggestionId);
    setSelectionStartedAt(Date.now());
    setSelectionElapsedMs(0);
    setSelectionFailure(null);
    setError(null);
    setDegradedWorkPack(null);
    let response: Response;
    let json: ApiResponse;
    try {
      response = await fetch(`/api/scenario-suggestions/${suggestionId}/select`, {
        method: "POST",
      });
      json = (await response.json()) as ApiResponse;
    } catch {
      setSelectingId(null);
      setSelectionStartedAt(null);
      setSelectionFailure({ suggestionId, retryable: true });
      setError("Senaryo çalışma paketi hazırlanamadı. Lütfen tekrar deneyin.");
      return;
    }
    setSelectingId(null);
    setSelectionStartedAt(null);

    if (
      response.ok &&
      json.ok &&
      json.status === "DEGRADED_UNREPAIRED" &&
      json.candidateSafePreviewBuilt === true &&
      json.candidatePublishable === false &&
      json.automatedEvaluationEnabled === false &&
      json.scenarioPackageReady === false &&
      json.preview &&
      json.issues &&
      json.timeline
    ) {
      setDegradedWorkPack({
        status: "DEGRADED_UNREPAIRED",
        workPackBuilt: true,
        candidateSafePreviewBuilt: true,
        candidatePublishable: false,
        automatedEvaluationEnabled: false,
        scenarioPackageReady: false,
        initialAiOutputAvailable: Boolean(json.initialAiOutputAvailable),
        repairAttempted: Boolean(json.repairAttempted),
        repairResponseAvailable: Boolean(json.repairResponseAvailable),
        repairApplied: Boolean(json.repairApplied),
        repairProgress: json.repairProgress ?? "NONE",
        finalPreviewAvailable: true,
        originalIssueCount:
          json.originalIssueCount ?? json.issues.length,
        resolvedIssueCount: json.resolvedIssueCount ?? 0,
        remainingIssueCount:
          json.remainingIssueCount ?? json.issues.length,
        introducedIssueCount: json.introducedIssueCount ?? 0,
        remainingIssueCodes: json.remainingIssueCodes ?? [],
        previewRedactionCount: json.previewRedactionCount ?? 0,
        previewRedactions: json.previewRedactions ?? [],
        issues: json.issues,
        timeline: json.timeline,
        preview: json.preview,
      });
      return;
    }

    if (json.workPackDiagnostics) {
      setDegradedWorkPack(json.workPackDiagnostics);
    }

    if (!response.ok || !json.ok || !json.suggestion) {
      setError(json.message ?? json.error ?? "Senaryo seçimi kaydedilemedi.");
      if (json.retryable || json.code === "WORK_PACK_GENERATION_FAILED") {
        setSelectionFailure({
          suggestionId,
          retryable: Boolean(json.retryable ?? true),
          attempts: json.attempts,
          elapsedMs: json.elapsedMs,
        });
      }
      return;
    }

    setSuggestions((current) =>
      sortScenarioSuggestionsByVariant(
        current.map((item) => ({
          ...item,
          isSelected: item.id === json.suggestion?.id,
          selectedAt:
            item.id === json.suggestion?.id
              ? json.suggestion.selectedAt
              : undefined,
        }))
      )
    );
    if (json.scenarioPackage) {
      setReadyPackage(json.scenarioPackage);
      setGenerationUsage((current) => ({ ...current, locked: true }));
    }
  };

  return (
    <section className="space-y-5">
      <WorkflowStepper steps={stepStates} />

      <NextActionCard
        hasSuggestions={suggestions.length > 0}
        hasSelectedScenario={Boolean(selectedSuggestion)}
        hasReadyPackage={Boolean(readyPackage)}
        isGenerating={isGenerating}
        generationUsage={generationUsage}
        onGenerate={() => generate(false)}
        jobAnalysisId={jobAnalysisId}
      />

      <NedaAiProcessingOverlay
        scope={selectingId ? "scenario_work_pack" : "scenario_generation"}
        title={
          selectingId
            ? "NEDA seçilen senaryo için çalışma paketini hazırlıyor"
            : undefined
        }
        subtitle={
          selectingId
            ? "Seçtiğiniz senaryoya göre adayın cevaplayacağı sorular, yardımcı materyaller ve değerlendirme akışı oluşturuluyor."
            : undefined
        }
        active={Boolean(isGenerating || activeGenerationJob || selectingId)}
        variant="page-center"
        context={{
          companyName: jobAnalysisSummary.companyName,
          sector: jobAnalysisSummary.sector,
          roleTitle: jobAnalysisSummary.jobTitle,
          roleFamily: jobAnalysisSummary.roleFamily,
          seniority: jobAnalysisSummary.seniority,
          technologies: [
            ...analysisOutput.testedSkillRecommendations,
            ...analysisOutput.supportingSkillRecommendations,
          ],
        }}
      />

      {error && (
        <div className="flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>
          {selectionFailure?.retryable && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => select(selectionFailure.suggestionId)}
              disabled={Boolean(selectingId)}
            >
              Tekrar dene
            </Button>
          )}
        </div>
      )}

      {degradedWorkPack ? (
        <WorkPackDegradedPreviewPanel result={degradedWorkPack} />
      ) : null}

      <CompactAnalysisSummary
        summary={jobAnalysisSummary}
        analysis={analysisOutput}
      />

      <ScenarioSelectionPanel
        suggestions={suggestions}
        selectedSuggestion={selectedSuggestion}
        readyPackage={readyPackage}
        isGenerating={isGenerating}
        selectingId={selectingId}
        selectionElapsedMs={selectionElapsedMs}
        generationUsage={generationUsage}
        generationStatus={generationStatus}
        generationJob={generationJob}
        completionMessage={completionMessage}
        onGenerate={() => generate(false)}
        onRegenerate={() => generate(true)}
        onSelect={select}
      />

      <SelectedScenarioCompact
        suggestionsExist={suggestions.length > 0}
        suggestion={selectedSuggestion}
      />

      <ReadyPackagePanel
        suggestionsExist={suggestions.length > 0}
        selectedSuggestion={selectedSuggestion}
        readyPackage={readyPackage}
        jobAnalysisId={jobAnalysisId}
      />
    </section>
  );
}

export function WorkPackDegradedPreviewPanel({
  result,
}: {
  result: CompanyWorkPackDiagnosticsView;
}) {
  const degraded = result.status === "DEGRADED_UNREPAIRED";
  return (
    <Card
      className="border-amber-300 bg-amber-50/70 dark:border-amber-900/70 dark:bg-amber-950/20"
      data-testid="work-pack-degraded-preview"
    >
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <CardTitle className="text-base">
                {degraded
                  ? "Materyal önizlemesi hazır; değerlendirme katmanı beklemede"
                  : "Work-pack güvenlik kontrolünden geçmedi"}
              </CardTitle>
              <CardDescription className="mt-1 text-amber-900/80 dark:text-amber-200/80">
                {degraded
                  ? (result.previewRedactionCount ?? 0) > 0
                    ? `Materyaller üretildi ve güvenli ham içerik önizlemesi hazırlandı. AI repair, ${result.previewRedactionCount} materyal açıklamasındaki yönlendirici ifadeyi güvenli biçimde düzeltemedi. İlgili açıklama önizlemeden gizlendi. Aday yayını ve otomatik değerlendirme kapalı.`
                  : result.repairProgress === "PARTIAL"
                    ? `Materyaller güvenli biçimde üretildi. AI repair ${result.resolvedIssueCount} sorunu düzeltti; değerlendirme bağlantısında ${result.remainingIssueCount} sorun kaldı. Önizleme kullanılabilir, ancak aday yayını ve otomatik değerlendirme kapalı.`
                    : `Materyaller üretildi ancak değerlendirme katmanında ${result.remainingIssueCount} sorun çözülemedi. Materyal önizlemesi kullanılabilir; aday yayını ve otomatik değerlendirme şu anda kapalı.`
                  : `${result.resolvedIssueCount} sorun düzeltildi; ${result.remainingIssueCount} hard sorun kaldı. ${result.previewFailureReason}`}
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline" className="border-amber-400 text-amber-800 dark:text-amber-300">
            Final status: {result.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-4">
          <DegradedCapabilityState
            label="Repair progress"
            value={result.repairProgress}
          />
          <DegradedCapabilityState
            label="Candidate-safe preview"
            enabled={result.candidateSafePreviewBuilt}
          />
          <DegradedCapabilityState
            label="Aday yayını"
            enabled={result.candidatePublishable}
          />
          <DegradedCapabilityState
            label="Otomatik değerlendirme"
            enabled={result.automatedEvaluationEnabled}
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-4">
          <DegradedCapabilityState
            label="Original issue"
            value={String(result.originalIssueCount)}
          />
          <DegradedCapabilityState
            label="Düzeltilen issue"
            value={String(result.resolvedIssueCount)}
          />
          <DegradedCapabilityState
            label="Kalan issue"
            value={String(result.remainingIssueCount)}
          />
          <DegradedCapabilityState
            label="Gizlenen açıklama"
            value={String(result.previewRedactionCount ?? 0)}
          />
        </div>

        {degraded && (result.previewRedactions ?? []).length > 0 ? (
          <div className="rounded-md border border-amber-200 bg-background p-3 text-sm dark:border-amber-900/60">
            <p className="font-semibold">Önizlemede gizlenen materyal açıklaması</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              {(result.previewRedactions ?? []).map((redaction) => (
                <li key={`${redaction.artifactId}-${redaction.field}`}>
                  {redaction.artifactTitle}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <Disclosure
          title={`Repair issue geçmişi (${result.resolvedIssueCount} resolved / ${result.remainingIssueCount} unresolved)`}
          defaultOpen
        >
          <div className="space-y-3">
            {result.issues.map((issue, index) => (
              <div
                key={`${issue.code}-${index}`}
                className="rounded-md border border-amber-200 bg-background p-3 dark:border-amber-900/60"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{issue.code}</Badge>
                  <Badge variant={issue.resolved ? "success" : "warning"}>
                    {issue.resolved ? "resolved" : "unresolved"}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-foreground">{issue.message}</p>
                <dl className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                  <div>
                    <dt className="inline font-semibold">Problem origin: </dt>
                    <dd className="inline">
                      {workPackOriginLabel(issue.originStage)}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold">Detected step: </dt>
                    <dd className="inline">
                      {workPackStageLabel(issue.detectedStage)}
                    </dd>
                  </div>
                  {issue.resolutionStage && (
                    <div>
                      <dt className="inline font-semibold">Resolved step: </dt>
                      <dd className="inline">
                        {workPackStageLabel(issue.resolutionStage)}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            ))}
          </div>
        </Disclosure>

        <Disclosure title="Faz zaman çizelgesi">
          <ol className="space-y-2">
            {result.timeline.map((phase) => (
              <li
                key={phase.stage}
                className="flex flex-col gap-1 rounded-md border border-border bg-background p-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold">{phase.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {phase.summary}
                  </p>
                </div>
                <Badge variant="outline">{phase.status}</Badge>
              </li>
            ))}
          </ol>
        </Disclosure>

        {degraded && (
        <Disclosure title="Candidate-safe materyal önizlemesi" defaultOpen>
          <div className="space-y-5">
            <div>
              <h3 className="font-semibold text-foreground">
                {result.preview.title}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {result.preview.candidateBrief.problem}
              </p>
              <p className="mt-2 text-sm text-foreground">
                {result.preview.candidateBrief.task}
              </p>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              {result.preview.artifacts.map((artifact) => (
                <article
                  key={artifact.id}
                  className="rounded-md border border-border bg-background p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold">{artifact.title}</h4>
                    <Badge variant="outline">
                      {artifact.evidenceTier ?? "core"}
                    </Badge>
                  </div>
                  {artifact.description ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {artifact.description}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                      Materyal açıklaması güvenlik kontrolü nedeniyle bu önizlemede gizlendi.
                    </p>
                  )}
                  <pre className="mt-3 max-h-56 overflow-auto rounded bg-muted/50 p-2 text-xs">
                    {JSON.stringify(artifact.content, null, 2)}
                  </pre>
                </article>
              ))}
            </div>

            <div className="space-y-3">
              {result.preview.questions.map((question, index) => (
                <article
                  key={question.id}
                  className="rounded-md border border-border bg-background p-3"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Soru {index + 1}
                  </p>
                  <h4 className="mt-1 text-sm font-semibold">
                    {question.title}
                  </h4>
                  <p className="mt-2 text-sm text-foreground">
                    {question.prompt}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </Disclosure>
        )}
      </CardContent>
    </Card>
  );
}

function DegradedCapabilityState({
  label,
  enabled,
  value,
}: {
  label: string;
  enabled?: boolean;
  value?: string;
}) {
  return (
    <div className="rounded-md border border-border bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold">
        {value ?? (enabled ? "Kullanılabilir" : "Kapalı")}
      </p>
    </div>
  );
}

function workPackOriginLabel(origin: WorkPackIssueOriginStage) {
  const labels: Record<WorkPackIssueOriginStage, string> = {
    AI_GENERATION: "AI üretimi",
    STRUCTURAL_PARSE: "Yapısal kontrol",
    CANDIDATE_SAFETY_VALIDATION: "Candidate güvenlik kontrolü",
    DETERMINISTIC_EVALUATOR_VALIDATION: "Deterministik evaluator kontrolü",
    AI_SEMANTIC_REVIEW: "AI semantik inceleme",
    AI_REPAIR: "AI repair",
    REPAIR_MERGE: "Repair merge",
    POST_REPAIR_CANONICALIZATION: "Repair sonrası canonicalization",
    FINAL_VALIDATION: "Final validation",
    PREVIEW: "Önizleme",
    STAGING: "Staging",
    PERSISTENCE: "Persistence",
    VALIDATOR_RULE: "Validator kuralı",
    REPAIR_PIPELINE: "Repair pipeline",
  };
  return labels[origin];
}

function workPackStageLabel(stage: WorkPackPipelineStage) {
  const labels: Record<WorkPackPipelineStage, string> = {
    AI_GENERATION: "AI üretimi",
    STRUCTURAL_PARSE: "Yapısal kontrol",
    CANDIDATE_SAFETY_VALIDATION: "Candidate güvenlik kontrolü",
    DETERMINISTIC_EVALUATOR_VALIDATION:
      "Deterministik evaluator kontrolü",
    AI_SEMANTIC_REVIEW: "AI semantik inceleme",
    AI_REPAIR: "AI repair",
    REPAIR_MERGE: "Repair merge",
    POST_REPAIR_CANONICALIZATION: "Repair sonrası canonicalization",
    FINAL_VALIDATION: "Repair sonrası final kontrol",
    PREVIEW: "Önizleme sonucu",
    STAGING: "Staging",
    PERSISTENCE: "Persistence",
  };
  return labels[stage];
}

function getWorkflowStepStates({
  hasSuggestions,
  hasSelectedScenario,
  hasReadyPackage,
}: {
  hasSuggestions: boolean;
  hasSelectedScenario: boolean;
  hasReadyPackage: boolean;
}): StepItem[] {
  const step2Completed = hasSuggestions && hasSelectedScenario;
  const step3Completed = hasReadyPackage;
  const activeIndex = step3Completed ? -1 : step2Completed ? 2 : 1;

  return [
    { title: "İlan Analizi", hint: "Tamamlandı", status: "completed" },
    {
      title: "Senaryo Seçimi",
      hint: "Adaylara uygulanacak senaryo",
      status: step2Completed ? "completed" : activeIndex === 1 ? "active" : "waiting",
    },
    {
      title: "Adaya Hazır Paket",
      hint: "Yayına hazır seçim",
      status: step3Completed ? "completed" : activeIndex === 2 ? "active" : "waiting",
    },
  ];
}

function WorkflowStepper({ steps }: { steps: StepItem[] }) {
  return (
    <Card className="border-border/70">
      <CardContent className="p-5">
        <Stepper steps={steps} />
      </CardContent>
    </Card>
  );
}

function NextActionCard({
  hasSuggestions,
  hasSelectedScenario,
  hasReadyPackage,
  isGenerating,
  generationUsage,
  jobAnalysisId,
  onGenerate,
}: {
  hasSuggestions: boolean;
  hasSelectedScenario: boolean;
  hasReadyPackage: boolean;
  isGenerating: boolean;
  generationUsage: ScenarioGenerationUsage;
  jobAnalysisId: string;
  onGenerate: () => void;
}) {
  let text = "Senaryo paketi yayına hazır.";
  let badge = "Yayına hazır";
  let action: React.ReactNode = null;

  if (hasReadyPackage) {
    text =
      "Senaryo paketi sabitlendi. Başvuru linkini açmak için ilanı ayrıca yayınlayın.";
    badge = "Yayına hazır";
    action = (
      <Link
        href={`/company/jobs/${jobAnalysisId}`}
        className={buttonVariants({ size: "sm" })}
      >
        İlanı yayınla
      </Link>
    );
  } else if (!hasSuggestions) {
    text =
      "İlan analizi hazır. Şimdi bu ilana uygun senaryo önerileri oluşturabilirsiniz.";
    badge = "Sıradaki adım";
    action = (
      <Button
        type="button"
        onClick={onGenerate}
        disabled={isGenerating}
        className="gap-1.5"
      >
        {isGenerating ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        Senaryo önerileri oluştur
      </Button>
    );
  } else if (!hasSelectedScenario) {
    text = "3 senaryo önerisi hazır. Adaylara uygulanacak senaryoyu seçin.";
    badge = "Seçim bekliyor";
  } else if (!hasReadyPackage) {
    text = "Senaryo seçildi. İlan detayında yayınlama adımına geçebilirsiniz.";
    badge = "Yayına hazır";
    action = (
      <Link
        href={`/company/jobs/${jobAnalysisId}`}
        className={buttonVariants({ size: "sm" })}
      >
        İlanı yayınla
      </Link>
    );
  }

  return (
    <Card className="border-border/70 bg-card">
      <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{badge}</Badge>
            <p className="text-sm font-semibold text-foreground">Sonraki aksiyon</p>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
          <p className="text-xs text-muted-foreground">
            Senaryo üretim hakkı: {generationUsage.used}/{generationUsage.limit} kullanıldı
          </p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </CardContent>
    </Card>
  );
}

function CompactAnalysisSummary({
  summary,
  analysis,
}: {
  summary: {
    companyName: string;
    sector: string;
    roleFamily: string;
    seniority: string;
    jobTitle: string;
    createdAt: string;
  };
  analysis: JobAnalysisOutput;
}) {
  const scenarioDisplay = deriveScenarioTaxonomy({
    roleFamily: summary.roleFamily,
    jobTitle: summary.jobTitle,
    scenarioType: analysis.recommendedScenarioType,
    problemContext: analysis.scenarioBriefText,
    testedSkills: analysis.testedSkillRecommendations,
    measuredSkillAreas: analysis.criticalSkillAtlasAreas,
    supportingSkills: analysis.supportingSkillRecommendations,
  });
  return (
    <Card className="border-border/70">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">NEDA İlan Analizi Özeti</CardTitle>
            <CardDescription>
              İlan analizi tamamlandı; detaylar gerektiğinde açılabilir.
            </CardDescription>
          </div>
          <Badge variant="outline">Tamamlandı</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
          <SummaryMetric label="Firma" value={summary.companyName} />
          <SummaryMetric label="Sektör" value={summary.sector} />
          <SummaryMetric label="Rol" value={summary.roleFamily} />
          <SummaryMetric label="Seviye" value={summary.seniority} />
          <SummaryMetric label="Süre" value={analysis.recommendedDuration} />
          <SummaryMetric
            label="Senaryo formatı"
            value={scenarioDisplay.formatLabel}
          />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <PackageBlock title="Test edilecek yetenekler">
            <ChipGroup items={analysis.testedSkillRecommendations} />
          </PackageBlock>
          <PackageBlock title="Kritik Skill Atlas alanları">
            <ChipGroup items={analysis.criticalSkillAtlasAreas} />
          </PackageBlock>
        </div>
        <details className="group rounded-md border border-border bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-foreground">
            <span>Analiz detaylarını göster</span>
            <span className="text-xs font-medium text-muted-foreground group-open:hidden">
              Aç
            </span>
            <span className="hidden text-xs font-medium text-muted-foreground group-open:inline">
              Kapat
            </span>
          </summary>
          <div className="grid gap-4 border-t border-border p-4 text-sm lg:grid-cols-2">
            <PackageBlock title="Firma bağlamı özeti">
              <p>{analysis.companyContextSummary}</p>
            </PackageBlock>
            <PackageBlock title="Öne çıkan iş problemleri">
              <BulletList items={analysis.businessProblems} />
            </PackageBlock>
            <PackageBlock title="Destekleyici yetenekler">
              <ChipGroup items={analysis.supportingSkillRecommendations} tone="info" />
            </PackageBlock>
            <PackageBlock title="Senaryo motoru brief’i">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {scenarioDisplay.domainTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-border bg-muted/30 px-2 py-1 text-xs font-medium text-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <p>{analysis.scenarioBriefText}</p>
            </PackageBlock>
          </div>
          <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
            Kayıt tarihi: {new Date(summary.createdAt).toLocaleString("tr-TR")}
          </p>
        </details>
      </CardContent>
    </Card>
  );
}

function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 line-clamp-2 text-sm font-semibold text-foreground">
        {value || "Belirtilmedi"}
      </p>
    </div>
  );
}

function ScenarioSelectionPanel({
  suggestions,
  selectedSuggestion,
  readyPackage,
  isGenerating,
  selectingId,
  selectionElapsedMs,
  generationUsage,
  generationStatus,
  generationJob,
  completionMessage,
  onGenerate,
  onRegenerate,
  onSelect,
}: {
  suggestions: SavedScenarioSuggestion[];
  selectedSuggestion?: SavedScenarioSuggestion;
  readyPackage: ReadyScenarioPackage | null;
  isGenerating: boolean;
  selectingId: string | null;
  selectionElapsedMs: number;
  generationUsage: ScenarioGenerationUsage;
  generationStatus: {
    provider?: "openai" | "deterministic_fallback";
    fallbackUsed?: boolean;
    warnings: string[];
  };
  generationJob: ScenarioGenerationJobView | null;
  completionMessage: string | null;
  onGenerate: () => void;
  onRegenerate: () => void;
  onSelect: (suggestionId: string) => void;
}) {
  const activeJob = isActiveGenerationJob(generationJob);
  const displayModel = getScenarioSuggestionDisplayModel({
    generationJob,
    suggestions,
  });
  const hasReadyAiResult = displayModel.mode === "AI_READY";
  const regenerateDisabled =
    isGenerating ||
    activeJob ||
    generationUsage.remaining <= 0 ||
    generationUsage.locked ||
    Boolean(readyPackage);
  return (
    <Card id="scenario-selection" className="scroll-mt-24 border-border/70">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle>Senaryo Seçimi</CardTitle>
            <CardDescription>
              NEDA bu ilan için role uygun senaryo formatı ve teknik alan
              önerdi. Final senaryo seçimi firmaya aittir.
            </CardDescription>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant={generationStatus.provider === "openai" ? "info" : "outline"}>
                {activeJob
                  ? "Role özel öneriler hazırlanıyor"
                  : hasReadyAiResult
                  ? "AI önerileri hazır"
                  : suggestions.length
                    ? "Hazır öneriler"
                    : "Öneri bekliyor"}
              </Badge>
              <span>
                Üretim hakkı: {generationUsage.used}/{generationUsage.limit} kullanıldı
              </span>
              {generationUsage.locked && <span>Yayınlanan senaryo değiştirilemez.</span>}
            </div>
          </div>
          {suggestions.length === 0 ? (
            <Button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating}
              className="gap-1.5"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Senaryo önerileri oluştur
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={onRegenerate}
              disabled={regenerateDisabled}
              className="gap-1.5"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {activeJob ? "NEDA hazırlıyor" : "Önerileri yenile"}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {selectingId && (
          <WorkPackSelectionProgress elapsedMs={selectionElapsedMs} />
        )}
        {activeJob && generationJob && (
          <div className="mb-4 rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40 p-3 text-sm text-sky-900 dark:text-sky-300">
            <p className="font-semibold">{generationJob.userTitle}</p>
            <p className="mt-1">{generationJob.userMessage}</p>
          </div>
        )}
        {completionMessage && !activeJob && (
          <div className="mb-4 rounded-md border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-900 dark:text-emerald-300">
            {completionMessage}
          </div>
        )}
        {generationStatus.fallbackUsed && generationStatus.warnings.length > 0 && (
          <div className="mb-4 rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-900 dark:text-amber-300">
            {generationStatus.warnings[0]}
          </div>
        )}
        {generationUsage.remaining <= 0 && !generationUsage.locked && (
          <div className="mb-4 rounded-md border border-border bg-muted/20 p-3 text-sm text-muted-foreground">
            {hasReadyAiResult
              ? "AI öneri üretim hakkınız doldu. Mevcut AI önerileri gösteriliyor."
              : "Bu ilan için senaryo yenileme hakkı doldu. Mevcut önerilerden birini seçebilirsiniz."}
          </div>
        )}
        {suggestions.length === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-muted/20 p-5 text-sm text-muted-foreground">
            Henüz senaryo önerisi oluşturulmadı.
          </div>
        ) : (
          <div className="space-y-5">
            <ScenarioSuggestionGroup
              title={displayModel.title}
              description={displayModel.description}
              sourceLabel={displayModel.cardSourceLabel}
              suggestions={displayModel.suggestions}
              selectingId={selectingId}
              selectionLocked={Boolean(readyPackage)}
              onSelect={onSelect}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function WorkPackSelectionProgress({ elapsedMs }: { elapsedMs: number }) {
  return (
    <div className="mb-4 rounded-md border border-sky-100 bg-sky-50/80 p-3 text-sm text-sky-950 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-semibold">
          <Loader2 className="h-4 w-4 animate-spin" />
          NEDA seçilen senaryo için çalışma paketini hazırlıyor
        </div>
        <span className="text-xs font-medium">
          Geçen süre: {formatElapsedDuration(elapsedMs)}
        </span>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-4">
        {[
          "Seçilen senaryo okunuyor",
          "Aday görevleri tasarlanıyor",
          "Yardımcı materyaller oluşturuluyor",
          "Materyal-soru bağlantıları doğrulanıyor",
          "Domain ve kalite kontrolü yapılıyor",
          "Gerekirse yeniden deneniyor",
        ].map((step) => (
          <div
            key={step}
            className="rounded-md border border-sky-100 bg-white/70 px-3 py-2 text-xs font-medium text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200"
          >
            {step}
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-sky-800 dark:text-sky-300/80">
        İşlem beklenenden uzun sürerse NEDA kalite kontrol geçmezse süre sınırı
        içinde yeniden deneyecek. Hatalı veya yedek materyal göstermiyoruz.
      </p>
    </div>
  );
}

function ScenarioSuggestionGroup({
  title,
  description,
  sourceLabel,
  suggestions,
  selectingId,
  selectionLocked,
  onSelect,
}: {
  title: string;
  description: string;
  sourceLabel: string;
  suggestions: SavedScenarioSuggestion[];
  selectingId: string | null;
  selectionLocked: boolean;
  onSelect: (suggestionId: string) => void;
}) {
  if (suggestions.length === 0) return null;
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        {suggestions.map((suggestion) => (
          <ScenarioCard
            key={suggestion.id}
            suggestion={suggestion}
            sourceLabel={sourceLabel}
            isSelecting={selectingId === suggestion.id}
            selectionLocked={selectionLocked}
            onSelect={() => onSelect(suggestion.id)}
          />
        ))}
      </div>
    </div>
  );
}

function SelectedScenarioCompact({
  suggestionsExist,
  suggestion,
}: {
  suggestionsExist: boolean;
  suggestion?: SavedScenarioSuggestion;
}) {
  if (!suggestionsExist) {
    return null;
  }

  if (!suggestion) {
    return (
      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Seçilen Senaryo</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
            Henüz senaryo seçilmedi.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/30 dark:bg-emerald-950/40">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-emerald-700 text-white hover:bg-emerald-700">
                Seçili senaryo
              </Badge>
              <Badge variant="outline">{variantLabel(suggestion.variant)}</Badge>
            </div>
            <div>
              <CardTitle className="text-lg leading-snug">
                {suggestion.title}
              </CardTitle>
              <ScenarioFormatSummary item={suggestion} />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 lg:grid-cols-3">
          <PackageBlock title="Neden önerildi?">
            <p>{suggestion.companyExplanation}</p>
          </PackageBlock>
          <PackageBlock title="Neyi ölçer?">
            <ChipGroup items={suggestion.measuredSkillAreasJson.slice(0, 5)} />
          </PackageBlock>
          <PackageBlock title="Adaydan beklenen">
            <p>{shortenText(suggestion.candidateTask, 190)}</p>
          </PackageBlock>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <DisclosureBlock title="Aday önizlemesini gör">
            <CandidatePreviewContent suggestion={suggestion} />
          </DisclosureBlock>
          <DisclosureBlock title="Kanıt beklentilerini gör">
            <EvidenceExpectationsContent suggestion={suggestion} />
          </DisclosureBlock>
        </div>
      </CardContent>
    </Card>
  );
}

function ReadyPackagePanel({
  suggestionsExist,
  selectedSuggestion,
  readyPackage,
  jobAnalysisId,
}: {
  suggestionsExist: boolean;
  selectedSuggestion?: SavedScenarioSuggestion;
  readyPackage: ReadyScenarioPackage | null;
  jobAnalysisId: string;
}) {
  if (!suggestionsExist) {
    return null;
  }

  if (!readyPackage) {
    return (
      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Adaya Hazır Paket</CardTitle>
              <CardDescription>
                Seçili senaryo henüz yayına hazır paket olarak kaydedilmedi.
              </CardDescription>
            </div>
            <Badge variant="outline">Taslak</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Senaryo seçildi. İlan detayına geçerek yayınlama adımını tamamlayın.
          </p>
          <Link
            href={`/company/jobs/${jobAnalysisId}`}
            className={buttonVariants({ size: "sm" })}
          >
            İlanı yayınla
          </Link>
        </CardContent>
      </Card>
    );
  }

  const blockReason = getScenarioPackageVisibilityBlockReason(readyPackage);
  if (blockReason) {
    return (
      <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/30">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">
                Paket kalite kontrolünden geçmedi
              </CardTitle>
              <CardDescription>
                Hatalı veya yedek materyal göstermiyoruz. Senaryo paketinin
                tekrar oluşturulması gerekiyor.
              </CardDescription>
            </div>
            <Badge className="bg-amber-600 text-white hover:bg-amber-600">
              Hazır değil
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="text-sm text-amber-900 dark:text-amber-200">
          Bu paket aday ekranında açılmayacak. Yeni bir senaryo paketi
          hazırlanıp kalite kontrolünden geçtikten sonra yayınlanabilir.
        </CardContent>
      </Card>
    );
  }

  const packageMatchesSelection =
    readyPackage.sourceScenarioSuggestionId === selectedSuggestion?.id;

  return (
    <Card className="border-emerald-200 dark:border-emerald-900/50 bg-card">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-emerald-700 text-white hover:bg-emerald-700">
                Yayına hazır
              </Badge>
              {!packageMatchesSelection && (
                <Badge className="bg-amber-600 text-white hover:bg-amber-600">
                  Eski seçim
                </Badge>
              )}
            </div>
            <div>
              <CardTitle className="text-lg leading-snug">
                Yayına Hazır Senaryo: {readyPackage.title}
              </CardTitle>
              <CardDescription className="mt-2">
                {new Date(readyPackage.preparedAt).toLocaleString("tr-TR")} ·{" "}
                {variantLabel(readyPackage.variant)}
                {readyPackage.assessmentDurationMinutes
                  ? ` · ${readyPackage.assessmentDurationMinutes} dk`
                  : ""}
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/company/jobs/${readyPackage.jobAnalysisId}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              İlanı yayınla
            </Link>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!packageMatchesSelection && (
          <div className="rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-900 dark:text-amber-300">
            Bu ilan için senaryo yayına hazırlandı ve kilitlendi. Önceki paket
            korunur; yeni seçimle güncellenemez.
          </div>
        )}
        <div className="grid gap-3 lg:grid-cols-3">
          <PackageBlock title="Adaya gösterilecek">
            <p>{shortenText(readyPackage.candidateTask, 190)}</p>
          </PackageBlock>
          <PackageBlock title="Ölçülen yetenekler">
            <ChipGroup items={readyPackage.testedSkillsJson} />
          </PackageBlock>
          <PackageBlock title="Cevap alanları">
            <BulletList items={readyPackage.answerFieldsJson} />
          </PackageBlock>
        </div>
        <DisclosureBlock title="Paket detaylarını göster">
          <ReadyPackageDetails readyPackage={readyPackage} />
        </DisclosureBlock>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Bu paket ilan yayınlandığında aday akışına bağlanacaktır. Başvuru
          linkini açmak için ilan detayında “İlanı yayınla” aksiyonunu kullanın.
        </p>
      </CardContent>
    </Card>
  );
}

function DisclosureBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return <Disclosure title={title}>{children}</Disclosure>;
}

function CandidatePreviewContent({
  suggestion,
}: {
  suggestion: SavedScenarioSuggestion;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PackageBlock title="Senaryo bağlamı">
        <p>{suggestion.companyContext}</p>
      </PackageBlock>
      <PackageBlock title="Bildirilen problem">
        {suggestion.scenarioMode === "SENIOR_REVIEW_SIMULATION" &&
        suggestion.seniorReviewCaseJson ? (
          <SeniorReviewCaseSummary reviewCase={suggestion.seniorReviewCaseJson} />
        ) : (
          <>
            <p>{suggestion.problemContext}</p>
            <BulletList items={suggestion.reportedProblemJson} />
          </>
        )}
      </PackageBlock>
      <PackageBlock title="Aday görevi">
        <p>{suggestion.candidateTask}</p>
      </PackageBlock>
      <PackageBlock title="Cevap alanları">
        <BulletList items={suggestion.answerFieldsJson} />
      </PackageBlock>
      <PackageBlock title="Follow-up soruları">
        <BulletList items={suggestion.followUpQuestionsJson} />
      </PackageBlock>
    </div>
  );
}

function EvidenceExpectationsContent({
  suggestion,
}: {
  suggestion: SavedScenarioSuggestion;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PackageBlock title="Güçlü cevapta beklenen sinyaller">
        <BulletList items={suggestion.expectedStrongSignalsJson} />
      </PackageBlock>
      <PackageBlock title="Zayıf cevapta dikkat edilecek noktalar">
        <BulletList items={suggestion.weakSignalsJson} />
      </PackageBlock>
    </div>
  );
}

function SeniorReviewCaseSummary({
  reviewCase,
}: {
  reviewCase: NonNullable<SavedScenarioSuggestion["seniorReviewCaseJson"]>;
}) {
  return (
    <div className="space-y-3">
      <div>
        <p className="font-medium text-foreground">{reviewCase.caseTitle}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {reviewCase.caseContext}
        </p>
      </div>
      <div className="rounded-md border border-amber-100 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/40 p-3">
        <p className="text-xs font-semibold text-amber-900 dark:text-amber-300">
          İncelenecek {reviewCase.juniorOrMidSolution.authorLevel} çözüm
        </p>
        <p className="mt-1 text-sm leading-relaxed">
          {reviewCase.juniorOrMidSolution.summary}
        </p>
        <div className="mt-2 space-y-2">
          {reviewCase.juniorOrMidSolution.answerSections.map((section) => (
            <div key={section.label} className="rounded-md bg-card/75 p-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {section.label}
              </p>
              <p className="mt-1 whitespace-pre-line text-xs leading-relaxed">
                {section.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ReadyPackageDetails({
  readyPackage,
}: {
  readyPackage: ReadyScenarioPackage;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PackageBlock title="Adaya gösterilecek içerik">
        <div className="space-y-3">
          <p>{readyPackage.companyContext}</p>
          {readyPackage.scenarioMode === "SENIOR_REVIEW_SIMULATION" &&
          readyPackage.seniorReviewCaseJson ? (
            <SeniorReviewCaseSummary reviewCase={readyPackage.seniorReviewCaseJson} />
          ) : (
            <>
              <p>{readyPackage.problemContext}</p>
              <BulletList items={readyPackage.reportedProblemJson} />
            </>
          )}
          <p>{readyPackage.candidateTask}</p>
        </div>
      </PackageBlock>
      <PackageBlock title="Ölçülen yetenekler">
        <div className="space-y-3">
          <ChipGroup
            label="Skill Atlas alanları"
            items={readyPackage.measuredSkillAreasJson}
          />
          <ChipGroup
            label="Test edilen yetenekler"
            items={readyPackage.testedSkillsJson}
          />
          {readyPackage.supportingSkillsJson.length > 0 && (
            <ChipGroup
              label="Destekleyici bağlam"
              items={readyPackage.supportingSkillsJson}
              tone="info"
            />
          )}
        </div>
      </PackageBlock>
      <PackageBlock title="Güçlü cevapta beklenen sinyaller">
        <BulletList items={readyPackage.expectedStrongSignalsJson} />
      </PackageBlock>
      <PackageBlock title="Zayıf cevapta dikkat edilecek noktalar">
        <BulletList items={readyPackage.weakSignalsJson} />
      </PackageBlock>
      <PackageBlock title="Follow-up soruları">
        <BulletList items={readyPackage.followUpQuestionsJson} />
      </PackageBlock>
    </div>
  );
}

function SelectedScenarioPackage({
  suggestionsExist,
  suggestion,
}: {
  suggestionsExist: boolean;
  suggestion?: SavedScenarioSuggestion;
}) {
  if (!suggestionsExist) {
    return (
      <SelectedScenarioEmptyState>
        Henüz senaryo önerisi oluşturulmadı. Önce senaryo önerileri oluşturun.
      </SelectedScenarioEmptyState>
    );
  }

  if (!suggestion) {
    return (
      <SelectedScenarioEmptyState>
        Henüz senaryo seçilmedi. Aday akışına bağlanacak senaryo paketini
        görmek için bir senaryo seçin.
      </SelectedScenarioEmptyState>
    );
  }

  return (
    <Card className="border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/30 dark:bg-emerald-950/40">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-emerald-700 text-white hover:bg-emerald-700">
                Seçili senaryo
              </Badge>
              <Badge variant="outline">{variantLabel(suggestion.variant)}</Badge>
              <span className="rounded-full border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
                {suggestion.difficulty}
              </span>
            </div>
            <div>
              <CardTitle className="text-lg leading-snug">
                Seçilen Senaryo: {suggestion.title}
              </CardTitle>
              <ScenarioFormatSummary item={suggestion} />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 lg:grid-cols-4">
          <PackageBlock title="Neden önerildi?">
            <p>{suggestion.companyExplanation}</p>
          </PackageBlock>

          <PackageBlock title="Ölçüm odağı">
            <ChipGroup items={suggestion.measuredSkillAreasJson.slice(0, 5)} />
          </PackageBlock>

          <PackageBlock title="Adaydan beklenen">
            <p>{shortenText(suggestion.candidateTask, 210)}</p>
          </PackageBlock>

          <PackageBlock title="Beklenen kanıt">
            <BulletList items={suggestion.expectedStrongSignalsJson.slice(0, 3)} />
          </PackageBlock>
        </div>

        <PackageBlock title="Hangi yetenekleri ölçer?">
          <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
            <ChipGroup
              label="Skill Atlas alanları"
              items={suggestion.measuredSkillAreasJson}
            />
            <ChipGroup
              label="Test edilen yetenekler"
              items={suggestion.testedSkillsJson}
            />
            {suggestion.supportingSkillsJson.length > 0 && (
              <div className="rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40 p-3 lg:max-w-xs">
                <ChipGroup
                  label="Destekleyici bağlam"
                  items={suggestion.supportingSkillsJson}
                  tone="info"
                />
                <p className="mt-2 text-xs leading-relaxed text-sky-900 dark:text-sky-300/75">
                  Destekleyici yetenekler bağlamı destekler; doğrudan test
                  edilen ana beceriler yukarıdadır.
                </p>
              </div>
            )}
          </div>
        </PackageBlock>

        <details className="group rounded-md border border-border bg-card" open>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-foreground">
            <span>Aday ekranı önizlemesi</span>
            <span className="text-xs font-medium text-muted-foreground group-open:hidden">
              Aç
            </span>
            <span className="hidden text-xs font-medium text-muted-foreground group-open:inline">
              Kapat
            </span>
          </summary>
          <div className="grid gap-4 border-t border-border p-4 text-sm lg:grid-cols-2">
            <PackageBlock title="Senaryo bağlamı">
              <p>{suggestion.companyContext}</p>
            </PackageBlock>
            <PackageBlock title="Bildirilen problem">
              <p>{suggestion.problemContext}</p>
              <BulletList items={suggestion.reportedProblemJson} />
            </PackageBlock>
            <PackageBlock title="Aday görevi">
              <p>{suggestion.candidateTask}</p>
            </PackageBlock>
            <PackageBlock title="Cevap alanları">
              <BulletList items={suggestion.answerFieldsJson} />
            </PackageBlock>
            <PackageBlock title="Follow-up soruları">
              <BulletList items={suggestion.followUpQuestionsJson} />
            </PackageBlock>
          </div>
          <p className="border-t border-border px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            Not: Bu önizleme henüz aday başvuru akışına bağlanmamıştır. Bağlama
            sonraki fazda yapılacaktır.
          </p>
        </details>

        <div className="grid gap-4 lg:grid-cols-2">
          <PackageBlock title="Güçlü cevapta beklenen sinyaller">
            <BulletList items={suggestion.expectedStrongSignalsJson} />
          </PackageBlock>
          <PackageBlock title="Zayıf cevapta dikkat edilecek noktalar">
            <BulletList items={suggestion.weakSignalsJson} />
          </PackageBlock>
        </div>

      </CardContent>
    </Card>
  );
}

function SelectedScenarioEmptyState({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Card className="border-border/70">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Seçilen Senaryo Paketi</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
          {children}
        </div>
      </CardContent>
    </Card>
  );
}

function ReadyScenarioPackageSummary({
  readyPackage,
}: {
  readyPackage: ReadyScenarioPackage;
}) {
  return (
    <Card className="border-emerald-200 dark:border-emerald-900/50 bg-card">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-emerald-700 text-white hover:bg-emerald-700">
                Adaya hazır
              </Badge>
              <Badge variant="outline">{variantLabel(readyPackage.variant)}</Badge>
              {readyPackage.assessmentDurationMinutes ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
                  <Clock3 className="h-3.5 w-3.5" />
                  {readyPackage.assessmentDurationMinutes} dk
                </span>
              ) : null}
              <span className="rounded-full border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
                {readyPackage.difficulty}
              </span>
            </div>
            <div>
              <CardTitle className="text-lg leading-snug">
                Adaya Hazır Senaryo Paketi: {readyPackage.title}
              </CardTitle>
              <ScenarioFormatSummary item={readyPackage} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Hazırlanma: {new Date(readyPackage.preparedAt).toLocaleString("tr-TR")}
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {readyPackage.scenarioDataPack && (
          <ReadyWorkPackDiagnostics readyPackage={readyPackage} />
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <PackageBlock title="Adaya gösterilecek içerik">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Senaryo bağlamı
                </p>
                <p>{readyPackage.companyContext}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Bildirilen problem
                </p>
                <p>{readyPackage.problemContext}</p>
                <BulletList items={readyPackage.reportedProblemJson} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Aday görevi
                </p>
                <p>{readyPackage.candidateTask}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Cevap alanları
                  </p>
                  <BulletList items={readyPackage.answerFieldsJson} />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Follow-up soruları
                  </p>
                  <BulletList items={readyPackage.followUpQuestionsJson} />
                </div>
              </div>
            </div>
          </PackageBlock>

          <div className="space-y-4">
            <PackageBlock title="Ölçülen yetenekler">
              <div className="space-y-3">
                <ChipGroup
                  label="Skill Atlas alanları"
                  items={readyPackage.measuredSkillAreasJson}
                />
                <ChipGroup
                  label="Test edilen yetenekler"
                  items={readyPackage.testedSkillsJson}
                />
                {readyPackage.supportingSkillsJson.length > 0 && (
                  <div className="rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40 p-3">
                    <ChipGroup
                      label="Destekleyici bağlam"
                      items={readyPackage.supportingSkillsJson}
                      tone="info"
                    />
                  </div>
                )}
              </div>
            </PackageBlock>

            <PackageBlock title="Firma hangi kanıtı beklemeli?">
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Güçlü cevapta beklenen sinyaller
                  </p>
                  <BulletList items={readyPackage.expectedStrongSignalsJson} />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Zayıf cevapta dikkat edilecek noktalar
                  </p>
                  <BulletList items={readyPackage.weakSignalsJson} />
                </div>
              </div>
            </PackageBlock>
          </div>
        </div>

        <p className="rounded-md border border-border bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground">
          Bu paket şu an aday akışına bağlanmaya hazırdır. Aday linki oluşturma
          ve başvuru akışına bağlama sonraki fazda yapılacaktır.
        </p>
      </CardContent>
    </Card>
  );
}

function ReadyWorkPackDiagnostics({
  readyPackage,
}: {
  readyPackage: ReadyScenarioPackage;
}) {
  const pack = readyPackage.scenarioDataPack;
  if (!pack) return null;
  const metadata = readyPackage.scenarioDataPackGenerationMetadata;
  const validation = metadata?.validationReport;
  const validationItems = [
    ...(validation?.errors ?? []).map((item) => `Hata: ${item}`),
    ...(validation?.warnings ?? []).map((item) => `Uyarı: ${item}`),
  ];
  return (
    <PackageBlock title="AI çalışma paketi ve doğrulama">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={metadata?.source === "AI_GENERATED" ? "info" : "outline"}>
            {metadata?.source === "AI_GENERATED"
              ? "AI destekli paket"
              : "Güvenli yedek paket"}
          </Badge>
          {metadata?.cacheStatus && (
            <Badge variant="outline">Önceden hazırlanmış içerik kullanıldı</Badge>
          )}
          {validation && (
            <Badge variant={validation.ok ? "default" : "danger"}>
              Kontrol: {validation.ok ? "geçti" : "blokladı"}
            </Badge>
          )}
          {readyPackage.scenarioDataPackHash && (
            <span className="text-xs text-muted-foreground">
              Snapshot: {readyPackage.scenarioDataPackHash.slice(0, 12)}
            </span>
          )}
        </div>
        {metadata && (
          <dl className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-foreground/70">Paket durumu</dt>
              <dd>{metadata.source === "AI_GENERATED" ? "AI destekli hazırlandı" : "Güvenli yedek üretim kullanıldı"}</dd>
            </div>
          </dl>
        )}
        {metadata?.fallbackReason && (
          <p className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
            Yedek üretim notu: {metadata.fallbackReason}
          </p>
        )}
        {validationItems.length > 0 && <BulletList items={validationItems} />}
        <div className="grid gap-3 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Artifact seti
            </p>
            <BulletList
              items={pack.artifacts.map(
                (artifact) =>
                  `${artifact.title} (${artifact.type}) - ${artifact.description}`
              )}
            />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Aday cevap bölümleri
            </p>
            <BulletList
              items={pack.answerSections.map(
                (section) =>
                  `${section.title} - ${section.responseMode} (${section.estimatedMinutes} dk)`
              )}
            />
          </div>
        </div>
      </div>
    </PackageBlock>
  );
}

function PackageBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-border bg-card p-3 text-sm leading-relaxed text-foreground/80">
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h4>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function ScenarioCard({
  suggestion,
  sourceLabel,
  isSelecting,
  selectionLocked,
  onSelect,
}: {
  suggestion: SavedScenarioSuggestion;
  sourceLabel: string;
  isSelecting: boolean;
  selectionLocked: boolean;
  onSelect: () => void;
}) {
  return (
    <Card
      data-testid="scenario-card"
      className={`border-border/70 ${
        suggestion.isSelected ? "border-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/40" : "bg-card"
      }`}
    >
      <CardHeader className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={suggestion.isSelected ? "default" : "outline"}>
              {variantLabel(suggestion.variant)}
            </Badge>
            <Badge variant={sourceLabel === "AI üretimi" ? "info" : "outline"}>
              {sourceLabel}
            </Badge>
            {suggestion.scenarioMode === "SENIOR_REVIEW_SIMULATION" && (
              <Badge variant="secondary">Senior Review</Badge>
            )}
          </div>
          {suggestion.isSelected && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Seçildi
            </span>
          )}
        </div>
        <div>
          <CardTitle className="text-base leading-snug">
            {suggestion.title}
          </CardTitle>
          <ScenarioFormatSummary item={suggestion} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-full border border-border bg-card px-2 py-1">
            {suggestion.difficulty}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm leading-relaxed text-foreground/80">
          {suggestion.companyExplanation}
        </p>

        <ChipGroup
          label="Ölçülen alanlar"
          items={suggestion.measuredSkillAreasJson}
        />
        <ChipGroup label="Test edilen" items={suggestion.testedSkillsJson} />

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={suggestion.isSelected ? "secondary" : "outline"}
            size="sm"
            onClick={onSelect}
            disabled={isSelecting || suggestion.isSelected || selectionLocked}
            className="gap-1.5"
            data-testid="select-scenario-button"
          >
            {isSelecting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : suggestion.isSelected ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : null}
            {suggestion.isSelected
              ? "Seçildi"
              : selectionLocked
                ? "Seçim kilitli"
                : "Senaryoyu seç"}
          </Button>
        </div>

        <details className="group rounded-md border border-border bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm font-medium text-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-4 w-4" />
              Detayı gör
            </span>
            <span className="text-xs text-muted-foreground group-open:hidden">
              Aç
            </span>
            <span className="hidden text-xs text-muted-foreground group-open:inline">
              Kapat
            </span>
          </summary>
          <div className="space-y-4 border-t border-border p-3 text-sm">
            <DetailBlock title="Firma bağlamı">
              <p>{suggestion.companyContext}</p>
            </DetailBlock>
            <DetailBlock title="Problem bağlamı">
              {suggestion.scenarioMode === "SENIOR_REVIEW_SIMULATION" &&
              suggestion.seniorReviewCaseJson ? (
                <SeniorReviewCaseSummary reviewCase={suggestion.seniorReviewCaseJson} />
              ) : (
                <p>{suggestion.problemContext}</p>
              )}
            </DetailBlock>
            <DetailBlock title="Raporlanan belirtiler">
              <BulletList items={suggestion.reportedProblemJson} />
            </DetailBlock>
            <DetailBlock title="Aday görevi">
              <p>{suggestion.candidateTask}</p>
            </DetailBlock>
            <DetailBlock title="Cevap alanları">
              <BulletList items={suggestion.answerFieldsJson} />
            </DetailBlock>
            <DetailBlock title="Güçlü cevap sinyalleri">
              <BulletList items={suggestion.expectedStrongSignalsJson} />
            </DetailBlock>
            <DetailBlock title="Zayıf cevap sinyalleri">
              <BulletList items={suggestion.weakSignalsJson} />
            </DetailBlock>
            <DetailBlock title="Follow-up soruları">
              <BulletList items={suggestion.followUpQuestionsJson} />
            </DetailBlock>
            <DetailBlock title="Rubrik profili">
              <p className="font-mono text-xs text-muted-foreground">
                {suggestion.rubricProfile}
              </p>
            </DetailBlock>
            {suggestion.supportingSkillsJson.length > 0 && (
              <DetailBlock title="Destekleyici yetenekler">
                <ChipGroup items={suggestion.supportingSkillsJson} tone="info" />
              </DetailBlock>
            )}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function ChipGroup({
  label,
  items,
  tone = "default",
}: {
  label?: string;
  items: string[];
  tone?: "default" | "info";
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <span
            key={item}
            className={`rounded-full border px-2 py-1 text-xs font-medium ${
              tone === "info"
                ? "border-sky-100 dark:border-sky-900/50 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300"
                : "border-border bg-muted/40 text-foreground"
            }`}
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

type ScenarioDisplaySource = {
  scenarioMode?: string;
  scenarioType: string;
  title?: string;
  problemContext?: string;
  candidateTask?: string;
  rubricProfile?: string;
  testedSkillsJson?: string[];
  measuredSkillAreasJson?: string[];
  supportingSkillsJson?: string[];
  selectionTagsJson?: string[];
  scenarioFormat?: string;
  scenarioFormatLabel?: string;
  scenarioDomainLabel?: string;
  scenarioDomainTagsJson?: string[];
  reportedProblemJson?: string[];
  answerFieldsJson?: string[];
  expectedStrongSignalsJson?: string[];
  evaluationApproach?: {
    id: string;
    label: string;
  } | null;
};

function ScenarioFormatSummary({ item }: { item: ScenarioDisplaySource }) {
  const display = scenarioDisplayFor(item);
  return (
    <div className="mt-2 space-y-2">
      {item.evaluationApproach ? (
        <div className="space-y-0.5 text-sm text-muted-foreground">
          <p>
            Değerlendirme yaklaşımı: {item.evaluationApproach.label}
          </p>
          <p>
            Senaryo türü: {display.formatLabel} · {display.domainLabel}
          </p>
        </div>
      ) : (
        <CardDescription>
          {display.formatLabel} · {display.domainLabel}
        </CardDescription>
      )}
      <div className="flex flex-wrap gap-1.5">
        {display.domainTags.slice(0, 3).map((tag) => (
          <span
            key={tag}
            className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}

function scenarioDisplayFor(item: ScenarioDisplaySource) {
  const format = deriveScenarioTaxonomy({
    scenarioMode: item.scenarioMode,
    scenarioType: item.scenarioType,
    title: item.title,
    problemContext: item.problemContext,
    candidateTask: item.candidateTask,
    rubricProfile: item.rubricProfile,
    testedSkills: item.testedSkillsJson,
    measuredSkillAreas: item.measuredSkillAreasJson,
    supportingSkills: item.supportingSkillsJson,
    selectionTags: item.selectionTagsJson,
  });
  const storedFormatKey = scenarioFormatKeyFromStoredValue(item.scenarioFormat);
  const effectiveFormatKey = storedFormatKey ?? format.formatKey;
  const effectiveFormatLabel =
    item.scenarioFormatLabel ??
    (storedFormatKey ? SCENARIO_FORMAT_LABELS[storedFormatKey] : format.formatLabel);
  if (item.scenarioDomainLabel && item.scenarioDomainTagsJson?.length) {
    return {
      formatKey: effectiveFormatKey,
      formatLabel: effectiveFormatLabel,
      domainLabel: item.scenarioDomainLabel,
      domainTags: item.scenarioDomainTagsJson,
    };
  }

  const domain = deriveScenarioDomains({
    scenarioMode: item.scenarioMode,
    scenarioType: item.scenarioType,
    scenarioTitle: item.title,
    problemContext: item.problemContext,
    candidateTask: item.candidateTask,
    rubricProfile: item.rubricProfile,
    reportedSymptoms: item.reportedProblemJson,
    responseAreas: item.answerFieldsJson,
    strongSignals: item.expectedStrongSignalsJson,
    testedSkills: item.testedSkillsJson,
    measuredSkillAreas: item.measuredSkillAreasJson,
  });
  return {
    formatKey: effectiveFormatKey,
    formatLabel: effectiveFormatLabel,
    domainLabel: domain.domainLabel,
    domainTags: domain.domainTags,
  };
}

function scenarioFormatKeyFromStoredValue(
  value?: string
): ScenarioFormatKey | null {
  if (!value) return null;
  if (value in SCENARIO_FORMAT_LABELS) return value as ScenarioFormatKey;
  const aliases: Record<string, ScenarioFormatKey> = {
    internal_tool_implementation: "INTERNAL_TOOL_IMPLEMENTATION",
    feature_implementation: "FEATURE_IMPLEMENTATION",
    customer_support_troubleshooting: "CUSTOMER_SUPPORT_TRIAGE",
    support_implementation: "CUSTOMER_SUPPORT_TRIAGE",
    incident_diagnosis: "OPERATIONAL_INCIDENT_REVIEW",
    data_analysis: "DATA_METRIC_ANALYSIS",
    feature_design: "FEATURE_IMPLEMENTATION",
    debugging: "CODE_DEBUGGING",
    code_review: "CODE_DEBUGGING",
  };
  return aliases[value] ?? null;
}

function DetailBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h4>
      <div className="leading-relaxed text-foreground/80">{children}</div>
    </section>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/50" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function variantLabel(variant: string) {
  if (variant === "FAST") return "Hızlı";
  if (variant === "BALANCED") return "Dengeli";
  if (variant === "DIFFERENTIATING") return "Ayırt edici";
  return variant;
}

function isActiveGenerationJob(job: ScenarioGenerationJobView | null) {
  return Boolean(
    job && ["QUEUED", "GENERATING", "RETRY_WAIT"].includes(job.status)
  );
}

function shortenText(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;
  const trimmed = value.slice(0, maxLength).trimEnd();
  const lastSpace = trimmed.lastIndexOf(" ");
  return `${trimmed.slice(0, Math.max(lastSpace, maxLength - 20))}...`;
}

function formatElapsedDuration(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (minutes <= 0) return `${remainder} sn`;
  return `${minutes} dk ${String(remainder).padStart(2, "0")} sn`;
}
