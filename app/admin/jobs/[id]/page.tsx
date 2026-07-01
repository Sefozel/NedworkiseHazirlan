import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminMetricCard } from "@/components/admin/admin-dashboard-widgets";
import { AdminJsonViewer } from "@/components/admin/json-viewer";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminJobDetail } from "@/lib/admin/admin-jobs-data";
import { formatAdminDate, parseJsonSafe } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminJobDetailPage({ params }: { params: { id: string } }) {
  await requireAdmin(`/admin/jobs/${params.id}`);
  const detail = await getAdminJobDetail(params.id);
  if (!detail) notFound();
  const { job, applications } = detail;
  const pack = job.scenarioPackage;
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
              <div>Sektör: {job.companyProfile.sector}</div>
              <div>English mode: {job.englishAssessmentMode}</div>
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
          <AdminJsonViewer title="ApprovedJobAnalysis / JobAnalysis raw JSON" fileName={`job-analysis-${job.id}.json`} value={JSON.parse(JSON.stringify(job))} />
          <AdminJsonViewer title="ApprovedEvaluationPlan snapshot" fileName={`evaluation-plan-${job.id}.json`} value={parseJsonSafe(job.approvedEvaluationPlanJson)} />
          <AdminJsonViewer title="Scenario Work Pack public snapshot" fileName={`scenario-work-pack-${pack?.id ?? job.id}.json`} value={parseJsonSafe(pack?.scenarioDataPackJson)} />
          <AdminJsonViewer title="Hidden evaluator / debug JSON" fileName={`hidden-evaluator-${pack?.id ?? job.id}.json`} value={parseJsonSafe(pack?.scenarioDataPackEvaluationJson)} />
          <AdminJsonViewer title="Published candidate preview JSON" fileName={`candidate-preview-${pack?.id ?? job.id}.json`} value={parseJsonSafe(pack?.candidatePreviewJson)} />
        </div>
      </div>
    </AdminShell>
  );
}
