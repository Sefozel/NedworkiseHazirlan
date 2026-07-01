import { RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  AdminBarChart,
  AdminDistributionList,
  AdminMetricCard,
} from "@/components/admin/admin-dashboard-widgets";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminDashboardStats } from "@/lib/admin/admin-dashboard-data";
import { formatAdminDate } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireAdmin("/admin");
  const stats = await getAdminDashboardStats();

  return (
    <AdminShell breadcrumbs={[{ label: "Dashboard" }]}>
      <div className="mb-6 flex flex-col items-start justify-between gap-3 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Operasyon dashboard’u
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Firma, aday, ilan, başvuru ve AI work pack durumlarını gerçek DB
            kayıtlarından okuyan admin-only görünüm.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">Son güncelleme: {formatAdminDate(stats.generatedAt)}</Badge>
          <a
            href="/admin"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-input bg-card px-3 text-sm font-medium shadow-sm hover:bg-muted"
          >
            <RefreshCw className="h-4 w-4" />
            Yenile
          </a>
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        <AdminMetricCard label="Toplam firma" value={stats.cards.totalCompanies} href="/admin/accounts/companies" />
        <AdminMetricCard label="Toplam aday" value={stats.cards.totalCandidates} href="/admin/accounts/candidates" />
        <AdminMetricCard label="Toplam ilan" value={stats.cards.totalJobs} href="/admin/jobs" />
        <AdminMetricCard label="Yayındaki ilan" value={stats.cards.publishedJobs} href="/admin/jobs?status=PUBLISHED" />
        <AdminMetricCard label="Taslak ilan" value={stats.cards.draftJobs} />
        <AdminMetricCard label="Toplam başvuru" value={stats.cards.totalApplications} href="/admin/evaluations" />
        <AdminMetricCard label="Tamamlanan başvuru" value={stats.cards.completedApplications} />
        <AdminMetricCard label="7 gün yeni firma" value={stats.cards.newCompanies7d} />
        <AdminMetricCard label="7 gün yeni aday" value={stats.cards.newCandidates7d} />
        <AdminMetricCard label="7 gün yeni başvuru" value={stats.cards.newApplications7d} />
        <AdminMetricCard label="AI work pack" value={stats.cards.aiGeneratedWorkPacks} href="/admin/ai/operations" />
        <AdminMetricCard label="Fallback work pack" value={stats.cards.deterministicFallbackWorkPacks} href="/admin/ai/operations" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminDistributionList title="İlanların sektör dağılımı" items={stats.charts.sectorDistribution} />
        <AdminBarChart title="Firma başına ilan sayısı · Top 10" items={stats.charts.jobsByCompany} />
        <AdminDistributionList title="Aday seviye dağılımı" items={stats.charts.seniorityDistribution} />
        <AdminBarChart title="Aday şehir dağılımı" items={stats.charts.cityDistribution} />
        <AdminDistributionList title="İlan durum dağılımı" items={stats.charts.jobStatusDistribution} />
        <AdminDistributionList title="AI Work Pack source dağılımı" items={stats.charts.workPackSourceDistribution} />
        <AdminDistributionList title="Başvuru durum dağılımı" items={stats.charts.applicationStatusDistribution} />
      </div>
    </AdminShell>
  );
}
