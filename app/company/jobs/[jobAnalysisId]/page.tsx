import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Languages,
  Target,
  Users,
} from "lucide-react";
import { ApplicationsHashRedirect } from "@/components/company/jobs/applications-hash-redirect";
import { CompanyShell } from "@/components/company/company-shell";
import { JobWorkspaceHeader } from "@/components/company/jobs/job-workspace-header";
import { PublicationPanel } from "@/components/company/jobs/publication-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireCompanyUser } from "@/lib/auth/guards";
import { requireCompanyJobDetail } from "@/lib/company-jobs-db";
import { buildPublicJobPath } from "@/lib/job-publication";

export const dynamic = "force-dynamic";

export default async function CompanyJobDetailPage({
  params,
}: {
  params: { jobAnalysisId: string };
}) {
  const { companyProfileId } = await requireCompanyUser(
    `/company/jobs/${params.jobAnalysisId}`
  );
  const job = await requireCompanyJobDetail(params.jobAnalysisId, {
    companyProfileId,
  });

  return (
    <CompanyShell
      breadcrumbs={[
        { label: "Pano", href: "/company" },
        { label: "İlanlarım", href: "/company/jobs" },
        { label: job.jobTitle },
      ]}
    >
      <ApplicationsHashRedirect jobId={job.id} />
      <JobWorkspaceHeader job={job} activeTab="detail" />

      <div className="space-y-6">
        <PublicationPanel
          jobAnalysisId={job.id}
          initialStatus={job.publicationStatus}
          initialPublishedAt={job.publishedAt}
          publicJobPath={buildPublicJobPath(job.id)}
          aiProcessingContext={{
            scenarioTitle: job.scenarioPackageDetail?.title,
            roleTitle: job.jobTitle,
            roleFamily: job.roleFamily,
            seniority: job.seniority,
            technologies: job.scenarioPackageDetail?.testedSkillsJson ?? [],
          }}
        />

        <div className="grid gap-3 md:grid-cols-3">
          <Link href={`/company/jobs/${job.id}/applications`}>
            <CompactInfoCard
              label="Toplam başvuru"
              value={`${job.stats.activeApplications} başvuru`}
              helper="Başvuruları gör"
              icon={Users}
            />
          </Link>
          <CompactInfoCard
            label="Yayın durumu"
            value={job.statusLabel}
            helper={
              job.publishedAt
                ? `Yayın tarihi: ${formatDate(job.publishedAt)}`
                : "Henüz yayınlanmadı"
            }
            icon={CalendarClock}
          />
          <CompactInfoCard
            label="Değerlendirme paketi"
            value={job.scenarioPackageDetail ? "Hazır" : "Eksik"}
            helper={
              job.scenarioPackageDetail
                ? job.scenarioPackageDetail.title
                : "İlan analizinden senaryo seçin"
            }
            icon={CheckCircle2}
          />
        </div>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <Card className="border-border/70">
            <CardHeader className="pb-4">
              <CardTitle className="text-base">Rol bilgileri</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <RoleInfoCard
                label="Rol özeti"
                value={job.jobPostText}
                icon={FileText}
                tone="blue"
              />
              <RoleInfoCard
                label="Başarı beklentisi"
                value={job.successDefinition}
                icon={ClipboardCheck}
                tone="green"
              />
              <RoleInfoCard
                label="Gerçek iş problemi"
                value={job.realBusinessProblems}
                icon={Target}
                tone="amber"
              />
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader className="pb-4">
              <CardTitle className="text-base">İşe alım bilgileri</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <DefinitionRow label="Kıdem" value={job.seniority} />
              <DefinitionRow label="Hesap sahibi" value={job.accountCompanyName} />
              <DefinitionRow label="İlan bağlamı" value={job.companyName} />
              <DefinitionRow label="Lokasyon" value={job.location} />
              <DefinitionRow label="Çalışma modeli" value={job.workModel} />
              <DefinitionRow
                label="Değerlendirme süresi"
                value={job.candidateTimeLimit}
              />
              <DefinitionRow label="Analiz derinliği" value={job.analysisDepth} />
              <DefinitionRow
                label="Sesli mülakat dili"
                value={voiceLanguageLabel(job.voiceInterviewLanguageMode)}
              />
              <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                Henüz belirtilmeyenler:{" "}
                {job.missingPracticalInfo.length
                  ? job.missingPracticalInfo.join(", ")
                  : "Yok"}
              </p>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Yetkinlikler</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <LimitedChipList label="Zorunlu yetkinlikler" values={job.mustHaveSkills} />
              <LimitedChipList
                label="Tercih edilen yetkinlikler"
                values={job.niceToHaveSkills}
              />
              <LimitedChipList label="Teknolojiler" values={job.techStack} />
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  İngilizce değerlendirme
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge variant={job.englishModuleEnabled ? "info" : "muted"}>
                    {job.englishAssessmentMode === "active"
                      ? "Aktif"
                      : job.englishAssessmentMode === "report_only"
                        ? "Sadece raporda"
                        : "Kullanılmıyor"}
                  </Badge>
                  {job.englishModuleEnabled ? (
                    <span className="text-xs text-muted-foreground">
                      {job.englishModuleUseCases.slice(0, 2).join(" · ")}
                    </span>
                  ) : null}
                </div>
              </div>
            </CardContent>
          </Card>

          <NedaAssessmentPlan job={job} />
        </section>
      </div>
    </CompanyShell>
  );
}

