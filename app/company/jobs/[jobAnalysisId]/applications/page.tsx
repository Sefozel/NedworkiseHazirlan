import Link from "next/link";
import { ArrowRight, Search, ShieldCheck, Users } from "lucide-react";
import { CompanyShell } from "@/components/company/company-shell";
import { JobWorkspaceHeader } from "@/components/company/jobs/job-workspace-header";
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
import { getCompanyJobApplicationsWorkspace } from "@/lib/company-jobs-db";
import { RAISED_SURFACE } from "@/components/site/visual-language";
import { cn } from "@/lib/utils";
import { CONFIDENCE_LABEL, CONFIDENCE_RING, SEGMENT_RING } from "@/lib/segments";
import type {
  CandidateApplication,
  EvaluationSegment,
  EvidenceConfidence,
} from "@/types";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

type DecisionFilter = "all" | "interview" | "verification" | "low-fit";
type SortMode = "newest" | "highest-fit" | "lowest-fit";

export default async function CompanyJobApplicationsPage({
  params,
  searchParams,
}: {
  params: { jobAnalysisId: string };
  searchParams?: {
    decision?: string;
    evidence?: string;
    sort?: string;
    q?: string;
  };
}) {
  const { companyProfileId } = await requireCompanyUser(
    `/company/jobs/${params.jobAnalysisId}/applications`
  );
  const workspace = await getCompanyJobApplicationsWorkspace(params.jobAnalysisId, {
    companyProfileId,
  });
  if (!workspace) notFound();

  const filterState = normalizeFilters(searchParams);
  const stats = summarizeApplications(workspace.applications);
  const filteredApplications = filterAndSortApplications(
    workspace.applications,
    filterState
  );

  return (
    <CompanyShell
      breadcrumbs={[
        { label: "Pano", href: "/company" },
        { label: "İlanlarım", href: "/company/jobs" },
        { label: workspace.job.jobTitle, href: `/company/jobs/${workspace.job.id}` },
        { label: "Başvurular" },
      ]}
    >
      <JobWorkspaceHeader job={workspace.job} activeTab="applications" />

      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <ApplicationKpi
            href={filterHref(workspace.job.id, filterState, { decision: "all" })}
            label="Toplam başvuru"
            value={stats.total}
            active={filterState.decision === "all"}
          />
          <ApplicationKpi
            href={filterHref(workspace.job.id, filterState, {
              decision: "interview",
            })}
            label="Görüşmeye değer"
            value={stats.interview}
            active={filterState.decision === "interview"}
            tone="success"
          />
          <ApplicationKpi
            href={filterHref(workspace.job.id, filterState, {
              decision: "verification",
            })}
            label="Ek kanıt gerekli"
            value={stats.verification}
            active={filterState.decision === "verification"}
            tone="warning"
          />
          <ApplicationKpi
            href={filterHref(workspace.job.id, filterState, {
              decision: "low-fit",
            })}
            label="Düşük uyum"
            value={stats.lowFit}
            active={filterState.decision === "low-fit"}
            tone="danger"
          />
        </div>

        <Card className="rounded-card border-border/80">
          <CardContent className="p-4">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div className="flex flex-wrap gap-2">
                {decisionFilters.map((item) => (
                  <Link
                    key={item.value}
                    href={filterHref(workspace.job.id, filterState, {
                      decision: item.value,
                    })}
                    aria-current={
                      filterState.decision === item.value ? "page" : undefined
                    }
                    className={cn(
                      "inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      filterState.decision === item.value
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {item.label} {decisionCount(item.value, stats)}
                  </Link>
                ))}
              </div>

              <form
                action={`/company/jobs/${workspace.job.id}/applications`}
                className="grid gap-2 md:grid-cols-[minmax(180px,1fr)_150px_160px_auto]"
              >
                <label className="relative block">
                  <span className="sr-only">Aday ara</span>
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    name="q"
                    defaultValue={filterState.q}
                    placeholder="Aday ara"
                    className="h-9 w-full rounded-md border border-input bg-card pl-8 pr-3 text-sm outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-ring"
                  />
                </label>
                <input type="hidden" name="decision" value={filterState.decision} />
                <select
                  name="evidence"
                  defaultValue={filterState.evidence}
                  className="h-9 rounded-md border border-input bg-card px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-ring"
                  aria-label="Kanıt güveni"
                >
                  <option value="">Kanıt güveni</option>
                  <option value="HIGH">Yüksek</option>
                  <option value="MEDIUM">Orta</option>
                  <option value="LOW">Düşük</option>
                </select>
                <select
                  name="sort"
                  defaultValue={filterState.sort}
                  className="h-9 rounded-md border border-input bg-card px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-ring"
                  aria-label="Sıralama"
                >
                  <option value="newest">En yeni başvuru</option>
                  <option value="highest-fit">En yüksek uyum</option>
                  <option value="lowest-fit">En düşük uyum</option>
                </select>
                <Button type="submit" size="sm">
                  Uygula
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden rounded-card border-border/80">
          <CardHeader>
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="text-h8">Aday başvuruları</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Karar, uyum ve kanıt güvenine göre adayları karşılaştırın.
                </p>
              </div>
              <Badge variant="outline">{filteredApplications.length} sonuç</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {workspace.applications.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={Users}
                  title="Henüz başvuru yok"
                  description={
                    workspace.job.publicationStatus === "PUBLISHED"
                      ? "İlan adaylarla paylaşıldıktan sonra başvurular burada görünür."
                      : "Bu ilanda henüz başvuru bulunmuyor."
                  }
                  className="border-0 bg-transparent"
                />
              </div>
            ) : filteredApplications.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={ShieldCheck}
                  title="Bu filtrelerle eşleşen başvuru bulunamadı"
                  description="Arama veya filtreleri değiştirerek yeniden deneyin."
                  action={
                    <Link href={`/company/jobs/${workspace.job.id}/applications`}>
                      <Button variant="outline" size="sm">
                        Filtreleri temizle
                      </Button>
                    </Link>
                  }
                  className="border-0 bg-transparent"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-b3">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-y border-border bg-muted/60 text-left text-tiny-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      <th className="px-4 py-3">Aday</th>
                      <th className="px-4 py-3">Başvuru</th>
                      <th className="px-4 py-3">Görüşme kararı</th>
                      <th className="px-4 py-3">Uyum</th>
                      <th className="px-4 py-3">Kanıt güveni</th>
                      <th className="px-4 py-3">Öne çıkan sinyaller</th>
                      <th className="px-4 py-3 text-right">Aksiyon</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApplications.map((application) => (
                      <ApplicationRow
                        key={application.id}
                        jobAnalysisId={workspace.job.id}
                        application={application}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </CompanyShell>
  );
}

const decisionFilters: Array<{ value: DecisionFilter; label: string }> = [
  { value: "all", label: "Tümü" },
  { value: "interview", label: "Görüşmeye değer" },
  { value: "verification", label: "Ek kanıt gerekli" },
  { value: "low-fit", label: "Düşük uyum" },
];

function ApplicationRow({
  jobAnalysisId,
  application,
}: {
  jobAnalysisId: string;
  application: CandidateApplication;
}) {
  const isEvaluated = application.status === "evaluated";
  const signals = buildSignalBadges(application);

  return (
    <tr className="border-b border-border/60 last:border-0 hover:bg-muted/30">
      <td className="min-w-[220px] px-4 py-4">
        <Link
          href={`/company/jobs/${jobAnalysisId}/applications/${application.id}`}
          className="font-medium text-foreground hover:text-accent"
        >
          {application.fullName}
        </Link>
        <div className="mt-1 text-xs text-muted-foreground">{application.email}</div>
        <div className="text-xs text-muted-foreground">{displayPhone(application)}</div>
      </td>
      <td className="px-4 py-4 text-xs text-muted-foreground">
        {formatDate(application.appliedAt)}
      </td>
      <td className="min-w-[180px] px-4 py-4">
        {isEvaluated ? (
          <DecisionBadge segment={application.evaluation.segment} />
        ) : (
          <Badge variant="muted">Değerlendirme bekliyor</Badge>
        )}
      </td>
      <td className="px-4 py-4">
        <span className="text-h7 text-foreground">
          {isEvaluated ? application.evaluation.overallFit : "—"}
        </span>
      </td>
      <td className="min-w-[140px] px-4 py-4">
        {isEvaluated ? (
          <ConfidencePill confidence={application.evaluation.evidenceConfidence} />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="min-w-[240px] px-4 py-4">
        <div className="flex flex-wrap gap-1.5">
          {signals.shown.map((signal) => (
            <Badge key={signal} variant="outline" size="sm">
              {signal}
            </Badge>
          ))}
          {signals.remaining > 0 ? (
            <Badge variant="muted" size="sm">
              +{signals.remaining}
            </Badge>
          ) : null}
          {!signals.shown.length ? (
            <span className="text-xs text-muted-foreground">—</span>
          ) : null}
        </div>
      </td>
      <td className="px-4 py-4 text-right">
        <Link
          href={`/company/jobs/${jobAnalysisId}/applications/${application.id}`}
          className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:border-accent/40 hover:bg-accent/5 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Raporu aç <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </td>
    </tr>
  );
}

function ApplicationKpi({
  href,
  label,
  value,
  active,
  tone,
}: {
  href: string;
  label: string;
  value: number;
  active: boolean;
  tone?: "success" | "warning" | "danger";
}) {
  const toneClass =
    tone === "success"
      ? "text-emerald-700 dark:text-emerald-300"
      : tone === "warning"
        ? "text-amber-700 dark:text-amber-300"
        : tone === "danger"
          ? "text-rose-700 dark:text-rose-300"
          : "text-foreground";

  return (
    <Link href={href}>
      <Card
        className={cn(
          "h-full rounded-xl border-transparent transition-all duration-300 motion-safe:hover:-translate-y-0.5 hover:shadow-card",
          RAISED_SURFACE,
          active && "ring-2 ring-primary/40"
        )}
      >
        <CardContent className="p-4">
          <p className="text-b4-medium text-muted-foreground">{label}</p>
          <p className={cn("mt-2 text-h5 tabular-nums", toneClass)}>{value}</p>
        </CardContent>
      </Card>
    </Link>
  );
}

function DecisionBadge({ segment }: { segment: EvaluationSegment }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-[150px] items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ring-1 ring-inset",
        SEGMENT_RING[segment]
      )}
    >
      <span className="font-semibold">{segment}</span>
      <span>{decisionLabel(segment)}</span>
    </span>
  );
}

function ConfidencePill({ confidence }: { confidence: EvidenceConfidence }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ring-1 ring-inset",
        CONFIDENCE_RING[confidence]
      )}
    >
      {CONFIDENCE_LABEL[confidence]}
    </span>
  );
}

