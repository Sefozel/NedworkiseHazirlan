import Link from "next/link";
import { Search, Users } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminPagination } from "@/components/admin/pagination";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { requireAdmin } from "@/lib/auth/guards";
import { getCandidateAccountsPage } from "@/lib/admin/admin-accounts-data";
import { formatAdminDate, type AdminSearchParams } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminCandidatesPage({
  searchParams,
}: {
  searchParams?: AdminSearchParams;
}) {
  await requireAdmin("/admin/accounts/candidates");
  const page = await getCandidateAccountsPage(searchParams);
  return (
    <AdminShell breadcrumbs={[{ label: "Hesaplar" }, { label: "Adaylar" }]}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Aday hesapları</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Aday profilleri, iletişim bilgileri, başvuru sayıları ve son aktivite.
        </p>
      </div>
      <form className="mb-4 grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-[1fr_200px_180px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input name="q" defaultValue={page.filters.q} placeholder="Aday adı, email veya telefon ara" className="pl-8" />
        </div>
        <Select name="city" defaultValue={page.filters.city}>
          <option value="">Tüm şehirler</option>
          {page.filters.cities.map((city) => <option key={city} value={city}>{city}</option>)}
        </Select>
        <Select name="seniority" defaultValue={page.filters.seniority}>
          <option value="">Tüm seviyeler</option>
          {["Junior", "Junior+", "Mid", "Senior", "Lead", "Bilinmiyor"].map((level) => <option key={level} value={level}>{level}</option>)}
        </Select>
        <button className="rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
          Filtrele
        </button>
      </form>
      <Card>
        <CardContent className="p-0">
          {page.rows.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Aday bulunamadı"
              description="Filtreleri temizleyin veya yeni aday kayıtlarını bekleyin."
              className="border-0 bg-transparent"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-b3">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Aday</th>
                    <th className="px-4 py-3">Lokasyon</th>
                    <th className="px-4 py-3">Seviye</th>
                    <th className="px-4 py-3">Başvuru</th>
                    <th className="px-4 py-3">Son başvuru</th>
                    <th className="px-4 py-3">Kayıt</th>
                    <th className="px-4 py-3">Durum</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {page.rows.map((candidate) => (
                    <tr key={candidate.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <div className="min-w-[220px]">
                          <div className="font-medium">{candidate.name}</div>
                          <div className="text-xs text-muted-foreground">{candidate.email}</div>
                          <div className="text-xs text-muted-foreground">{candidate.phone ?? "Telefon yok"}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{candidate.location ?? "Şehir verisi yok"}</td>
                      <td className="px-4 py-3">{candidate.seniority}</td>
                      <td className="px-4 py-3">{candidate.applicationCount} · {candidate.completedApplicationCount} tamamlandı</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatAdminDate(candidate.lastApplicationAt)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatAdminDate(candidate.createdAt)}</td>
                      <td className="px-4 py-3"><Badge variant="success">{candidate.status}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        <Link className="font-medium text-accent hover:underline" href={`/admin/accounts/candidates/${candidate.id}`}>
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
            basePath="/admin/accounts/candidates"
            searchParams={searchParams}
          />
        </CardContent>
      </Card>
    </AdminShell>
  );
}
