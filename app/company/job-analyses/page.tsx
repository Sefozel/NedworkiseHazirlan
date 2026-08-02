import Link from "next/link";
import { FileSearch, Plus } from "lucide-react";
import { CompanyShell } from "@/components/company/company-shell";
import { JobAnalysisListActions } from "@/components/company/job-analysis/job-analysis-list-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireCompanyUser } from "@/lib/auth/guards";
import { listJobAnalyses } from "@/lib/job-analysis-db";

export const dynamic = "force-dynamic";

export default async function JobAnalysesPage() {
  const { companyProfileId } = await requireCompanyUser("/company/job-analyses");
  const analyses = await listJobAnalyses({ companyProfileId });

  return (
    <CompanyShell
      breadcrumbs={[
        { label: "Pano", href: "/company" },
        { label: "İlan Analizleri" },
      ]}
    >
      <PageHeader
        eyebrow={
          <Badge variant="outline" shape="pill" className="gap-1.5">
            <FileSearch className="h-3.5 w-3.5" />
            İlan Analizi
          </Badge>
        }
        title="İlan Analizleri"
        description="Taslakları tamamlayın, yayına hazır ilanları yayınlayın ve yayın durumlarını buradan takip edin."
        actions={
          <Link href="/company/job-analysis">
            <Button size="sm" className="gap-1.5">
              <Plus className="h-4 w-4" />
              Yeni analiz
            </Button>
          </Link>
        }
      />

      <Card className="rounded-card border-border/80">
        <CardHeader className="pb-4">
          <CardTitle className="text-h8">Geçmiş analizler</CardTitle>
          <CardDescription>
            NEDA bu kayıtları firma profili ve ilan analizi olarak saklar.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {analyses.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={FileSearch}
                title="Henüz ilan analizi yok"
                description="İlk analizi oluşturduğunuzda burada görünür ve senaryo paketi hazırlamaya başlayabilirsiniz."
                action={
                  <Link href="/company/job-analysis">
                    <Button size="sm" className="gap-1.5">
                      <Plus className="h-4 w-4" />
                      İlk analizi oluştur
                    </Button>
                  </Link>
                }
                className="border-0 bg-transparent"
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5 font-semibold">Firma</th>
                    <th className="px-4 py-2.5 font-semibold">İlan</th>
                    <th className="px-4 py-2.5 font-semibold">Rol</th>
                    <th className="px-4 py-2.5 font-semibold">Süre</th>
                    <th className="px-4 py-2.5 font-semibold">Durum</th>
                    <th className="px-4 py-2.5 font-semibold">Tarih</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Aksiyon</th>
                  </tr>
                </thead>
                <tbody>
                  {analyses.map((analysis) => (
                    <tr
                      key={analysis.id}
                      className="border-b border-border/60 last:border-0 hover:bg-muted/30"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">
                          {analysis.companyName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {analysis.sector}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium">{analysis.jobTitle}</td>
                      <td className="px-4 py-3">
                        <div>{analysis.roleFamily}</div>
                        <div className="text-xs text-muted-foreground">
                          {analysis.seniority}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {analysis.candidateTimeLimit}
                      </td>
                      <td className="px-4 py-3">
                        <AnalysisStatusBadge status={analysis.publicationStatus} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(analysis.createdAt).toLocaleDateString("tr-TR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <JobAnalysisListActions
                          jobAnalysisId={analysis.id}
                          status={publicationActionLabel(analysis.publicationStatus)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </CompanyShell>
  );
}

function AnalysisStatusBadge({
  status,
}: {
  status: "DRAFT" | "READY_TO_PUBLISH" | "PUBLISHED" | "PAUSED";
}) {
  if (status === "PUBLISHED") {
    return <Badge variant="success" size="sm">Yayında</Badge>;
  }
  if (status === "PAUSED") {
    return <Badge variant="muted" size="sm">Yayından kaldırıldı</Badge>;
  }
  if (status === "READY_TO_PUBLISH") {
    return <Badge variant="info" size="sm">Yayına hazır</Badge>;
  }
  return <Badge variant="muted" size="sm">Taslak</Badge>;
}

function publicationActionLabel(
  status: "DRAFT" | "READY_TO_PUBLISH" | "PUBLISHED" | "PAUSED"
) {
  if (status === "PUBLISHED") return "Yayında";
  if (status === "PAUSED") return "Yayından kaldırıldı";
  if (status === "READY_TO_PUBLISH") return "Yayına hazır";
  return "Taslak";
}
