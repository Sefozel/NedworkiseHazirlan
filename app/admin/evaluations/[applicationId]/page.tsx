import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminMetricCard } from "@/components/admin/admin-dashboard-widgets";
import { AdminJsonViewer } from "@/components/admin/json-viewer";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminEvaluationDetail } from "@/lib/admin/admin-evaluations-data";
import { formatAdminDate, parseJsonSafe } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminEvaluationDetailPage({
  params,
}: {
  params: { applicationId: string };
}) {
  await requireAdmin(`/admin/evaluations/${params.applicationId}`);
  const detail = await getAdminEvaluationDetail(params.applicationId);
  if (!detail) notFound();
  const { application, job, scenarioPackage } = detail;
  return (
    <AdminShell
      breadcrumbs={[
        { label: "Değerlendirmeler", href: "/admin/evaluations" },
        { label: application.fullName },
      ]}
    >
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{application.fullName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {job?.companyProfile.companyName ?? "Firma yok"} · {job?.jobTitle ?? "İlan yok"} · {application.email}
          </p>
        </div>
        <Badge variant={application.evaluation ? "success" : "outline"}>
          {application.evaluation ? "evaluated" : application.status}
        </Badge>
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AdminMetricCard label="Başvuru durumu" value={application.status} />
        <AdminMetricCard label="Skor" value={application.evaluation?.overallFit ?? "—"} />
        <AdminMetricCard label="Segment" value={application.evaluation?.segment ?? "—"} />
        <AdminMetricCard label="Work Pack source" value={scenarioPackage?.scenarioDataPackSource ?? "unknown"} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Özet</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <div>Başlama: {formatAdminDate(application.createdAt)}</div>
              <div>Tamamlanma/güncelleme: {formatAdminDate(application.updatedAt)}</div>
              <div>Scenario: {scenarioPackage?.title ?? "—"}</div>
              <div>Rapor: {application.evaluation ? "Var" : "Yok"}</div>
              <Link className="inline-block pt-2 font-medium text-accent hover:underline" href={`/admin/applications/${application.id}`}>
                Mevcut rapor görünümünü aç
              </Link>
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          <AdminJsonViewer
            title="Candidate Answers"
            fileName={`candidate-answers-${application.id}.json`}
            value={{
              dynamicScenarioAnswers: parseJsonSafe(application.dynamicScenarioAnswersJson),
              dynamicFollowUpAnswers: parseJsonSafe(application.dynamicFollowUpAnswersJson),
              englishQuestionSet: parseJsonSafe(application.englishQuestionSetJson),
              englishAnswers: parseJsonSafe(application.englishAnswersJson),
              legacyFields: {
                scenarioProblemAnalysis: application.scenarioProblemAnalysis,
                scenarioDebuggingApproach: application.scenarioDebuggingApproach,
                scenarioProposedSolution: application.scenarioProposedSolution,
                scenarioCodeSnippet: application.scenarioCodeSnippet,
              },
            }}
          />
          <AdminJsonViewer
            title="Scenario Work Pack JSON · candidate-visible"
            fileName={`scenario-work-pack-${scenarioPackage?.id ?? application.id}.json`}
            value={parseJsonSafe(scenarioPackage?.scenarioDataPackJson)}
          />
          <AdminJsonViewer
            title="Evaluation JSON"
            fileName={`evaluation-${application.id}.json`}
            value={JSON.parse(JSON.stringify(application.evaluation ?? null))}
          />
          <AdminJsonViewer
            title="Hidden Evaluator / Debug JSON · admin only"
            fileName={`hidden-evaluator-${scenarioPackage?.id ?? application.id}.json`}
            value={{
              scenarioDataPackEvaluation: parseJsonSafe(scenarioPackage?.scenarioDataPackEvaluationJson),
              rubricDebug: parseJsonSafe(application.evaluation?.rubricDebugJson),
              englishEvaluation: parseJsonSafe(application.evaluation?.englishEvaluationJson),
              generationMetadata: parseJsonSafe(scenarioPackage?.scenarioDataPackEvaluationJson),
            }}
          />
          <AdminJsonViewer
            title="Raw DB JSON"
            fileName={`application-raw-${application.id}.json`}
            value={JSON.parse(JSON.stringify({ application, job, scenarioPackage }))}
          />
        </div>
      </div>
    </AdminShell>
  );
}
