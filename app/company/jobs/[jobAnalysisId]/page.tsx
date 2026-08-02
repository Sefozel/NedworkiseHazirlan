import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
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
import {
  RAISED_SURFACE,
  tone,
  type ToneKey,
} from "@/components/site/visual-language";
import { cn } from "@/lib/utils";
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
          <Card className="rounded-card border-border/80">
            <CardHeader className="pb-4">
              <CardTitle className="text-h8">Rol bilgileri</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {/* Kimlikler başvuru ekranındakiyle AYNI anlamda: mavi = veri /
                  bağlam, yeşil = beklenen çıktı, kırmızı = problem. Firma ile
                  aday aynı renk sözlüğünü öğreniyor. */}
              <RoleInfoCard
                label="Rol özeti"
                value={job.jobPostText}
                icon={FileText}
                toneKey="data"
              />
              <RoleInfoCard
                label="Başarı beklentisi"
                value={job.successDefinition}
                icon={ClipboardCheck}
                toneKey="outcome"
              />
              <RoleInfoCard
                label="Gerçek iş problemi"
                value={job.realBusinessProblems}
                icon={Target}
                toneKey="problem"
              />
            </CardContent>
          </Card>

          <Card className="rounded-card border-border/80">
            <CardHeader className="pb-4">
              <CardTitle className="text-h8">İşe alım bilgileri</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-0">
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
              <p className="mt-4 rounded-lg bg-surface-sunken px-3 py-2.5 text-b4 text-muted-foreground">
                Henüz belirtilmeyenler:{" "}
                {job.missingPracticalInfo.length
                  ? job.missingPracticalInfo.join(", ")
                  : "Yok"}
              </p>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
          <Card className="rounded-card border-border/80">
            <CardHeader>
              <CardTitle className="text-h8">Yetkinlikler</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <LimitedChipList label="Zorunlu yetkinlikler" values={job.mustHaveSkills} />
              <LimitedChipList
                label="Tercih edilen yetkinlikler"
                values={job.niceToHaveSkills}
              />
              <LimitedChipList label="Teknolojiler" values={job.techStack} />
              <div className={cn("rounded-xl p-3.5", RAISED_SURFACE)}>
                <p className="text-tiny-semibold uppercase tracking-[0.1em] text-muted-foreground">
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
                    <span className="text-b4 text-muted-foreground">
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
      <Card className="rounded-card border-border/80">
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
    <Card className="rounded-card border-border/80">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <CardTitle className="text-h8">NEDA Değerlendirme Planı</CardTitle>
          {scenario.estimatedDurationMinutes ? (
            <Badge variant="outline">
              {scenario.estimatedDurationMinutes} dakika
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Senaryo başlığı bu kartın çapası: firmanın ilanda ilk aradığı şey
            "aday neyi çözecek". Kimliği başvuru ekranındaki `task` tonuyla
            aynı — aday ve firma aynı senaryoyu aynı renkte görüyor. */}
        <div className={cn("relative overflow-hidden rounded-xl p-4 pt-5", RAISED_SURFACE)}>
          <span
            aria-hidden
            className={cn("absolute inset-x-0 top-0 h-1", tone("task").bar)}
          />
          <p
            className={cn(
              "text-tiny-semibold uppercase tracking-[0.1em]",
              tone("task").label
            )}
          >
            Senaryo
          </p>
          <h2 className="mt-1.5 text-b1-semibold text-foreground">
            {scenario.title}
          </h2>
        </div>
        <div className="grid gap-x-6 md:grid-cols-2">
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

        <details className="group rounded-xl bg-surface-sunken p-4">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded text-b3-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
            <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform duration-300 ease-brand group-open:rotate-90" />
            Senaryo ayrıntısını gör
          </summary>
          <div className="mt-4 space-y-4">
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

/**
 * Kokpit sayısı. Sayı satırın en ağır öğesi olmalı — eskiden etiketle aynı
 * ağırlıktaydı ve firma dört kutuya bakıp hangisinin rakam olduğunu ayırt
 * edemiyordu.
 */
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
    <div className={cn("h-full rounded-xl p-4", RAISED_SURFACE)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-b4-medium text-muted-foreground">{label}</p>
          <p className="mt-1.5 truncate text-h6 tabular-nums text-foreground">
            {value}
          </p>
          <p className="mt-1 line-clamp-2 text-b4 text-muted-foreground">
            {helper}
          </p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

/**
 * Rol bilgisi kartı.
 *
 * ⚠ Eski hâli tasarım sistemindeki "derinlik nötr ton, anlam renk" kuralını
 * ihlal ediyordu: kartın kenarlığı, zemini VE metni aynı anda tonluydu; üç
 * kart yan yana gelince sayfa renk yamasına dönüyordu ve gövde metni
 * `text-sky-900` gibi bir renkte olduğu için okuma yorucuydu.
 *
 * Artık başvuru ekranıyla aynı dil: nötr `raised` yüzey + üstte aksan çubuğu
 * + aksan ikon kutusu. Gövde metni normal `foreground`.
 */
function RoleInfoCard({
  label,
  value,
  icon: Icon,
  toneKey,
}: {
  label: string;
  value?: string | null;
  icon: typeof FileText;
  toneKey: ToneKey;
}) {
  const text = value?.trim();
  const t = tone(toneKey);

  return (
    <article
      className={cn(
        "relative flex min-h-[220px] flex-col overflow-hidden rounded-xl p-4 pt-5",
        RAISED_SURFACE
      )}
    >
      <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1", t.bar)} />
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
            t.chip
          )}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>
        <h2
          className={cn(
            "text-tiny-semibold uppercase tracking-[0.1em]",
            t.label
          )}
        >
          {label}
        </h2>
      </div>
      <p className="mt-3.5 whitespace-pre-line text-b3 text-foreground">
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
      <p className="text-tiny-semibold uppercase tracking-[0.1em] text-muted-foreground">
        {label}
      </p>
      {!text ? (
        <p className="mt-1.5 text-b3 text-muted-foreground">—</p>
      ) : shouldCollapse ? (
        <details className="mt-1">
          <summary className="cursor-pointer rounded text-b3-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
            Devamını göster
          </summary>
          <p className="mt-2 whitespace-pre-line text-b3 text-foreground">
            {text}
          </p>
        </details>
      ) : (
        <p className="mt-1.5 whitespace-pre-line text-b3 text-foreground">
          {text}
        </p>
      )}
    </div>
  );
}

/**
 * Künye satırı. Sekiz alan alt alta dizildiğinde etiket+değer çiftleri tek bir
 * gri duvar oluyordu; iki sütuna açılıp aralara ayırıcı konarak tarama
 * kolaylaştırıldı — firma burada okumuyor, gözüyle ARIYOR.
 */
function DefinitionRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/60 pb-2.5 last:border-0 last:pb-0">
      <dt className="shrink-0 text-b4 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-b3-medium text-foreground">
        {value || "—"}
      </dd>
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
      <p className="text-tiny-semibold uppercase tracking-[0.1em] text-muted-foreground">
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
          <span className="text-b3 text-muted-foreground">—</span>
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
