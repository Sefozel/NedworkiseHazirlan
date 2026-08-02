import Link from "next/link";
import { FileJson, Search } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminPagination } from "@/components/admin/pagination";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminEvaluationsPage } from "@/lib/admin/admin-evaluations-data";
import { formatAdminDate, type AdminSearchParams } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminEvaluationsPage({ searchParams }: { searchParams?: AdminSearchParams }) {
  await requireAdmin("/admin/evaluations");
  const page = await getAdminEvaluationsPage(searchParams);
  return (
    <AdminShell breadcrumbs={[{ label: "Başvurular / Değerlendirmeler" }]}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Değerlendirme JSON merkezi</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Candidate answers, Scenario Work Pack, Evaluation JSON ve hidden evaluator snapshot’ları için admin-only giriş noktası.
        </p>
      </div>
      <form className="mb-4 grid gap-3 rounded-lg border border-border bg-card p-4 lg:grid-cols-[1fr_200px_200px_180px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input name="q" defaultValue={page.filters.q} placeholder="Aday, email veya cevap içinde ara" className="pl-8" />
        </div>
        <Select name="company" defaultValue={page.filters.companyProfileId}>
          <option value="">Tüm firmalar</option>
          {page.filters.companies.map((company) => <option key={company.id} value={company.id}>{company.companyName}</option>)}
        </Select>
        <Select name="status" defaultValue={page.filters.status}>
          <option value="">Tüm durumlar</option>
          {["submitted", "evaluated", "started", "in_progress"].map((status) => <option key={status} value={status}>{status}</option>)}
        </Select>
        <Select name="workPackSource" defaultValue={page.filters.workPackSource}>
          <option value="">Tüm source</option>
          <option value="AI_GENERATED">AI_GENERATED</option>
          <option value="DETERMINISTIC_FALLBACK">DETERMINISTIC_FALLBACK</option>
          <option value="unknown">unknown</option>
        </Select>
        <button className="rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
          Filtrele
        </button>
      </form>
      <Card>
        <CardContent className="p-0">
          {page.rows.length === 0 ? (
            <EmptyState
              icon={FileJson}
              title="Başvuru bulunamadı"
              description="Yeni başvuru veya evaluation oluştuğunda burada görünür."
              className="border-0 bg-transparent"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-b3">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Aday</th>
                    <th className="px-4 py-3">Firma / ilan</th>
                    <th className="px-4 py-3">Scenario</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Work Pack</th>
                    <th className="px-4 py-3">Tarih</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {page.rows.map((row) => (
                    <tr key={row.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <div className="min-w-[220px]">
                          <div className="font-medium">{row.candidateName}</div>
                          <div className="text-xs text-muted-foreground">{row.candidateEmail}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="min-w-[240px]">
                          <div>{row.companyName}</div>
                          <div className="text-xs text-muted-foreground">{row.jobTitle}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{row.scenarioTitle}</td>
                      <td className="px-4 py-3"><Badge variant="outline">{row.status}</Badge></td>
                      <td className="px-4 py-3">{row.score ?? "—"} {row.segment ? `· ${row.segment}` : ""}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.workPackSource}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatAdminDate(row.appliedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link className="font-medium text-accent hover:underline" href={`/admin/evaluations/${row.id}`}>
                          JSON aç
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <AdminPagination page={page.page} pageCount={page.pageCount} basePath="/admin/evaluations" searchParams={searchParams} />
        </CardContent>
      </Card>
    </AdminShell>
  );
}
