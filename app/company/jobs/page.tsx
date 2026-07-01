import Link from "next/link";
import {
  BriefcaseBusiness,
  CheckCircle2,
  Languages,
  Plus,
  ShieldAlert,
  Users,
} from "lucide-react";
import { CompanyShell } from "@/components/company/company-shell";
import { ApplyLinkButton } from "@/components/company/jobs/apply-link-button";
import {
  RepublishJobButton,
  UnpublishJobButton,
} from "@/components/company/jobs/unpublish-job-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireCompanyUser } from "@/lib/auth/guards";
import { getCompanyJobsWithApplicationStats } from "@/lib/company-jobs-db";
import { buildPublicJobPath } from "@/lib/job-publication";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CompanyJobsPage() {
  const { companyProfileId } = await requireCompanyUser("/company/jobs");
  const jobs = await getCompanyJobsWithApplicationStats({ companyProfileId });
  const publishedJobs = jobs.filter((job) => job.publicationStatus === "PUBLISHED");
  const summary = {
    totalJobs: jobs.length,
    publishedJobs: publishedJobs.length,
    activeApplications: jobs.reduce(
      (sum, job) => sum + job.stats.activeApplications,
      0
    ),
    verificationRequired: jobs.reduce(
      (sum, job) => sum + job.stats.verificationRequiredCount,
      0
    ),
    englishEnabledJobs: publishedJobs.filter((job) => job.englishModuleEnabled).length,
  };

  return (
    <CompanyShell breadcrumbs={[{ label: "Pano", href: "/company" }, { label: "İlanlarım" }]}>
      <PageHeader
        eyebrow={
          <Badge variant="outline" shape="pill" className="gap-1.5">
            <BriefcaseBusiness className="h-3.5 w-3.5" />
            Firma paneli
          </Badge>
        }
        title="İlanlarım"
        description="Yayına aldığınız ilanları ve bu ilanlara gelen aday başvurularını buradan takip edin. Taslaklar İlan Analizleri bölümünde kalır."
        actions={
          <Link href="/company/job-analysis" data-testid="company-new-job-analysis">
            <Button size="sm" className="gap-1.5">
              <Plus className="h-4 w-4" />
              Yeni ilan analizi oluştur
            </Button>
          </Link>
        }
      />

      {jobs.length === 0 ? (
        <Card className="border-border/70">
          <EmptyState
            icon={BriefcaseBusiness}
            title="Henüz yayında ilan yok"
            description="Taslak ve yayına hazır ilanlar İlan Analizleri bölümünde görünür. İlanı yayınladığınızda burada aday başvurularını takip edebilirsiniz."
            action={
              <Link href="/company/job-analysis" data-testid="company-new-job-analysis">
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Yeni ilan analizi oluştur
                </Button>
              </Link>
            }
            className="border-0 bg-transparent"
          />
        </Card>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <SummaryCard label="Toplam ilan" value={summary.totalJobs} icon={BriefcaseBusiness} />
            <SummaryCard
              label="Yayındaki ilan"
              value={summary.publishedJobs}
              icon={CheckCircle2}
              tone="success"
            />
            <SummaryCard
              label="Aktif başvuru"
              value={summary.activeApplications}
              icon={Users}
            />
            <SummaryCard
              label="Doğrulama gereken"
              value={summary.verificationRequired}
              icon={ShieldAlert}
              tone="warning"
            />
            <SummaryCard
              label="İngilizce açık ilan"
              value={summary.englishEnabledJobs}
              icon={Languages}
            />
          </div>

          <Card className="overflow-hidden border-border/70">
            <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5 font-semibold">İlan</th>
                    <th className="px-4 py-2.5 font-semibold">Başvurular</th>
                    <th className="px-4 py-2.5 font-semibold">Segment</th>
                    <th className="px-4 py-2.5 font-semibold">Doğrulama</th>
                    <th className="px-4 py-2.5 font-semibold">Son başvuru</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Aksiyon</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((job) => {
                    const hasApplications = job.stats.activeApplications > 0;
                    return (
                      <tr
                        key={job.id}
                        className={cn(
                          "border-b border-border/60 last:border-0 hover:bg-muted/30",
                          !hasApplications && "bg-slate-50/35 dark:bg-slate-800/50"
                        )}
                      >
                        <td className="min-w-[280px] px-4 py-4">
                          <div className="font-semibold text-foreground">
                            {job.jobTitle}
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {job.roleFamily} · {job.seniority}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <JobStatusBadge status={job.statusLabel} />
                            {job.scenarioPackage ? (
                              <Badge variant="outline" size="sm">
                                Senaryo paketi hazır
                              </Badge>
                            ) : null}
                            {job.englishModuleEnabled ? (
                              <Badge variant="info" size="sm" className="gap-1">
                                <Languages className="h-3 w-3" />
                                İngilizce
                              </Badge>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-muted-foreground" />
                            <span className="font-semibold">
                              {job.stats.activeApplications}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              aktif
                            </span>
                          </div>
                          {job.stats.archivedApplications > 0 ? (
                            <div className="mt-1 text-xs text-muted-foreground">
                              {job.stats.archivedApplications} arşivli
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-4">
                          <SegmentDistribution
                            activeApplications={job.stats.activeApplications}
                            segments={job.stats.segmentDistribution}
                          />
                        </td>
                        <td className="px-4 py-4">
                          <VerificationCell
                            activeApplications={job.stats.activeApplications}
                            verificationRequiredCount={
                              job.stats.verificationRequiredCount
                            }
                            lowEvidenceCount={job.stats.lowEvidenceCount}
                          />
                        </td>
                        <td className="px-4 py-4 text-xs text-muted-foreground">
                          {formatDate(job.stats.lastAppliedAt)}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <JobActions
                            jobId={job.id}
                            status={job.statusLabel}
                            hasApplications={hasApplications}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        </div>
      )}
    </CompanyShell>
  );
}

function SegmentDistribution({
  activeApplications,
  segments,
}: {
  activeApplications: number;
  segments: Record<"A" | "B" | "C" | "D", number>;
}) {
  if (activeApplications === 0) {
    return <span className="text-xs text-muted-foreground">Henüz başvuru yok</span>;
  }
  const nonZero = (["A", "B", "C", "D"] as const).filter(
    (segment) => segments[segment] > 0
  );

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-muted-foreground">
        {activeApplications} başvuru
      </div>
      <div className="flex flex-wrap gap-1">
        {(nonZero.length ? nonZero : (["A", "B", "C", "D"] as const)).map(
          (segment) => (
            <Badge key={segment} variant="outline" size="sm">
              {segment}: {segments[segment]}
            </Badge>
          )
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof BriefcaseBusiness;
  tone?: "success" | "warning";
}) {
  const accent =
    tone === "success"
      ? "bg-emerald-50 dark:bg-emerald-950/400"
      : tone === "warning"
        ? "bg-amber-50 dark:bg-amber-950/400"
        : "bg-sky-50 dark:bg-sky-950/400";
  return (
    <Card className="border-border/70 bg-card">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {label}
            </p>
            <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400">
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-3 h-0.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800/60">
          <div className={cn("h-full w-10 rounded-full", accent)} />
        </div>
      </CardContent>
    </Card>
  );
}

function JobStatusBadge({
  status,
}: {
  status: "Taslak" | "Yayına hazır" | "Yayında" | "Yayından kaldırıldı";
}) {
  if (status === "Yayında") {
    return <Badge variant="success" size="sm">Yayında</Badge>;
  }
  if (status === "Yayından kaldırıldı") {
    return <Badge variant="muted" size="sm">Yayından kaldırıldı</Badge>;
  }
  if (status === "Yayına hazır") {
    return <Badge variant="info" size="sm">Yayına hazır</Badge>;
  }
  return <Badge variant="muted" size="sm">Taslak</Badge>;
}

function VerificationCell({
  activeApplications,
  verificationRequiredCount,
  lowEvidenceCount,
}: {
  activeApplications: number;
  verificationRequiredCount: number;
  lowEvidenceCount: number;
}) {
  if (activeApplications === 0) {
    return <span className="text-xs text-muted-foreground">Başvuru bekleniyor</span>;
  }
  return (
    <div>
      <div className="font-medium">{verificationRequiredCount}</div>
      <div className="text-xs text-muted-foreground">
        Düşük güven: {lowEvidenceCount}
      </div>
    </div>
  );
}

function JobActions({
  jobId,
  status,
  hasApplications,
}: {
  jobId: string;
  status: "Taslak" | "Yayına hazır" | "Yayında" | "Yayından kaldırıldı";
  hasApplications: boolean;
}) {
  const isPaused = status === "Yayından kaldırıldı";

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {hasApplications ? (
        <Link
          href={`/company/jobs/${jobId}/applications`}
          className="inline-flex h-8 items-center rounded-full bg-slate-900 px-3 text-xs font-medium text-white shadow-xs transition-colors hover:bg-slate-800"
        >
          {isPaused ? "Geçmiş başvuruları gör" : "Başvuruları gör"}
        </Link>
      ) : null}
      <Link
        href={`/company/jobs/${jobId}`}
        className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-xs transition-colors hover:border-accent/40 hover:bg-accent/5 hover:text-accent"
      >
        Detay
      </Link>
      <ApplyLinkButton
        jobAnalysisId={jobId}
        publicPath={buildPublicJobPath(jobId)}
        disabled={isPaused}
        disabledTitle="Bu ilan şu anda yeni başvuru kabul etmiyor."
      />
      {isPaused ? (
        <RepublishJobButton jobAnalysisId={jobId} compact />
      ) : (
        <UnpublishJobButton jobAnalysisId={jobId} compact />
      )}
    </div>
  );
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
