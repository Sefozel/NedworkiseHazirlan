import { Activity } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  AdminBarChart,
  AdminDistributionList,
  AdminMetricCard,
} from "@/components/admin/admin-dashboard-widgets";
import { AdminJsonViewer } from "@/components/admin/json-viewer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminAiOperationsStats } from "@/lib/admin/admin-ai-data";
import { formatAdminDate } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminAiOperationsPage() {
  await requireAdmin("/admin/ai/operations");
  const stats = await getAdminAiOperationsStats();
  return (
    <AdminShell breadcrumbs={[{ label: "AI Yönetimi" }, { label: "Operasyonlar" }]}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">AI operasyonları</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          OpenAI cache, model dağılımı, work pack source, fallback ve validation hata özeti. Candidate/company tarafına sızmaz.
        </p>
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AdminMetricCard label="Cache entry" value={stats.cacheSummary.totalEntries} />
        <AdminMetricCard label="Cache hit" value={stats.cacheSummary.totalHits} />
        <AdminMetricCard label="Son güncelleme" value={formatAdminDate(stats.generatedAt)} />
        <AdminMetricCard label="Son hata" value={stats.lastErrors.length} />
      </div>
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <AdminDistributionList title="Cache scope dağılımı" items={stats.cacheSummary.scopes} />
        <AdminBarChart title="Model dağılımı" items={stats.cacheSummary.models} />
        <AdminDistributionList title="Scenario Work Pack source" items={stats.workPackSources} />
        <AdminDistributionList title="Repair count dağılımı" items={stats.repairCounts} />
        <AdminBarChart title="Fallback reason" items={stats.fallbackReasons} />
        <AdminBarChart title="Validation error summary" items={stats.validationErrors} />
      </div>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-muted-foreground" />
            Son AI hataları
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-b3">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Hata</th>
                  <th className="px-4 py-3">Tarih</th>
                </tr>
              </thead>
              <tbody>
                {stats.lastErrors.length === 0 ? (
                  <tr><td className="px-4 py-6 text-muted-foreground" colSpan={4}>Son hata yok.</td></tr>
                ) : (
                  stats.lastErrors.map((error) => (
                    <tr key={error.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-3">{error.status}</td>
                      <td className="px-4 py-3">{error.model}</td>
                      <td className="px-4 py-3 text-muted-foreground">{error.errorMessage}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatAdminDate(error.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      <AdminJsonViewer
        title="AI operations raw summary"
        fileName="ai-operations-summary.json"
        value={stats}
      />
    </AdminShell>
  );
}
