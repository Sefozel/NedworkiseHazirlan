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
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getPublicJobsDiscovery } from "@/lib/public-jobs";

export const dynamic = "force-dynamic";

/*
 * Aday tarafının giriş kapısı. Üç şey düzeltildi (2026-07-31):
 *
 *  1. **Marka.** Rozet "İşeHazır iş ilanları" diyordu — o marka hiyerarşisi
 *     kullanıcının kararıyla kalktı ([[app/page.tsx yorum bloğu]]).
 *  2. **Elle yazılmış butonlar.** `bg-foreground text-background` desenindeydi;
 *     bu, `primary` token'ı SİYAHKEN doğruydu. Artık primary Neda Indigo, o
 *     yüzden ana eylem markanın rengini alıyor. Hepsi `<Button asChild>`.
 *  3. **Ham palet.** Kart içi yüzeyler ham `slate` çiftleriyle yazılmıştı
 *     (açık ton + `dark:` karşılığı, elle eşlenmiş). Token'a çevrildi:
 *     aynı görünüm, ama tema ile birlikte hareket eden tek bir değer.
 */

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
    <div data-density="reading" className="app-canvas min-h-screen">
      <SiteHeader />
      <main className="container py-8 sm:py-10">
        <section className="mb-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
          <div>
            <Badge variant="outline" shape="pill" className="gap-1.5">
              <BriefcaseBusiness className="h-3.5 w-3.5" />
              NEDA ile değerlendirilen açık roller
            </Badge>
            <h1 className="mt-4 max-w-3xl font-display text-h3 tracking-tight text-foreground">
              Sana uygun rolü keşfet
            </h1>
            <p className="mt-3 max-w-2xl text-b2 text-muted-foreground">
              Rolü, çalışma koşullarını ve değerlendirme adımlarını baştan gör.
              Sana uygun ilana giriş yapmadan başvur.
            </p>
          </div>
          <Card className="rounded-card border-border/80 p-5">
            <p className="text-h6 tabular-nums text-foreground">
              {discovery.resultCount}
            </p>
            <p className="mt-0.5 text-b3-medium text-foreground">açık rol</p>
            <p className="mt-2 text-b4 text-muted-foreground">
              Başvurunu giriş yapmadan başlatabilirsin.
            </p>
          </Card>
        </section>

        <Card className="mb-6 rounded-card border-border/80">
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
              <Button type="submit" className="gap-2">
                <SlidersHorizontal className="h-4 w-4" />
                Filtrele
              </Button>
            </form>
            {hasActiveFilters ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-b3">
                <span className="text-muted-foreground">
                  {discovery.resultCount} rol bu filtrelerle eşleşiyor.
                </span>
                <Link
                  href="/jobs"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Filtreleri temizle
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {discovery.allJobs.length === 0 ? (
          <Card className="rounded-card border-border/80">
            <EmptyState
              icon={BriefcaseBusiness}
              title="Şu anda açık ilan bulunmuyor"
              description="Yeni roller yayınlandığında burada görüntülenecek."
              className="border-0 bg-transparent"
            />
          </Card>
        ) : discovery.jobs.length === 0 ? (
          <Card className="rounded-card border-border/80">
            <EmptyState
              icon={Search}
              title="Bu filtrelerle eşleşen ilan bulunamadı"
              description="Arama terimini veya filtreleri değiştirerek tekrar deneyebilirsin."
              action={
                <Button asChild variant="outline">
                  <Link href="/jobs">Filtreleri temizle</Link>
                </Button>
              }
              className="border-0 bg-transparent"
            />
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {discovery.jobs.map((job, index) => (
              // Stagger yalnız ilk ekranda anlamlı; `index % 4` ile gecikme
              // sıfırlanıyor, yoksa 40. kart yarım saniye geç geliyor.
              <Reveal key={job.id} delay={0.05 * (index % 4)}>
                <article className="flex h-full flex-col rounded-card border border-border/80 bg-card p-5 shadow-card transition-all duration-300 motion-safe:hover:-translate-y-0.5 hover:shadow-elevated">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-b3-semibold text-foreground">
                        {job.companyInitial || <Building2 className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-b3-medium text-foreground">
                          {job.company.companyName}
                        </p>
                        {job.company.sector ? (
                          <p className="mt-0.5 text-b4 text-muted-foreground">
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
                      className="font-display text-h6 tracking-tight text-foreground transition-colors hover:text-primary"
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

                  <p className="mt-4 line-clamp-3 text-b3 text-muted-foreground">
                    {job.summary ||
                      "Bu rol için role özel değerlendirme ile başvuru alınır."}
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

                  <div className="mt-4 grid gap-2 rounded-lg border border-border bg-muted/60 p-3 text-b3 text-foreground sm:grid-cols-2">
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
                    <Button asChild variant="outline" className="flex-1">
                      <Link href={job.publicJobPath}>İlanı incele</Link>
                    </Button>
                    <Button asChild className="flex-1 gap-2">
                      <Link href={job.publicApplyPath}>
                        Başvur
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                </article>
              </Reveal>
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
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-1 text-b4-medium text-foreground">
      {Icon ? <Icon className="h-3.5 w-3.5 text-muted-foreground" /> : null}
      {value}
    </span>
  );
}
