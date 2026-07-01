import type { Metadata } from "next";
import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  CheckSquare2,
  Clock3,
  Languages,
  MapPin,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { PublicJobSkillGroup } from "@/components/candidate/public-job-skill-group";
import { SiteHeader } from "@/components/candidate/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  buildPublicJobPostingStructuredData,
  getPublicJobDetail,
  type PublicJobDetail,
} from "@/lib/public-jobs";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { jobAnalysisId: string };
}): Promise<Metadata> {
  const job = await getPublicJobDetail(params.jobAnalysisId);
  if (!job || job.state !== "OPEN") {
    return {
      title: "İlan bulunamadı | NEDWORK İşeHazır",
      robots: { index: false, follow: false },
    };
  }

  const title = `${job.jobTitle} | ${job.company.companyName} | NEDWORK İşeHazır`;
  return {
    title,
    description: job.seoDescription,
    openGraph: {
      title,
      description: job.seoDescription,
      url: job.publicJobPath,
      type: "website",
    },
  };
}

export default async function PublicJobDetailPage({
  params,
}: {
  params: { jobAnalysisId: string };
}) {
  const job = await getPublicJobDetail(params.jobAnalysisId);
  if (!job) notFound();

  if (job.state === "PAUSED") {
    return <PausedPublicJobPage job={job} />;
  }

  const structuredData = buildPublicJobPostingStructuredData(job);
  const hasCompanySection =
    Boolean(job.companyDescription) ||
    Boolean(job.company.sector) ||
    Boolean(job.company.productType) ||
    job.companySignals.length > 0;
  const hasRoleSection =
    job.responsibilities.length ||
    Boolean(job.successDefinition) ||
    Boolean(job.realBusinessProblem);

  return (
    <div className="app-canvas min-h-screen">
      <SiteHeader />
      <main className="container py-8">
        {structuredData ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
          />
        ) : null}

        <Link
          href="/jobs"
          className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Açık ilanlara dön
        </Link>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div className="space-y-6">
            <section className="rounded-xl border border-border bg-card p-6 shadow-card sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" shape="pill" className="gap-1.5">
                  <Building2 className="h-3.5 w-3.5" />
                  {job.company.companyName}
                </Badge>
                {job.company.sector ? (
                  <Badge variant="muted" shape="pill">
                    {job.company.sector}
                  </Badge>
                ) : null}
              </div>
              <h1 className="mt-5 max-w-3xl text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
                {job.jobTitle}
              </h1>
              <div className="mt-4 flex flex-wrap gap-2">
                <MetaChip icon={BriefcaseBusiness} value={job.roleFamily} />
                <MetaChip value={job.seniority} />
                <MetaChip icon={MapPin} value={job.location} />
                <MetaChip value={job.workModel} />
                <MetaChip value={job.salaryRange} />
              </div>
              {job.publishedAt ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Yayın tarihi: {formatDate(job.publishedAt)}
                </p>
              ) : null}
              {job.roleSummary ? (
                <p className="mt-5 max-w-3xl line-clamp-4 whitespace-pre-line text-base leading-8 text-slate-700 dark:text-slate-300">
                  {job.roleSummary}
                </p>
              ) : null}
            </section>

            {hasCompanySection ? (
              <Section title="Firma hakkında">
                {job.companyDescription ? (
                  <p className="whitespace-pre-line text-sm leading-7 text-slate-700 dark:text-slate-300">
                    {job.companyDescription}
                  </p>
                ) : null}
                <CompanyMeta job={job} />
                {job.companySignals.length ? (
                  <div className="mt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Çalışma bağlamı
                    </p>
                    <ChipList
                      values={job.companySignals.slice(0, 3)}
                      className="mt-2"
                    />
                  </div>
                ) : null}
              </Section>
            ) : null}

            {hasRoleSection ? (
              <Section title="Rol hakkında">
                <div className="grid gap-4 md:grid-cols-2">
                  {job.responsibilities.length ? (
                    <RoleCard
                      title="Bu rolde ne yapacaksın?"
                      icon={CheckSquare2}
                      tone="info"
                    >
                      <ul className="space-y-2 text-sm leading-6 text-slate-700 dark:text-slate-300">
                        {job.responsibilities.map((item) => (
                          <li key={item} className="flex gap-2">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-50 dark:bg-sky-950/400/70" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </RoleCard>
                  ) : null}
                  {job.successDefinition ? (
                    <RoleCard
                      title="Başarı nasıl görünür?"
                      icon={Award}
                      tone="success"
                    >
                      <p className="whitespace-pre-line text-sm leading-7 text-slate-700 dark:text-slate-300">
                        {job.successDefinition}
                      </p>
                    </RoleCard>
                  ) : null}
                </div>
                {job.realBusinessProblem ? (
                  <div className="mt-4">
                    <RoleCard
                      title="Çözeceğin gerçek problem"
                      icon={Target}
                      tone="warning"
                    >
                      <p className="whitespace-pre-line text-sm leading-7 text-slate-700 dark:text-slate-300">
                        {job.realBusinessProblem}
                      </p>
                    </RoleCard>
                  </div>
                ) : null}
              </Section>
            ) : null}

            <Section title="Yetkinlikler ve teknolojiler">
              <div className="grid gap-5 md:grid-cols-3">
                <PublicJobSkillGroup
                  title="Aradığımız temel yetkinlikler"
                  values={job.mustHaveSkills}
                  initialLimit={6}
                />
                <PublicJobSkillGroup
                  title="Artı değer sağlayacak yetkinlikler"
                  values={job.niceToHaveSkills}
                  initialLimit={5}
                />
                <PublicJobSkillGroup
                  title="Teknolojiler"
                  values={job.techStack}
                  initialLimit={8}
                />
              </div>
            </Section>

            <Section title="Başvuru süreci">
              <ol className="grid gap-3 md:grid-cols-2">
                {job.applicationSteps.map((step, index) => (
                  <li
                    key={step}
                    className="flex gap-3 rounded-lg border border-border bg-slate-50/70 dark:bg-slate-800/50 p-3"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
                      {index + 1}
                    </span>
                    <span className="pt-1 text-sm font-medium text-foreground">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Senden istenecekler
                </p>
                <ChipList values={job.applicationNeeds} className="mt-2" />
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Başvurun tamamlandığında firmaya iletilir. Sonraki adımlar firma
                tarafından paylaşılır.
              </p>
            </Section>

            <Section title="Değerlendirme nasıl çalışır?">
              <div className="rounded-lg border border-sky-200/70 dark:border-sky-900/50 bg-sky-50/60 dark:bg-sky-950/40 p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sky-700 dark:text-sky-300" />
                  <p className="text-sm leading-7 text-slate-700 dark:text-slate-300">
                    NEDA, başvurunda paylaştığın yanıtları ve kanıtları role göre
                    yapılandırır. Nihai işe alım kararını firma verir. Tek bir puan
                    yerine, sunduğun kanıtlar ve rol bağlamı birlikte ele alınır.
                  </p>
                </div>
              </div>
            </Section>

            <section className="rounded-xl border border-border bg-card p-6 text-center shadow-card">
              <h2 className="text-xl font-semibold text-foreground">
                Bu rol sana uygun görünüyor mu?
              </h2>
              <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
                <Link href={job.publicApplyPath} data-testid="candidate-start-application">
                  <Button className="w-full gap-2 sm:w-auto">
                    Başvuruyu başlat
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link
                  href="/jobs"
                  className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-all hover:border-border hover:bg-muted"
                >
                  Açık ilanlara dön
                </Link>
              </div>
            </section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <ApplicationCard job={job} />
            {job.conditions.length ? (
              <WorkConditions conditions={job.conditions} />
            ) : null}
          </aside>
        </div>
      </main>
    </div>
  );
}

function PausedPublicJobPage({ job }: { job: PublicJobDetail }) {
  return (
    <div className="app-canvas min-h-screen">
      <SiteHeader />
      <main className="container flex min-h-[70vh] items-center justify-center py-8">
        <Card className="max-w-xl border-border/70 bg-card text-center">
          <CardContent className="p-8">
            <Badge variant="muted" shape="pill">
              Yayından kaldırıldı
            </Badge>
            <h1 className="mt-4 text-2xl font-semibold text-foreground">
              Bu ilan şu anda yeni başvuru kabul etmiyor.
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {job.company.companyName} için {job.jobTitle} ilanı tekrar açılırsa
              açık ilanlar sayfasında görüntülenir.
            </p>
            <Link
              href="/jobs"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-md border border-input bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-all hover:border-border hover:bg-muted"
            >
              Açık ilanlara dön
            </Link>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

function ApplicationCard({ job }: { job: PublicJobDetail }) {
  return (
    <Card className="border-border/70 bg-card">
      <CardHeader>
        <CardTitle className="text-lg">Başvuruya hazır mısın?</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 text-sm">
          <Fact
            icon={Clock3}
            label="Yaklaşık süre"
            value={job.candidateTimeLimit}
          />
          <Fact icon={Sparkles} label="Değerlendirme" value={job.scenarioType} />
          {job.scenarioFormatLabel ? (
            <Fact
              icon={Target}
              label="Senaryo formatı"
              value={job.scenarioFormatLabel}
            />
          ) : null}
          {job.englishModuleEnabled ? (
            <Fact
              icon={Languages}
              label="İngilizce değerlendirme"
              value="Kısa adım var"
            />
          ) : null}
        </div>
        <Link href={job.publicApplyPath} data-testid="candidate-start-application">
          <Button className="w-full gap-2">
            Başvuruyu başlat
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
        <p className="text-xs leading-5 text-muted-foreground">
          Başvurunu giriş yapmadan başlatabilirsin.
        </p>
      </CardContent>
    </Card>
  );
}

function WorkConditions({
  conditions,
}: {
  conditions: Array<{ label: string; value: string }>;
}) {
  return (
    <Section title="Çalışma koşulları">
      <dl className="space-y-3">
        {conditions.map((item) => (
          <div key={item.label}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {item.label}
            </dt>
            <dd className="mt-1 text-sm font-medium text-foreground">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function CompanyMeta({ job }: { job: PublicJobDetail }) {
  const rows = [
    job.company.sector ? ["Sektör", job.company.sector] : null,
    job.company.productType ? ["Ürün tipi", job.company.productType] : null,
  ].filter((item): item is [string, string] => Boolean(item));

  if (!rows.length) return null;
  return (
    <dl className="mt-4 grid gap-3 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="rounded-lg border border-border bg-slate-50/70 dark:bg-slate-800/50 p-3"
        >
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {label}
          </dt>
          <dd className="mt-1 text-sm font-medium text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function RoleCard({
  title,
  icon: Icon,
  tone,
  children,
}: {
  title: string;
  icon: ComponentType<{ className?: string }>;
  tone: "info" | "success" | "warning";
  children: ReactNode;
}) {
  const toneClass =
    tone === "info"
      ? "border-sky-200/80 dark:border-sky-900/50 bg-sky-50/55 dark:bg-sky-950/40"
      : tone === "success"
        ? "border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/55 dark:bg-emerald-950/40"
        : "border-amber-200/80 dark:border-amber-900/50 bg-amber-50/55 dark:bg-amber-950/40";
  const iconClass =
    tone === "info"
      ? "border-sky-200 dark:border-sky-900/50 text-sky-700 dark:text-sky-300"
      : tone === "success"
        ? "border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300"
        : "border-amber-200 dark:border-amber-900/50 text-amber-700 dark:text-amber-300";

  return (
    <article className={`rounded-lg border p-4 shadow-xs ${toneClass}`}>
      <div className="mb-3 flex items-center gap-2.5">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border bg-card/75 ${iconClass}`}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      {children}
    </article>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border/70 bg-card p-5 shadow-card">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ChipList({
  values,
  className,
}: {
  values: string[];
  className?: string;
}) {
  if (!values.length) return null;
  return (
    <div className={`flex flex-wrap gap-1.5 ${className ?? ""}`}>
      {values.map((value) => (
        <Badge key={value} variant="outline" size="sm">
          {value}
        </Badge>
      ))}
    </div>
  );
}

function MetaChip({
  value,
  icon: Icon,
}: {
  value?: string | null;
  icon?: ComponentType<{ className?: string }>;
}) {
  if (!value) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300">
      {Icon ? <Icon className="h-3.5 w-3.5 text-muted-foreground" /> : null}
      {value}
    </span>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-slate-50/70 dark:bg-slate-800/50 p-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}

function formatDate(value?: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
