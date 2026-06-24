import Link from "next/link";
import type { ComponentType } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Clock3,
  Code2,
  Languages,
  MapPin,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { SiteHeader } from "@/components/candidate/site-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getPublicJobsDiscovery } from "@/lib/public-jobs";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PublicJobsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const discovery = await getPublicJobsDiscovery(searchParams);
  const hasActiveFilters = Boolean(
    discovery.filters.q ||
      discovery.filters.roleFamily ||
      discovery.filters.seniority ||
      discovery.filters.workModel ||
      discovery.filters.location
  );

  return (
    <div className="app-canvas min-h-screen">
      <SiteHeader />
      <main className="container py-8">
        <section className="mb-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-end">
          <div>
            <Badge variant="outline" shape="pill" className="gap-1.5">
              <BriefcaseBusiness className="h-3.5 w-3.5" />
              İşeHazır iş ilanları
            </Badge>
            <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
              Sana uygun rolü keşfet
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              Rolü, çalışma koşullarını ve değerlendirme adımlarını baştan gör.
              Sana uygun ilana giriş yapmadan başvur.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
            <p className="text-sm font-semibold text-foreground">
              {discovery.resultCount} açık rol
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Başvurunu giriş yapmadan başlatabilirsin.
            </p>
          </div>
        </section>

        <Card className="mb-6 border-border/70 bg-card">
          <CardContent className="p-4 sm:p-5">
            <form className="grid gap-3 lg:grid-cols-[minmax(220px,1.4fr)_repeat(4,minmax(140px,1fr))_auto]">
              <label className="relative block">
                <span className="sr-only">Rol, firma veya teknoloji ara</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  name="q"
                  defaultValue={discovery.filters.q}
                  placeholder="Rol, firma veya teknoloji ara"
                  className="pl-9"
                />
              </label>
              <FilterSelect
                name="roleFamily"
                label="Rol ailesi"
                value={discovery.filters.roleFamily}
                options={discovery.facets.roleFamilies}
              />
              <FilterSelect
                name="seniority"
                label="Kıdem"
                value={discovery.filters.seniority}
                options={discovery.facets.seniorities}
              />
              <FilterSelect
                name="workModel"
                label="Çalışma modeli"
                value={discovery.filters.workModel}
                options={discovery.facets.workModels}
              />
              <FilterSelect
                name="location"
                label="Lokasyon"
                value={discovery.filters.location}
                options={discovery.facets.locations}
              />
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background shadow-sm transition-colors hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filtrele
              </button>
            </form>
            {hasActiveFilters ? (
              <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">
                  {discovery.resultCount} rol bu filtrelerle eşleşiyor.
                </span>
                <Link href="/jobs" className="font-medium text-accent hover:underline">
                  Filtreleri temizle
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {discovery.allJobs.length === 0 ? (
          <Card className="border-border/70">
            <EmptyState
              icon={BriefcaseBusiness}
              title="Şu anda açık ilan bulunmuyor"
              description="Yeni roller yayınlandığında burada görüntülenecek."
              className="border-0 bg-transparent"
            />
          </Card>
        ) : discovery.jobs.length === 0 ? (
          <Card className="border-border/70">
            <EmptyState
              icon={Search}
              title="Bu filtrelerle eşleşen ilan bulunamadı"
              description="Arama terimini veya filtreleri değiştirerek tekrar deneyebilirsin."
              action={
                <Link
                  href="/jobs"
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-3 text-sm font-medium text-foreground shadow-xs transition-all hover:border-border hover:bg-muted"
                >
                  Filtreleri temizle
                </Link>
              }
              className="border-0 bg-transparent"
            />
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {discovery.jobs.map((job) => (
              <article
                key={job.id}
                className="flex h-full flex-col rounded-lg border border-border/70 bg-card p-5 shadow-card"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-slate-50 dark:bg-slate-800/50 text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {job.companyInitial || <Building2 className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {job.company.companyName}
                      </p>
                      {job.company.sector ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {job.company.sector}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  {job.englishModuleEnabled ? (
                    <Badge variant="info" shape="pill" size="sm">
                      İngilizce değerlendirme
                    </Badge>
                  ) : null}
                </div>

                <div className="mt-4">
                  <Link
                    href={job.publicJobPath}
                    className="text-xl font-semibold tracking-tight text-foreground hover:text-accent"
                  >
                    {job.jobTitle}
                  </Link>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <MetaChip icon={BriefcaseBusiness} value={job.roleFamily} />
                    <MetaChip value={job.seniority} />
                    <MetaChip icon={MapPin} value={job.location} />
                    <MetaChip value={job.workModel} />
                    <MetaChip value={job.salaryRange} />
                  </div>
                </div>

                <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
                  {job.summary || "Bu rol için role özel değerlendirme ile başvuru alınır."}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {job.skillPreview.map((skill) => (
                    <Badge key={skill} variant="outline" size="sm">
                      {skill}
                    </Badge>
                  ))}
                  {job.remainingSkillCount > 0 ? (
                    <Badge variant="muted" size="sm">
                      +{job.remainingSkillCount} daha
                    </Badge>
                  ) : null}
                </div>

                <div className="mt-4 grid gap-2 rounded-lg border border-border bg-slate-50/70 dark:bg-slate-800/50 p-3 text-sm text-slate-700 dark:text-slate-300 sm:grid-cols-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-4 w-4 text-muted-foreground" />
                    {job.candidateTimeLimit}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Code2 className="h-4 w-4 text-muted-foreground" />
                    {job.scenarioType}
                  </span>
                  {job.englishModuleEnabled ? (
                    <span className="inline-flex items-center gap-1.5 sm:col-span-2">
                      <Languages className="h-4 w-4 text-muted-foreground" />
                      Kısa İngilizce değerlendirme
                    </span>
                  ) : null}
                </div>

                <div className="mt-5 flex flex-col gap-2 pt-1 sm:mt-auto sm:flex-row">
                  <Link
                    href={job.publicJobPath}
                    className="inline-flex h-10 flex-1 items-center justify-center rounded-md border border-input bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-all hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    İlanı incele
                  </Link>
                  <Link
                    href={job.publicApplyPath}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background shadow-sm transition-colors hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    Başvur
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value: string;
  options: string[];
}) {
  return (
    <label>
      <span className="sr-only">{label}</span>
      <Select name={name} defaultValue={value} disabled={options.length === 0}>
        <option value="">{label}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </Select>
    </label>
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
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-border bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300"
      )}
    >
      {Icon ? <Icon className="h-3.5 w-3.5 text-muted-foreground" /> : null}
      {value}
    </span>
  );
}
