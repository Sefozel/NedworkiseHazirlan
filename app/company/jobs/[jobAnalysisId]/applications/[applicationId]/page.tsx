import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Archive } from "lucide-react";
import { CompanyShell } from "@/components/company/company-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ReportHeader } from "@/components/company/report/report-header";
import { RecommendationSection } from "@/components/company/report/recommendation-section";
import { NedaCandidateCommentSection } from "@/components/company/report/neda-candidate-comment";
import {
  AiUsageCompanySection,
  SenioritySignalSection,
} from "@/components/company/report/seniority-signal";
import { RisksSection } from "@/components/company/report/risks-section";
import { InterviewSection } from "@/components/company/report/interview-section";
import { MiniVerificationSection } from "@/components/company/report/mini-verification";
import { SkillAreaScoresCard } from "@/components/company/report/skill-area-scores";
import { TechnicalScenarioAnalysisSection } from "@/components/company/report/technical-answer-summary";
import { HumanReportSection } from "@/components/company/report/human-report-section";
import { EnglishRoleFitSection } from "@/components/company/report/english-role-fit-section";
import { CandidateReportRedesign } from "@/components/company/report/candidate-report-redesign";
import {
  EvidenceSourcesSection,
  RawEvidenceSection,
} from "@/components/company/report/evidence-sources";
import {
  getAdminRubricDebugJsonByCandidateId,
  getScenarioTemplate,
} from "@/lib/candidates-db";
import { requireCompanyUser } from "@/lib/auth/guards";
import {
  getApplicationReportContext,
  getApplicationsForJob,
} from "@/lib/company-jobs-db";
import { generateHumanReportFromCandidateWithAi } from "@/lib/neda-human-report/ai-narrative/generator";
import { sortByOverallFitDesc } from "@/lib/report";
import type { CandidateApplication } from "@/types";

export const dynamic = "force-dynamic";

