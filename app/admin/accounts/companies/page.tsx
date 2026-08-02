import Link from "next/link";
import { Building2, Search } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminPagination } from "@/components/admin/pagination";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { requireAdmin } from "@/lib/auth/guards";
import { getCompanyAccountsPage } from "@/lib/admin/admin-accounts-data";
import { formatAdminDate, type AdminSearchParams } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminCompaniesPage({
  searchParams,
}: {
  searchParams?: AdminSearchParams;
}) {
  await requireAdmin("/admin/accounts/companies");
  const page = await getCompanyAccountsPage(searchParams);
  return (
    <AdminShell breadcrumbs={[{ label: "Hesaplar" }, { label: "Firmalar" }]}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Firma hesapları</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Firma sahipleri, ilan sayıları, yayın durumu ve başvuru sayıları.
          Liste her istekte DB’den güncel okunur.
        </p>
      </div>
      <CompanyFilters page={page} />
      <Card>
        <CardContent className="p-0">
          {page.rows.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Firma bulunamadı"
              description="Filtreleri temizleyin veya yeni firma kayıtlarını bekleyin."
              className="border-0 bg-transparent"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-b3">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Firma</th>
                    <th className="px-4 py-3 font-medium">Hesap sahibi</th>
                    <th className="px-4 py-3 font-medium">Sektör</th>
                    <th className="px-4 py-3 font-medium">İlan</th>
                    <th className="px-4 py-3 font-medium">Başvuru</th>
                    <th className="px-4 py-3 font-medium">Son ilan</th>
                    <th className="px-4 py-3 font-medium">Kayıt</th>
                    <th className="px-4 py-3 font-medium">Durum</th>
                    <th className="px-4 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {page.rows.map((company) => (
                    <tr key={company.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <div className="min-w-[220px]">
                          <div className="font-medium">{company.companyName}</div>
                          <div className="text-xs text-muted-foreground">
                            {company.website ?? "Website yok"} · {company.phone ?? "Telefon yok"}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="min-w-[220px]">
                          <div>{company.ownerName}</div>
                          <div className="text-xs text-muted-foreground">{company.ownerEmail}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{company.sector}</td>
                      <td className="px-4 py-3">
                        {company.jobCount} · {company.publishedJobCount} yayında
                      </td>
                      <td className="px-4 py-3">{company.applicationCount}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatAdminDate(company.lastJobAt)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatAdminDate(company.createdAt)}</td>
                      <td className="px-4 py-3"><Badge variant="success">{company.status}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        <Link className="font-medium text-accent hover:underline" href={`/admin/accounts/companies/${company.id}`}>
                          Detay
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <AdminPagination
            page={page.page}
            pageCount={page.pageCount}
            basePath="/admin/accounts/companies"
            searchParams={searchParams}
          />
        </CardContent>
      </Card>
    </AdminShell>
  );
}

function CompanyFilters({ page }: { page: Awaited<ReturnType<typeof getCompanyAccountsPage>> }) {
  return (
    <form className="mb-4 grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-[1fr_220px_160px_auto]">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input name="q" defaultValue={page.filters.q} placeholder="Firma, email veya sektör ara" className="pl-8" />
      </div>
      <Select name="sector" defaultValue={page.filters.sector}>
        <option value="">Tüm sektörler</option>
        {page.filters.sectors.map((sector) => (
          <option key={sector} value={sector}>{sector}</option>
        ))}
      </Select>
      <Input name="minJobs" type="number" min="0" defaultValue={page.filters.minJobs || ""} placeholder="Min ilan" />
      <button className="rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
        Filtrele
      </button>
    </form>
  );
}
