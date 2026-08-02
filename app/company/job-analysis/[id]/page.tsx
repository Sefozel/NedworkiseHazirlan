import Link from "next/link";
import { FileSearch } from "lucide-react";
import { AiPayloadInspector } from "@/components/admin/ai-payload-inspector";
import { CompanyShell } from "@/components/company/company-shell";
import { ScenarioSuggestionsSection } from "@/components/company/job-analysis/scenario-suggestions-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getJobAnalysisById } from "@/lib/job-analysis-db";
import { getReadyScenarioPackage } from "@/lib/scenario-packages-db";
import { getScenarioGenerationJobStatus } from "@/lib/scenario-generation-jobs";
import {
  getScenarioGenerationUsage,
  listScenarioSuggestions,
} from "@/lib/scenario-suggestions-db";
import { requireCompanyUser } from "@/lib/auth/guards";
import {
  buildScenarioPackageDebugSnapshotEvent,
  findLatestWorkPackAttemptId,
  isAiPayloadDebugEnabled,
  listAiDebugPayloadEvents,
  listAiDebugPayloadEventsByAttempt,
} from "@/lib/ai-debug-payloads";
import type { AiJobAnalysisDraft } from "@/lib/ai-job-analysis/draft";
import type { ApprovedEvaluationPlan } from "@/lib/evaluation-framework/types";
import { evaluationPlanSummary } from "@/lib/evaluation-framework/summary";
import { extractLatestCompanyWorkPackDiagnosticsView } from "@/lib/work-pack-diagnostics";

export const dynamic = "force-dynamic";

export default async function SavedJobAnalysisPage({
  params,
}: {
  params: { id: string };
}) {
  const { companyProfileId } = await requireCompanyUser(
    `/company/job-analysis/${params.id}`
  );
  const analysis = await getJobAnalysisById(params.id, { companyProfileId });

  if (!analysis) {
    return (
      <CompanyShell
        breadcrumbs={[
          { label: "Pano", href: "/company" },
          { label: "İlan Analizleri", href: "/company/job-analyses" },
          { label: "Analiz bulunamadı" },
        ]}
      >
        <Card className="mx-auto max-w-2xl border-border/70">
          <CardHeader>
            <CardTitle>Analiz bulunamadı</CardTitle>
            <CardDescription>
              Bu id ile kayıtlı bir ilan analizi bulunamadı.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/company/job-analyses"
              className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
            >
              Analizler listesine dön
            </Link>
          </CardContent>
        </Card>
      </CompanyShell>
    );
  }

  const scenarioSuggestions = await listScenarioSuggestions(analysis.id);
  const readyScenarioPackage = await getReadyScenarioPackage(analysis.id);
  const generationUsage = await getScenarioGenerationUsage(analysis.id);
  const generationJob = await getScenarioGenerationJobStatus({
    jobAnalysisId: analysis.id,
    companyProfileId,
  });
  const showDebugPanel = isAiPayloadDebugEnabled();
  const persistedWorkPackEvents = await listAiDebugPayloadEvents({
    jobAnalysisId: analysis.id,
    scenarioSuggestionId: readyScenarioPackage?.sourceScenarioSuggestionId,
    scenarioPackageId: readyScenarioPackage?.id,
    limit: 100,
  });
  const authoritativeWorkPackAttemptId =
    findLatestWorkPackAttemptId(persistedWorkPackEvents);
  const authoritativeWorkPackEvents = authoritativeWorkPackAttemptId
    ? await listAiDebugPayloadEventsByAttempt({
        workPackAttemptId: authoritativeWorkPackAttemptId,
        limit: 100,
      })
    : [];
  const initialDegradedWorkPack = readyScenarioPackage
    ? null
    : extractLatestCompanyWorkPackDiagnosticsView(
        authoritativeWorkPackEvents
      );
  const aiDebugEvents = showDebugPanel ? persistedWorkPackEvents : [];
  const packageSnapshotEvent =
    showDebugPanel && readyScenarioPackage
      ? buildScenarioPackageDebugSnapshotEvent({
          jobAnalysisId: analysis.id,
          scenarioSuggestionId: readyScenarioPackage.sourceScenarioSuggestionId,
          scenarioPackageId: readyScenarioPackage.id,
          candidatePreview: readyScenarioPackage.candidatePreviewJson,
          scenarioDataPack: readyScenarioPackage.scenarioDataPack,
          scenarioDataPackEvaluation:
            readyScenarioPackage.scenarioDataPackGenerationMetadata,
          source: readyScenarioPackage.scenarioDataPackSource,
        })
      : null;
  const inspectorEvents = packageSnapshotEvent
    ? [...aiDebugEvents, packageSnapshotEvent]
    : aiDebugEvents;

  return (
    <CompanyShell
      breadcrumbs={[
        { label: "Pano", href: "/company" },
        { label: "İlan Analizleri", href: "/company/job-analyses" },
        { label: analysis.jobTitle },
      ]}
    >
      <PageHeader
        eyebrow={
          <Badge variant="outline" shape="pill" className="gap-1.5">
            <FileSearch className="h-3.5 w-3.5" />
            Kayıtlı ilan analizi
          </Badge>
        }
        title={analysis.jobTitle}
        description={`${analysis.companyName} için kaydedilmiş ${analysis.roleFamily} / ${analysis.seniority} ilan analizi.`}
        actions={
          <Link href="/company/job-analysis">
            <Button variant="outline" size="sm">
              Yeni analiz oluştur
            </Button>
          </Link>
        }
      />

      <AiJobAnalysisDebugCard draft={analysis.aiJobAnalysisDraft} />
      <ApprovedEvaluationPlanCard plan={analysis.approvedEvaluationPlan} />

      <ScenarioSuggestionsSection
        jobAnalysisId={analysis.id}
        jobAnalysisSummary={{
          companyName: analysis.companyName,
          sector: analysis.sector,
          roleFamily: analysis.roleFamily,
          seniority: analysis.seniority,
          jobTitle: analysis.jobTitle,
          createdAt: analysis.createdAt,
        }}
        analysisOutput={analysis.analysisOutput}
        initialSuggestions={scenarioSuggestions}
        initialReadyPackage={readyScenarioPackage}
        initialGenerationUsage={generationUsage}
        initialGenerationJob={generationJob}
        initialDegradedWorkPack={initialDegradedWorkPack}
      />
      {showDebugPanel ? (
        <div className="mt-6">
          <AiPayloadInspector
            events={inspectorEvents}
            refreshHref={`/company/job-analysis/${analysis.id}`}
            downloadId={analysis.id}
          />
        </div>
      ) : null}
    </CompanyShell>
  );
}

