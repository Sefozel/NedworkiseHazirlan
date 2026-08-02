import Link from "next/link";
import { Briefcase, Search } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminPagination } from "@/components/admin/pagination";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminJobsPage } from "@/lib/admin/admin-jobs-data";
import { formatAdminDate, type AdminSearchParams } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminJobsPage({ searchParams }: { searchParams?: AdminSearchParams }) {
  await requireAdmin("/admin/jobs");
  const page = await getAdminJobsPage(searchParams);
  return (
    <AdminShell breadcrumbs={[{ label: "İlanlar" }]}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">İlanlar</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          ApprovedJobAnalysis, publication status, ScenarioPackage ve work pack source görünümü.
        </p>
      </div>
      <form className="mb-4 grid gap-3 rounded-lg border border-border bg-card p-4 lg:grid-cols-[1fr_180px_180px_180px_180px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input name="q" defaultValue={page.filters.q} placeholder="İlan, firma, rol ara" className="pl-8" />
        </div>
        <Select name="company" defaultValue={page.filters.companyProfileId}>
          <option value="">Tüm firmalar</option>
          {page.filters.companies.map((company) => <option key={company.id} value={company.id}>{company.companyName}</option>)}
        </Select>
        <Select name="sector" defaultValue={page.filters.sector}>
          <option value="">Tüm sektörler</option>
          {page.filters.sectors.map((sector) => <option key={sector} value={sector}>{sector}</option>)}
        </Select>
        <Select name="roleFamily" defaultValue={page.filters.roleFamily}>
          <option value="">Tüm roller</option>
          {page.filters.roleFamilies.map((role) => <option key={role} value={role}>{role}</option>)}
        </Select>
        <Select name="status" defaultValue={page.filters.status}>
          <option value="">Tüm durumlar</option>
          {["DRAFT", "READY_TO_PUBLISH", "PUBLISHED", "PAUSED", "ARCHIVED"].map((status) => <option key={status} value={status}>{status}</option>)}
        </Select>
        <button className="rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
          Filtrele
        </button>
      </form>
      <Card>
        <CardContent className="p-0">
          {page.rows.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="İlan bulunamadı"
              description="Filtreleri temizleyin veya yeni ilan kayıtlarını bekleyin."
              className="border-0 bg-transparent"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-b3">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">İlan</th>
                    <th className="px-4 py-3">Firma</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="px-4 py-3">Lokasyon / model</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Başvuru</th>
                    <th className="px-4 py-3">Work Pack</th>
                    <th className="px-4 py-3">Oluşturma</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {page.rows.map((job) => (
                    <tr key={job.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <div className="min-w-[240px]">
                          <div className="font-medium">{job.jobTitle}</div>
                          <div className="text-xs text-muted-foreground">{job.sector}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{job.companyName}</td>
                      <td className="px-4 py-3">{job.roleFamily} · {job.seniority}</td>
                      <td className="px-4 py-3 text-muted-foreground">{job.location} · {job.workModel}</td>
                      <td className="px-4 py-3"><Badge variant="outline">{job.status}</Badge></td>
                      <td className="px-4 py-3">{job.applicationCount}</td>
                      <td className="px-4 py-3">
                        <div className="min-w-[180px] text-xs text-muted-foreground">
                          {job.scenarioPackageStatus} · {job.workPackSource}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatAdminDate(job.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link className="font-medium text-accent hover:underline" href={`/admin/jobs/${job.id}`}>
                          Detay
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <AdminPagination page={page.page} pageCount={page.pageCount} basePath="/admin/jobs" searchParams={searchParams} />
        </CardContent>
      </Card>
    </AdminShell>
  );
}
