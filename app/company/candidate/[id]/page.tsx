import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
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
  getCandidates,
  getScenarioTemplate,
  requireCandidateById,
} from "@/lib/candidates-db";
import { assertCompanyScope, requireCompanyUser } from "@/lib/auth/guards";
import { generateHumanReportFromCandidateWithAi } from "@/lib/neda-human-report/ai-narrative/generator";
import { sortByOverallFitDesc } from "@/lib/report";

export const dynamic = "force-dynamic";

export default async function CompanyCandidateReportPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { view?: string };
}) {
  const { companyProfileId } = await requireCompanyUser(
    `/company/candidate/${params.id}`
  );
  const c = await requireCandidateById(params.id);
  assertCompanyScope(c.companyProfileId, companyProfileId);
  const scenarioTemplate = await getScenarioTemplate();
  const companyCandidates = (await getCandidates()).filter(
    (candidate) => candidate.companyProfileId === companyProfileId
  );
  const evaluatedRank =
    sortByOverallFitDesc(companyCandidates)
      .filter((candidate) => candidate.status === "evaluated")
      .findIndex((candidate) => candidate.id === c.id) + 1 || undefined;

  if (c.status !== "evaluated") {
    return (
      <CompanyShell
        breadcrumbs={[
          { label: "Pano", href: "/company" },
          { label: c.fullName },
        ]}
      >
        <LegacyReportLinks candidateId={c.id} jobAnalysisId={c.jobAnalysisId} />

        <Card className="rounded-card border-border/80">
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  {c.fullName}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {c.experienceLevel} · {c.email}
                </p>
              </div>
              <Badge variant="secondary">Henüz değerlendirme yapılmadı.</Badge>
            </div>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Adayın başvuru kanıtları kaydedildi. Admin manuel değerlendirme
              oluşturduktan sonra bu sayfa tam rapora dönüşür.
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
        { label: c.fullName },
      ]}
    >
      <LegacyReportLinks candidateId={c.id} jobAnalysisId={c.jobAnalysisId} />

      {reportRedesignEnabled ? (
        <div className="print-container">
          <CandidateReportRedesign
            candidate={c}
            scenarioTemplate={scenarioTemplate}
            humanReport={humanReport}
            viewMode={searchParams?.view === "technical" ? "technical" : "summary"}
            reportBaseHref={`/company/candidate/${params.id}`}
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
            <TechnicalScenarioAnalysisSection
              candidate={c}
              evaluation={c.evaluation}
            />
            <AiUsageCompanySection evaluation={c.evaluation} />
            <RawEvidenceSection
              candidate={c}
              scenarioTemplate={scenarioTemplate}
            />
          </div>
        </div>
      )}

      <p className="print-card mt-8 border-t border-border pt-4 text-[11px] text-muted-foreground">
        Bu rapor adayın başvuru anındaki kanıtlarına dayanır.{" "}
        <span className="text-foreground">NEDA karar vermez,</span> karar
        vericilere açıklanabilir kanıt sunar.
      </p>
    </CompanyShell>
  );
}

function LegacyReportLinks({
  candidateId,
  jobAnalysisId,
}: {
  candidateId: string;
  jobAnalysisId?: string;
}) {
  return (
    <div className="no-print mb-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/company"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kısa listeye dön
        </Link>
        {jobAnalysisId ? (
          <Link
            href={`/company/jobs/${jobAnalysisId}/applications/${candidateId}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
          >
            Bu raporu ilan bağlamında görüntüle
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