function normalizeFilters(searchParams?: {
  decision?: string;
  evidence?: string;
  sort?: string;
  q?: string;
}) {
  const decision = decisionFilters.some((item) => item.value === searchParams?.decision)
    ? (searchParams?.decision as DecisionFilter)
    : "all";
  const evidence =
    searchParams?.evidence === "HIGH" ||
    searchParams?.evidence === "MEDIUM" ||
    searchParams?.evidence === "LOW"
      ? searchParams.evidence
      : "";
  const sort =
    searchParams?.sort === "highest-fit" || searchParams?.sort === "lowest-fit"
      ? searchParams.sort
      : "newest";

  return {
    decision,
    evidence,
    sort: sort as SortMode,
    q: searchParams?.q?.trim() ?? "",
  };
}

function filterAndSortApplications(
  applications: CandidateApplication[],
  filters: ReturnType<typeof normalizeFilters>
) {
  const query = filters.q.toLocaleLowerCase("tr-TR");
  const filtered = applications.filter((application) => {
    if (!matchesDecision(application, filters.decision)) return false;
    if (filters.evidence && application.evaluation.evidenceConfidence !== filters.evidence) {
      return false;
    }
    if (query) {
      const haystack = [
        application.fullName,
        application.email,
        application.phone,
        application.normalizedPhone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr-TR");
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sort === "highest-fit") {
      return b.evaluation.overallFit - a.evaluation.overallFit;
    }
    if (filters.sort === "lowest-fit") {
      return a.evaluation.overallFit - b.evaluation.overallFit;
    }
    return new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime();
  });
}

function summarizeApplications(applications: CandidateApplication[]) {
  return {
    total: applications.length,
    interview: applications.filter((item) => matchesDecision(item, "interview")).length,
    verification: applications.filter((item) => matchesDecision(item, "verification")).length,
    lowFit: applications.filter((item) => matchesDecision(item, "low-fit")).length,
  };
}

function matchesDecision(application: CandidateApplication, decision: DecisionFilter) {
  if (decision === "all") return true;
  if (application.status !== "evaluated") return false;
  if (decision === "interview") {
    return application.evaluation.segment === "A" || application.evaluation.segment === "B";
  }
  if (decision === "verification") {
    return (
      application.evaluation.miniVerificationRequired ||
      application.evaluation.evidenceConfidence === "LOW"
    );
  }
  return application.evaluation.segment === "D";
}

function buildSignalBadges(application: CandidateApplication) {
  const signals: string[] = [];
  if (application.status === "evaluated") {
    const technical = application.evaluation.scoreBreakdown.technicalScenarioScore;
    if (typeof technical === "number") signals.push(`Teknik ${technical}`);
    const english = application.evaluation.englishEvaluation;
    if (english?.enabled) signals.push(`İngilizce ${english.score}`);
    if (application.evaluation.miniVerificationRequired) {
      signals.push("Ek kanıt gerekli");
    }
  }
  if (application.githubProject.repoUrl || application.githubProject.note) {
    signals.push("GitHub/proje var");
  }

  return {
    shown: signals.slice(0, 3),
    remaining: Math.max(0, signals.length - 3),
  };
}

function filterHref(
  jobId: string,
  current: ReturnType<typeof normalizeFilters>,
  patch: Partial<ReturnType<typeof normalizeFilters>>
) {
  const next = { ...current, ...patch };
  const params = new URLSearchParams();
  if (next.decision && next.decision !== "all") params.set("decision", next.decision);
  if (next.evidence) params.set("evidence", next.evidence);
  if (next.sort && next.sort !== "newest") params.set("sort", next.sort);
  if (next.q) params.set("q", next.q);
  const query = params.toString();
  return `/company/jobs/${jobId}/applications${query ? `?${query}` : ""}`;
}

function decisionCount(
  decision: DecisionFilter,
  stats: ReturnType<typeof summarizeApplications>
) {
  if (decision === "interview") return stats.interview;
  if (decision === "verification") return stats.verification;
  if (decision === "low-fit") return stats.lowFit;
  return stats.total;
}

function decisionLabel(segment: EvaluationSegment) {
  if (segment === "A") return "Öncelikli aday";
  if (segment === "B") return "İncelemeye değer";
  if (segment === "C") return "Ek kanıt gerekli";
  return "Düşük uyum";
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function displayPhone(application: CandidateApplication) {
  return application.phone ?? application.normalizedPhone ?? "Telefon bilgisi yok";
}