function ApprovedEvaluationPlanCard({
  plan,
}: {
  plan?: ApprovedEvaluationPlan;
}) {
  if (!plan) {
    return (
      <Card className="mb-5 border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20">
        <CardHeader>
          <CardTitle className="text-h8">Değerlendirme planı gerekli</CardTitle>
          <CardDescription>
            Senaryo üretimi için önce role-aware değerlendirme planı onaylanmalı.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }
  const summary = evaluationPlanSummary(plan);
  return (
    <Card className="mb-5 border-blue-200 bg-blue-50/40 dark:border-blue-900/50 dark:bg-blue-950/20">
      <CardHeader>
        <CardTitle className="text-h8">Approved Evaluation Plan</CardTitle>
        <CardDescription>
          {plan.catalogVersion} · {summary.intentLabel} · {plan.durationMinutes} dk · {plan.depth}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-3">
        <RoleInfoCard
          label="Yaklaşım"
          value={summary.approachLabel}
          helper={summary.approachDescription}
        />
        <RoleInfoCard
          label="Ölçüm alanları"
          value={summary.measurementAreaLabels.slice(0, 5).join(", ")}
        />
        <RoleInfoCard
          label="Öncelikler"
          value={summary.priorityLabels.slice(0, 5).join(", ")}
        />
      </CardContent>
    </Card>
  );
}

function AiJobAnalysisDebugCard({
  draft,
}: {
  draft?: AiJobAnalysisDraft;
}) {
  if (!draft) return null;
  const focus = [
    ...(draft.role.primaryResponsibilities.value ?? []),
    ...draft.skills.core.map((skill) => skill.label),
  ];
  return (
    <Card className="mb-5 border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20">
      <CardHeader>
        <CardTitle className="text-h8">AI Job Analysis Draft</CardTitle>
        <CardDescription>
          {draft.model} · {draft.schemaVersion} · readiness {draft.readiness}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-3">
        <RoleInfoCard
          label="Önerilen rol"
          value={draft.role.title.value ?? "Eksik"}
          helper={draft.role.specialization.value ?? draft.role.roleFamily.value ?? undefined}
        />
        <RoleInfoCard
          label="Kıdem"
          value={draft.role.seniority.value ?? "Eksik"}
          helper={`Güven ${Math.round(draft.role.seniority.confidence * 100)}%`}
        />
        <RoleInfoCard
          label="Core focus"
          value={draft.skills.core.slice(0, 4).map((skill) => skill.label).join(", ") || "Onay bekliyor"}
          helper={focus.slice(0, 3).join(", ")}
        />
        <RoleInfoCard
          label="Run"
          value={draft.analysisRunId}
          helper={draft.generatedAt}
        />
        <RoleInfoCard
          label="Sorular"
          value={draft.clarificationQuestions.slice(0, 2).map((item) => item.question).join(" · ") || "Yok"}
        />
      </CardContent>
    </Card>
  );
}

function RoleInfoCard({
  label,
  value,
  helper,
}: {
  label: string;
  value: string;
  helper?: string;
}) {
  return (
    <div className="rounded-md border border-emerald-200 bg-card/80 p-3 dark:border-emerald-900/50">
      <div className="text-xs font-semibold text-muted-foreground">{label}</div>
      <div className="mt-1 text-sm font-medium text-foreground">{value}</div>
      {helper ? <div className="mt-1 text-xs text-muted-foreground">{helper}</div> : null}
    </div>
  );
}