function NedaAssessmentPlan({
  job,
}: {
  job: Awaited<ReturnType<typeof requireCompanyJobDetail>>;
}) {
  const scenario = job.scenarioPackageDetail;

  if (!scenario) {
    return (
      <Card className="border-border/70">
        <EmptyState
          icon={FileText}
          title="Değerlendirme planı hazırlanmadı"
          description="İlan analizinden bir değerlendirme senaryosu seçin."
          action={
            <Link href={`/company/job-analysis/${job.id}`}>
              <Button variant="outline" size="sm">
                İlan analizine git
              </Button>
            </Link>
          }
          className="border-0 bg-transparent"
        />
      </Card>
    );
  }

  return (
    <Card className="border-border/70">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <CardTitle className="text-base">NEDA Değerlendirme Planı</CardTitle>
          <Badge variant="outline">{scenario.estimatedDurationMinutes} dakika</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Senaryo
          </p>
          <h2 className="mt-1 font-semibold text-foreground">{scenario.title}</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <DefinitionRow label="Format" value={scenario.scenarioType} />
          <DefinitionRow
            label="İngilizce değerlendirme"
            value={
              job.englishAssessmentMode === "active"
                ? "Aktif"
                : job.englishAssessmentMode === "report_only"
                  ? "Sadece raporda"
                  : "Kullanılmıyor"
            }
          />
        </div>
        <LimitedChipList
          label="Teknik odaklar"
          values={scenario.supportingSkillsJson}
        />
        <LimitedChipList
          label="Ölçülen alanlar"
          values={scenario.measuredSkillAreasJson}
        />

        <details className="rounded-lg border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold text-foreground outline-none focus-visible rounded focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
            Senaryo ayrıntısını gör
          </summary>
          <div className="mt-4 space-y-4 text-sm">
            <TextBlock label="Problem" value={scenario.problemContext} expanded />
            <TextBlock label="Aday görevi" value={scenario.candidateTask} expanded />
            <LimitedChipList
              label="Test edilen yetkinlikler"
              values={scenario.testedSkillsJson}
              limit={10}
            />
            <LimitedChipList
              label="Kanıt beklentileri"
              values={scenario.reportedProblemJson}
              limit={10}
            />
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function CompactInfoCard({
  label,
  value,
  helper,
  icon: Icon,
}: {
  label: string;
  value: string;
  helper: string;
  icon: typeof Users;
}) {
  return (
    <Card className="h-full border-border/70 bg-card transition-colors hover:border-accent/30">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-1 truncate text-lg font-semibold text-foreground">{value}</p>
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{helper}</p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400">
            <Icon className="h-4 w-4" />
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function RoleInfoCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value?: string | null;
  icon: typeof FileText;
  tone: "blue" | "green" | "amber";
}) {
  const text = value?.trim();
  const toneClass =
    tone === "blue"
      ? "border-sky-200/80 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40 text-sky-900 dark:text-sky-300"
      : tone === "green"
        ? "border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300"
        : "border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/40 text-amber-950";
  const iconClass =
    tone === "blue"
      ? "border-sky-200 dark:border-sky-900/50 bg-card/75 text-sky-700 dark:text-sky-300"
      : tone === "green"
        ? "border-emerald-200 dark:border-emerald-900/50 bg-card/75 text-emerald-700 dark:text-emerald-300"
        : "border-amber-200 dark:border-amber-900/50 bg-card/75 text-amber-700 dark:text-amber-300";

  return (
    <article
      className={`flex min-h-[220px] flex-col rounded-lg border p-4 shadow-xs ${toneClass}`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${iconClass}`}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>
        <h2 className="pt-1 text-sm font-semibold text-foreground">{label}</h2>
      </div>
      <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-700 dark:text-slate-300">
        {text || "—"}
      </p>
    </article>
  );
}

function TextBlock({
  label,
  value,
  expanded,
}: {
  label: string;
  value?: string | null;
  expanded?: boolean;
}) {
  const text = value?.trim();
  const shouldCollapse = !expanded && text && text.length > 520;

  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      {!text ? (
        <p className="mt-1 text-sm text-muted-foreground">—</p>
      ) : shouldCollapse ? (
        <details className="mt-1">
          <summary className="cursor-pointer text-sm font-medium text-accent outline-none focus-visible rounded focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
            Devamını göster
          </summary>
          <p className="mt-2 whitespace-pre-line text-sm leading-6 text-foreground">
            {text}
          </p>
        </details>
      ) : (
        <p className="mt-1 whitespace-pre-line text-sm leading-6 text-foreground">
          {text}
        </p>
      )}
    </div>
  );
}

function DefinitionRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-foreground">{value || "—"}</dd>
    </div>
  );
}

function LimitedChipList({
  label,
  values,
  limit = 8,
}: {
  label: string;
  values: string[];
  limit?: number;
}) {
  const shown = values.slice(0, limit);
  const remaining = values.length - shown.length;

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {shown.length ? (
          shown.map((value) => (
            <Badge key={value} variant="outline" size="sm">
              {value}
            </Badge>
          ))
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
        {remaining > 0 ? (
          <Badge variant="muted" size="sm">
            +{remaining} daha
          </Badge>
        ) : null}
      </div>
    </div>
  );
}

function voiceLanguageLabel(value: string) {
  if (value === "FULL_ENGLISH") return "Tam İngilizce";
  if (value === "TURKISH_PLUS_ONE_ENGLISH") return "Türkçe + kısa İngilizce";
  return "Türkçe";
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
