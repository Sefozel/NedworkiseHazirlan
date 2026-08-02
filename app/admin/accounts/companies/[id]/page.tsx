import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminDistributionList, AdminMetricCard } from "@/components/admin/admin-dashboard-widgets";
import { AdminJsonViewer } from "@/components/admin/json-viewer";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { getCompanyAccountDetail } from "@/lib/admin/admin-accounts-data";
import { formatAdminDate, increment, normalizeWorkPackSource, toDistribution } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminCompanyDetailPage({ params }: { params: { id: string } }) {
  await requireAdmin(`/admin/accounts/companies/${params.id}`);
  const detail = await getCompanyAccountDetail(params.id);
  if (!detail) notFound();
  const { company, applications } = detail;
  const sectorMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();
  for (const job of company.jobAnalyses) {
    increment(sectorMap, company.sector || "Bilinmiyor");
    increment(sourceMap, normalizeWorkPackSource(job.scenarioPackage?.scenarioDataPackSource));
  }
  return (
    <AdminShell
      breadcrumbs={[
        { label: "Firmalar", href: "/admin/accounts/companies" },
        { label: company.companyName },
      ]}
    >
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.companyName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {company.sector} · kayıt {formatAdminDate(company.createdAt)}
          </p>
        </div>
        <Badge variant="success">ACTIVE</Badge>
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AdminMetricCard label="İlan sayısı" value={company.jobAnalyses.length} />
        <AdminMetricCard label="Yayında" value={company.jobAnalyses.filter((job) => job.publicationStatus === "PUBLISHED").length} />
        <AdminMetricCard label="Başvuru" value={applications.length} />
        <AdminMetricCard label="AI work pack" value={company.jobAnalyses.filter((job) => job.scenarioPackage?.scenarioDataPackSource === "AI_GENERATED").length} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>İlanlar</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-b3">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3">Başlık</th>
                      <th className="px-4 py-3">Rol</th>
                      <th className="px-4 py-3">Durum</th>
                      <th className="px-4 py-3">Work pack</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {company.jobAnalyses.map((job) => (
                      <tr key={job.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-3 font-medium">{job.jobTitle}</td>
                        <td className="px-4 py-3 text-muted-foreground">{job.roleFamily} · {job.seniority}</td>
                        <td className="px-4 py-3"><Badge variant="outline">{job.publicationStatus}</Badge></td>
                        <td className="px-4 py-3 text-muted-foreground">{normalizeWorkPackSource(job.scenarioPackage?.scenarioDataPackSource)}</td>
                        <td className="px-4 py-3 text-right">
                          <Link className="font-medium text-accent hover:underline" href={`/admin/jobs/${job.id}`}>Aç</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
          <AdminJsonViewer
            title="Firma raw/debug JSON"
            fileName={`company-${company.id}.json`}
            value={JSON.parse(JSON.stringify({
              company,
              recentApplications: applications,
            }))}
          />
        </div>
        <div className="space-y-6">
          <AdminDistributionList title="Sektör dağılımı" items={toDistribution(sectorMap)} />
          <AdminDistributionList title="Work pack source" items={toDistribution(sourceMap)} />
          <Card>
            <CardHeader>
              <CardTitle>Hesap sahipleri</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {company.memberships.map((membership) => (
                <div key={membership.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="font-medium">{membership.user.name ?? "İsim yok"}</div>
                  <div className="text-muted-foreground">{membership.user.email}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Rol: {membership.role} · son oturum {formatAdminDate(membership.user.sessions[0]?.createdAt)}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