export default async function CompanyJobApplicationReportPage({
  params,
  searchParams,
}: {
  params: { jobAnalysisId: string; applicationId: string };
  searchParams?: { view?: string };
}) {
  const { companyProfileId } = await requireCompanyUser(
    `/company/jobs/${params.jobAnalysisId}/applications/${params.applicationId}`
  );
  const context = await getApplicationReportContext(
    params.jobAnalysisId,
    params.applicationId,
    { companyProfileId }
  );
  if (!context) notFound();

  const c = context.application;
  const job = context.job;
  const scenarioTemplate = await getScenarioTemplate();
  const jobApplications = await getApplicationsForJob(params.jobAnalysisId);
  const evaluatedRank =
    sortByOverallFitDesc(jobApplications)
      .filter((candidate) => candidate.status === "evaluated")
      .findIndex((candidate) => candidate.id === c.id) + 1 || undefined;

  if (c.status !== "evaluated") {
    return (
      <CompanyShell
        breadcrumbs={[
          { label: "Pano", href: "/company" },
          { label: "İlanlarım", href: "/company/jobs" },
          { label: job.jobTitle, href: `/company/jobs/${job.id}` },
          { label: c.fullName },
        ]}
      >
        <BackLink jobId={job.id} />
        <ContextHeader
          job={job}
          candidateName={c.fullName}
          email={c.email}
          phone={displayPhone(c)}
          appliedAt={c.appliedAt}
          archived={Boolean(c.archivedAt)}
        />
        <Card className="rounded-card border-border/80">
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">{c.fullName}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {c.experienceLevel} · {c.email} · {displayPhone(c)}
                </p>
              </div>
              <Badge variant="secondary">Henüz değerlendirme yapılmadı.</Badge>
            </div>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Bu başvuru {job.jobTitle} ilanı için kaydedildi. Admin manuel
              değerlendirme oluşturduktan sonra bu sayfa tam rapora dönüşür.
            </p>
          </CardContent>
        </Card>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <div className="space-y-6">
            <EvidenceSourcesSection candidate={c} />
          </div>
        </div>
      </CompanyShell>
    );
  }

  const humanReportEnabled =
    process.env.NEXT_PUBLIC_ENABLE_NEDA_HUMAN_REPORT !== "false";
  const rubricDebugJson = humanReportEnabled
    ? await getAdminRubricDebugJsonByCandidateId(c.id)
    : null;
  const humanReportResult = humanReportEnabled
    ? await generateHumanReportFromCandidateWithAi(c, rubricDebugJson)
    : null;
  const humanReport = humanReportResult?.report ?? null;
  const reportRedesignEnabled =
    process.env.NEXT_PUBLIC_ENABLE_NEDA_CANDIDATE_REPORT_REDESIGN === "true";

  return (
    <CompanyShell
      breadcrumbs={[
        { label: "Pano", href: "/company" },
        { label: "İlanlarım", href: "/company/jobs" },
        { label: job.jobTitle, href: `/company/jobs/${job.id}` },
        { label: c.fullName },
      ]}
    >
      <BackLink jobId={job.id} />
      <ContextHeader
        job={job}
        candidateName={c.fullName}
        email={c.email}
        phone={displayPhone(c)}
        appliedAt={c.appliedAt}
        archived={Boolean(c.archivedAt)}
      />

      {reportRedesignEnabled ? (
        <div className="print-container">
          <CandidateReportRedesign
            candidate={c}
            scenarioTemplate={scenarioTemplate}
            humanReport={humanReport}
            viewMode={searchParams?.view === "technical" ? "technical" : "summary"}
            reportBaseHref={`/company/jobs/${params.jobAnalysisId}/applications/${params.applicationId}`}
            referenceDetailAudience="company"
          />
        </div>
      ) : (
        <div className="print-report">
          <ReportHeader candidate={c} />

          <div className="mt-6 space-y-6 print-section">
            {humanReport && (
              <HumanReportSection
                report={humanReport}
                overallFit={c.evaluation.overallFit}
                context={{
                  roleFamily: c.scenarioPackage?.jobAnalysis?.roleFamily,
                  sector: c.scenarioPackage?.jobAnalysis?.sector,
                  seniority:
                    c.scenarioPackage?.jobAnalysis?.seniority ?? c.experienceLevel,
                }}
              />
            )}
            <NedaCandidateCommentSection candidate={c} evaluation={c.evaluation} />
            <SenioritySignalSection candidate={c} evaluation={c.evaluation} />
            <RecommendationSection evaluation={c.evaluation} />
            <RisksSection evaluation={c.evaluation} />
            <InterviewSection evaluation={c.evaluation} />
            <EnglishRoleFitSection candidate={c} />
            <MiniVerificationSection
              candidate={c}
              evaluation={c.evaluation}
              evaluatedRank={evaluatedRank}
            />
            <SkillAreaScoresCard candidate={c} evaluation={c.evaluation} />
            <TechnicalScenarioAnalysisSection candidate={c} evaluation={c.evaluation} />
            <AiUsageCompanySection evaluation={c.evaluation} />
            <RawEvidenceSection candidate={c} scenarioTemplate={scenarioTemplate} />
          </div>
        </div>
      )}

      <p className="print-card mt-8 border-t border-border pt-4 text-[11px] text-muted-foreground">
        Bu değerlendirme, adayın bu ilana yaptığı başvuru için oluşturulmuştur.{" "}
        <span className="text-foreground">NEDA karar vermez,</span> karar
        vericilere açıklanabilir kanıt sunar.
      </p>
    </CompanyShell>
  );
}

function BackLink({ jobId }: { jobId: string }) {
  return (
    <div className="no-print mb-4">
      <Link
        href={`/company/jobs/${jobId}/applications`}
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> İlan başvurularına dön
      </Link>
    </div>
  );
}

function ContextHeader({
  job,
  candidateName,
  archived,
  email,
  phone,
  appliedAt,
}: {
  job: { companyName: string; jobTitle: string; roleFamily: string; seniority: string };
  candidateName: string;
  archived: boolean;
  email?: string;
  phone?: string;
  appliedAt?: string;
}) {
  return (
    <div className="no-print mb-5 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
        <div>
          <p className="text-tiny-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Aday Başvuru Raporu
          </p>
          <h1 className="mt-1 text-xl font-semibold text-foreground">
            {job.companyName} / {job.jobTitle} / {candidateName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Bu değerlendirme, adayın bu ilana yaptığı başvuru için
            oluşturulmuştur. {job.roleFamily} · {job.seniority}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {email ?? "Email bilgisi yok"} · {phone ?? "Telefon bilgisi yok"} · Başvuru:{" "}
            {formatDate(appliedAt)}
          </p>
        </div>
        {archived ? (
          <Badge variant="warning" className="gap-1.5">
            <Archive className="h-3.5 w-3.5" />
            Bu başvuru arşivlenmiş
          </Badge>
        ) : (
          <Badge variant="outline">Aktif başvuru</Badge>
        )}
      </div>
    </div>
  );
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
