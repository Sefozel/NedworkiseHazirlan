import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminMetricCard } from "@/components/admin/admin-dashboard-widgets";
import { AdminJsonViewer } from "@/components/admin/json-viewer";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { getCandidateAccountDetail } from "@/lib/admin/admin-accounts-data";
import { formatAdminDate } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminCandidateDetailPage({ params }: { params: { id: string } }) {
  await requireAdmin(`/admin/accounts/candidates/${params.id}`);
  const candidate = await getCandidateAccountDetail(params.id);
  if (!candidate) notFound();
  const evaluated = candidate.applications.filter((app) => app.evaluation);
  return (
    <AdminShell
      breadcrumbs={[
        { label: "Adaylar", href: "/admin/accounts/candidates" },
        { label: candidate.name },
      ]}
    >
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{candidate.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {candidate.email} · {candidate.phone ?? "Telefon yok"} · {candidate.location ?? "Şehir verisi yok"}
          </p>
        </div>
        <Badge variant="success">ACTIVE</Badge>
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AdminMetricCard label="Başvuru" value={candidate.applications.length} />
        <AdminMetricCard label="Değerlendirildi" value={evaluated.length} />
        <AdminMetricCard label="Referans" value={candidate.references.length} />
        <AdminMetricCard label="Kayıt" value={formatAdminDate(candidate.createdAt)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle>Başvurular</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-b3">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Başvuru</th>
                    <th className="px-4 py-3">Durum</th>
                    <th className="px-4 py-3">Skor</th>
                    <th className="px-4 py-3">Tarih</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {candidate.applications.map((application) => (
                    <tr key={application.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-3 font-medium">{application.id}</td>
                      <td className="px-4 py-3"><Badge variant="outline">{application.status}</Badge></td>
                      <td className="px-4 py-3">{application.evaluation?.overallFit ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatAdminDate(application.appliedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link className="font-medium text-accent hover:underline" href={`/admin/evaluations/${application.id}`}>
                          JSON / rapor
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profil bilgileri</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <div>GitHub: {candidate.githubUrl ?? "—"}</div>
              <div>LinkedIn: {candidate.linkedinUrl ?? "—"}</div>
              <div>Portfolio: {candidate.portfolioUrl ?? "—"}</div>
              <div>Son güncelleme: {formatAdminDate(candidate.updatedAt)}</div>
            </CardContent>
          </Card>
          <AdminJsonViewer
            title="Aday profil raw/admin JSON"
            fileName={`candidate-${candidate.id}.json`}
            value={JSON.parse(JSON.stringify(candidate))}
          />
        </div>
      </div>
    </AdminShell>
  );
}
