import Link from "next/link";
import { Layers3 } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminSectorInsights } from "@/lib/admin/sector-insights";
import { formatAdminDate } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminSectorInsightsPage() {
  await requireAdmin("/admin/sector-insights");
  const insights = await getAdminSectorInsights();

  return (
    <AdminShell breadcrumbs={[{ label: "Sektör Girdileri" }]}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Sektör Girdileri</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Katalog dışı ilan sektörlerinin kullanım dağılımı. Bu görünüm salt
          okunurdur ve girdileri global kataloğa eklemez.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          {insights.length === 0 ? (
            <EmptyState
              icon={Layers3}
              title="Katalog dışı sektör girdisi yok"
              description="Custom, katalog dışı profil veya legacy sektör kullanımları burada görünecek."
              className="border-0 bg-transparent"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-b3">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Normalize sektör</th>
                    <th className="px-4 py-3">Ham yazımlar</th>
                    <th className="px-4 py-3">İlan / firma</th>
                    <th className="px-4 py-3">Kaynak</th>
                    <th className="px-4 py-3">İlk / son kullanım</th>
                    <th className="px-4 py-3">Katalog eşleşmesi</th>
                    <th className="px-4 py-3">Son ilanlar</th>
                  </tr>
                </thead>
                <tbody>
                  {insights.map((insight) => (
                    <tr
                      key={insight.normalizedSector}
                      className="border-b border-border/60 align-top transition-colors last:border-0 hover:bg-muted/40"
                    >
                      <td className="px-4 py-3 font-medium">
                        {insight.normalizedSector}
                      </td>
                      <td className="min-w-[220px] px-4 py-3 text-muted-foreground">
                        {insight.rawVariants.map((variant) => (
                          <div key={variant.label}>
                            {variant.label} ({variant.count})
                          </div>
                        ))}
                        <div className="mt-1 text-xs">
                          {insight.rawVariantCount} varyant
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {insight.jobCount} / {insight.companyCount}
                      </td>
                      <td className="min-w-[170px] px-4 py-3 text-b4 text-muted-foreground">
                        {(["CUSTOM", "COMPANY_PROFILE", "LEGACY"] as const)
                          .filter(
                            (source) => insight.sourceDistribution[source] > 0
                          )
                          .map((source) => (
                            <div key={source}>
                              {source}: {insight.sourceDistribution[source]}
                            </div>
                          ))}
                      </td>
                      <td className="min-w-[170px] px-4 py-3 text-b4 text-muted-foreground">
                        <div>{formatAdminDate(insight.firstUsedAt)}</div>
                        <div>{formatAdminDate(insight.lastUsedAt)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">
                          {insight.catalogMatch ? "Exact / alias var" : "Eşleşme yok"}
                        </Badge>
                      </td>
                      <td className="min-w-[240px] px-4 py-3 text-xs">
                        {insight.recentJobs.map((job) => (
                          <Link
                            key={job.id}
                            href={`/admin/jobs/${job.id}`}
                            className="mb-1 block text-accent hover:underline"
                          >
                            {job.jobTitle} · {job.companyName}
                          </Link>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </AdminShell>
  );
}
