import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminMetricCard } from "@/components/admin/admin-dashboard-widgets";
import { AiPayloadInspector } from "@/components/admin/ai-payload-inspector";
import { AdminJsonViewer } from "@/components/admin/json-viewer";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminJobDetail } from "@/lib/admin/admin-jobs-data";
import { buildCandidateEvidenceDebugSummary } from "@/lib/candidate-evidence-debug-summary";
import {
  buildScenarioPackageDebugSnapshotEvent,
  listAiDebugPayloadEvents,
} from "@/lib/ai-debug-payloads";
import { formatAdminDate, parseJsonSafe } from "@/lib/admin/admin-utils";
import { buildEvaluationApproachSnapshot } from "@/lib/evaluation-approach-material-contract";
import { parseApprovedEvaluationPlan } from "@/lib/evaluation-framework/schema";

export const dynamic = "force-dynamic";

export default async function AdminJobDetailPage({ params }: { params: { id: string } }) {
  await requireAdmin(`/admin/jobs/${params.id}`);
  const detail = await getAdminJobDetail(params.id);
  if (!detail) notFound();
  const { job, applications, presentation } = detail;
  const pack = job.scenarioPackage;
  const approvedPlan = parseApprovedEvaluationPlan(
    parseJsonSafe(job.approvedEvaluationPlanJson)
  );
  const approvedEvaluationApproach = buildEvaluationApproachSnapshot(
    approvedPlan?.approachId
  );
  const scenarioDataPack = parseJsonSafe(pack?.scenarioDataPackJson);
  const packageEvaluation = parseJsonSafe(
    pack?.scenarioDataPackEvaluationJson
  ) as {
    generationMetadata?: {
      evaluationApproachId?: string | null;
      evaluationApproachLabel?: string | null;
      evaluationTaskClass?: string | null;
      materialContractVersion?: string | null;
      requiredMaterialTypes?: string[];
      materialContractSatisfied?: boolean;
      sourceCodeRequiredByContract?: boolean;
      requiredQuestionReferenceRequiredByContract?: boolean;
      generatedSourceCodeArtifactCount?: number;
      generatedRequiredQuestionReferenceCount?: number;
      sourceCodeArtifactCount?: number;
      requiredQuestionReferenceCount?: number;
      repairApplied?: boolean;
    };
  } | null;
  const materialDebug = packageEvaluation?.generationMetadata;
  const generatedSourceCodeArtifactCount =
    materialDebug?.generatedSourceCodeArtifactCount ??
    materialDebug?.sourceCodeArtifactCount;
  const generatedRequiredQuestionReferenceCount =
    materialDebug?.generatedRequiredQuestionReferenceCount ??
    materialDebug?.requiredQuestionReferenceCount;
  const usesLegacyGeneratedCountLabels =
    materialDebug?.generatedSourceCodeArtifactCount === undefined &&
    materialDebug?.generatedRequiredQuestionReferenceCount === undefined &&
    (materialDebug?.sourceCodeArtifactCount !== undefined ||
      materialDebug?.requiredQuestionReferenceCount !== undefined);
  const candidateEvidenceDebug = pack
    ? buildCandidateEvidenceDebugSummary({
        candidatePackage: scenarioDataPack,
        scenarioDataPackEvaluation: packageEvaluation,
      })
    : null;
  const evaluationApproach =
    buildEvaluationApproachSnapshot(materialDebug?.evaluationApproachId) ??
    approvedEvaluationApproach;
  const aiDebugEvents = await listAiDebugPayloadEvents({
    jobAnalysisId: job.id,
    scenarioSuggestionId: pack?.sourceScenarioSuggestionId,
    scenarioPackageId: pack?.id,
    limit: 100,
  });
  const packageSnapshotEvent = pack
    ? buildScenarioPackageDebugSnapshotEvent({
        jobAnalysisId: job.id,
        scenarioSuggestionId: pack.sourceScenarioSuggestionId,
        scenarioPackageId: pack.id,
        candidatePreview: parseJsonSafe(pack.candidatePreviewJson),
        scenarioDataPack,
        scenarioDataPackEvaluation: packageEvaluation,
        source: pack.scenarioDataPackSource,
        model: job.aiScenarioLastModel,
      })
    : null;
  const inspectorEvents = packageSnapshotEvent
    ? [...aiDebugEvents, packageSnapshotEvent]
    : aiDebugEvents;
  const inspectorParams = new URLSearchParams({ jobAnalysisId: job.id });
  if (pack?.sourceScenarioSuggestionId) {
    inspectorParams.set("scenarioSuggestionId", pack.sourceScenarioSuggestionId);
  }
  if (pack?.id) {
    inspectorParams.set("scenarioPackageId", pack.id);
  }
  return (
    <AdminShell breadcrumbs={[{ label: "İlanlar", href: "/admin/jobs" }, { label: job.jobTitle }]}>
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{job.jobTitle}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {job.companyProfile.companyName} · {job.roleFamily} · {job.seniority}
          </p>
        </div>
        <Badge variant="outline">{job.publicationStatus}</Badge>
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AdminMetricCard label="Başvuru" value={applications.length} />
        <AdminMetricCard label="Senaryo paketi" value={pack?.status ?? "Yok"} />
        <AdminMetricCard label="Work Pack source" value={pack?.scenarioDataPackSource ?? "unknown"} />
        <AdminMetricCard label="Yayın tarihi" value={formatAdminDate(job.publishedAt)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Özet</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <div>Sektör: {presentation.postingContext.sector ?? "—"}</div>
              <div>
                Sektör kaynağı:{" "}
                {presentation.postingContext.sectorSelection?.source ?? "—"}
              </div>
              <div>English mode: {job.englishAssessmentMode}</div>
              <div>
                Değerlendirme yaklaşımı: {evaluationApproach?.label ?? "—"}
                {evaluationApproach?.id ? ` (${evaluationApproach.id})` : ""}
              </div>
              <div>Senaryo türü: {pack?.scenarioType ?? "—"}</div>
              <div>
                Material contract: {materialDebug?.materialContractVersion ?? "—"}
              </div>
              <div>
                Task class: {materialDebug?.evaluationTaskClass ?? evaluationApproach?.taskClass ?? "—"}
              </div>
              <div>
                Required materials: {materialDebug?.requiredMaterialTypes?.join(", ") || "—"}
              </div>
              <div>
                Contract status:{" "}
                {materialDebug?.materialContractSatisfied === undefined
                  ? "—"
                  : materialDebug.materialContractSatisfied
                    ? "satisfied"
                    : "failed"}
              </div>
              <div>
                Contract requires code / required-question reference:{" "}
                {materialDebug?.sourceCodeRequiredByContract === undefined
                  ? "—"
                  : materialDebug.sourceCodeRequiredByContract
                    ? "yes"
                    : "no"}
                {" / "}
                {materialDebug?.requiredQuestionReferenceRequiredByContract === undefined
                  ? "—"
                  : materialDebug.requiredQuestionReferenceRequiredByContract
                    ? "yes"
                    : "no"}
              </div>
              <div>
                Generated code artifacts / required-question references:{" "}
                {generatedSourceCodeArtifactCount ?? "—"}
                {" / "}
                {generatedRequiredQuestionReferenceCount ?? "—"}
                {usesLegacyGeneratedCountLabels ? " (legacy metadata labels)" : ""}
              </div>
              <div>
                Material repair: {materialDebug?.repairApplied === undefined
                  ? "—"
                  : materialDebug.repairApplied
                    ? "applied"
                    : "not needed"}
              </div>
              {candidateEvidenceDebug ? (
                <>
                  <div>
                    Evidence budget: {candidateEvidenceDebug.evidenceBudgetProfile ?? "legacy"}
                    {candidateEvidenceDebug.maximumCandidateArtifactCount === undefined
                      ? ""
                      : ` (max ${candidateEvidenceDebug.maximumCandidateArtifactCount})`}
                  </div>
                  <div>
                    Evidence hedef / gerçek: {candidateEvidenceDebug.targetCoreArtifactCount ?? "—"}
                    {" / "}
                    {candidateEvidenceDebug.actualCandidateArtifactCount}
                  </div>
                  <div>
                    Core / supporting: {candidateEvidenceDebug.actualCoreArtifactCount}
                    {" / "}
                    {candidateEvidenceDebug.actualSupportingArtifactCount}
                  </div>
                  <div>
                    Required modalities: {candidateEvidenceDebug.requiredEvidenceModalities.join(", ") || "—"}
                  </div>
                  <div>
                    Simplification repair: {candidateEvidenceDebug.simplificationRepairApplied === undefined
                      ? "—"
                      : candidateEvidenceDebug.simplificationRepairApplied
                        ? "applied"
                        : "not needed"}
                  </div>
                  <div>
                    Redundancy issues: {candidateEvidenceDebug.redundancyIssueCount ?? "—"}
                  </div>
                  <div>
                    Evidence validation: {candidateEvidenceDebug.productionValidationPassed === undefined
                      ? "—"
                      : candidateEvidenceDebug.productionValidationPassed
                        ? "passed"
                        : "failed"}
                  </div>
                  {candidateEvidenceDebug.legacyEvidenceBudgetMode ? (
                    <div>
                      Legacy evidence mode: true · actual {candidateEvidenceDebug.actualCandidateArtifactCount}
                      {candidateEvidenceDebug.recommendedBudgetMax === undefined
                        ? ""
                        : ` · recommended max ${candidateEvidenceDebug.recommendedBudgetMax}`}
                    </div>
                  ) : null}
                </>
              ) : null}
              <div>AI scenario status: {job.aiScenarioLastStatus ?? "—"}</div>
              <div>AI model: {job.aiScenarioLastModel ?? "—"}</div>
              <div>Oluşturma: {formatAdminDate(job.createdAt)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Başvurular</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {applications.length === 0 ? (
                <p className="text-sm text-muted-foreground">Henüz başvuru yok.</p>
              ) : (
                applications.slice(0, 12).map((application) => (
                  <Link
                    key={application.id}
                    href={`/admin/evaluations/${application.id}`}
                    className="block rounded-md border border-border p-3 text-sm hover:bg-muted/40"
                  >
                    <div className="font-medium">{application.fullName}</div>
                    <div className="text-xs text-muted-foreground">
                      {application.status} · {formatAdminDate(application.appliedAt)}
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          <AiPayloadInspector
            events={inspectorEvents}
            refreshHref={`/admin/jobs/${job.id}`}
            fetchUrl={`/api/admin/ai-debug-events?${inspectorParams.toString()}`}
            downloadId={job.id}
          />
          <AdminJsonViewer title="ApprovedJobAnalysis / JobAnalysis raw JSON" fileName={`job-analysis-${job.id}.json`} value={JSON.parse(JSON.stringify(job))} />
          <AdminJsonViewer title="ApprovedEvaluationPlan snapshot" fileName={`evaluation-plan-${job.id}.json`} value={parseJsonSafe(job.approvedEvaluationPlanJson)} />
          <AdminJsonViewer title="Scenario Work Pack public snapshot" fileName={`scenario-work-pack-${pack?.id ?? job.id}.json`} value={scenarioDataPack} />
          <AdminJsonViewer title="Hidden evaluator / debug JSON" fileName={`hidden-evaluator-${pack?.id ?? job.id}.json`} value={parseJsonSafe(pack?.scenarioDataPackEvaluationJson)} />
          <AdminJsonViewer title="Published candidate preview JSON" fileName={`candidate-preview-${pack?.id ?? job.id}.json`} value={parseJsonSafe(pack?.candidatePreviewJson)} />
        </div>
      </div>
    </AdminShell>
  );
}
