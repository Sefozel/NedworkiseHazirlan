import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Archive } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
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
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminApplicationReportContext } from "@/lib/admin/applications";
import { generateHumanReportFromCandidateWithAi } from "@/lib/neda-human-report/ai-narrative/generator";
import { formatShortDate } from "@/lib/report";
import type { CandidateApplication } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminApplicationReportPage({
  params,
  searchParams,
}: {
  params: { applicationId: string };
  searchParams?: { view?: string };
}) {
  await requireAdmin(`/admin/applications/${params.applicationId}`);
  const context = await getAdminApplicationReportContext(params.applicationId);
  const c = context.application;
  const scenarioTemplate = await getScenarioTemplate();

  if (!c) notFound();

  if (c.status !== "evaluated") {
    return (
      <AdminShell
        breadcrumbs={[
          { label: "Başvurular", href: "/admin/applications" },
          { label: c.fullName },
        ]}
      >
        <BackLink />
        <ContextHeader
          companyName={context.companyName}
          jobTitle={context.jobTitle}
          roleFamily={context.roleFamily}
          seniority={context.seniority}
          candidateName={c.fullName}
          email={c.email}
          phone={displayPhone(c)}
          appliedAt={c.appliedAt}
          archived={Boolean(c.archivedAt)}
        />
        <Card className="border-border/70">
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">{c.fullName}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {c.experienceLevel} · {c.email}
                  {` · ${displayPhone(c)}`}
                </p>
              </div>
              <Badge variant="secondary">Henüz değerlendirme yapılmadı</Badge>
            </div>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Bu başvuru {context.companyName} / {context.jobTitle} bağlamında
              kaydedildi. Admin manuel değerlendirme oluşturduktan sonra bu
              sayfa tam rapora dönüşür.
            </p>
          </CardContent>
        </Card>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <div className="space-y-6">
            <EvidenceSourcesSection candidate={c} />
          </div>
          <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
            <AdminEditLink id={c.id} />
          </div>
        </div>
      </AdminShell>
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
    <AdminShell
      breadcrumbs={[
        { label: "Başvurular", href: "/admin/applications" },
        { label: context.companyName },
        { label: c.fullName },
      ]}
    >
      <BackLink />
      <ContextHeader
        companyName={context.companyName}
        jobTitle={context.jobTitle}
        roleFamily={context.roleFamily}
        seniority={context.seniority}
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
            reportBaseHref={`/admin/applications/${params.applicationId}`}
            referenceDetailAudience="admin"
          />
          <div className="no-print mt-6 max-w-xl">
            <AdminEditLink id={c.id} />
          </div>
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
                  roleFamily: context.roleFamily,
                  sector: context.sector,
                  seniority: context.seniority,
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
              evaluatedRank={context.evaluatedRank}
            />
            <SkillAreaScoresCard candidate={c} evaluation={c.evaluation} />
            <TechnicalScenarioAnalysisSection candidate={c} evaluation={c.evaluation} />
            <AiUsageCompanySection evaluation={c.evaluation} />
            <RawEvidenceSection candidate={c} scenarioTemplate={scenarioTemplate} />
            <div className="no-print max-w-xl">
              <AdminEditLink id={c.id} />
            </div>
          </div>
        </div>
      )}

      <p className="print-card mt-8 border-t border-border pt-4 text-[11px] text-muted-foreground">
        Bu değerlendirme admin global görünümünde açılmıştır.{" "}
        <span className="text-foreground">NEDA karar vermez,</span> karar
        vericilere açıklanabilir kanıt sunar.
      </p>
    </AdminShell>
  );
}

function BackLink() {
  return (
    <div className="no-print mb-4">
      <Link
        href="/admin/applications"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Başvuru merkezine dön
      </Link>
    </div>
  );
}

function ContextHeader({
  companyName,
  jobTitle,
  roleFamily,
  seniority,
  candidateName,
  email,
  phone,
  appliedAt,
  archived,
}: {
  companyName: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  candidateName: string;
  email?: string;
  phone?: string;
  appliedAt?: string;
  archived: boolean;
}) {
  return (
    <div className="no-print mb-5 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Admin Global Aday Başvuru Raporu
          </p>
          <h1 className="mt-1 text-xl font-semibold text-foreground">
            {companyName} / {jobTitle} / {candidateName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Bu değerlendirme adayın bu ilana yaptığı başvuru için
            oluşturulmuştur. {roleFamily} · {seniority}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {email ?? "Email bilgisi yok"} · {phone ?? "Telefon bilgisi yok"} · Başvuru:{" "}
            {appliedAt ? formatShortDate(appliedAt) : "—"}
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

function AdminEditLink({ id }: { id: string }) {
  return (
    <Link
      href={`/admin/${id}`}
      className="group flex items-center justify-between rounded-lg border border-dashed border-border bg-card p-4 text-sm hover:border-foreground/40"
    >
      <span className="text-muted-foreground">Admin düzenleme görünümünü aç</span>
      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
    </Link>
  );
}

function displayPhone(application: CandidateApplication) {
  return application.phone ?? application.normalizedPhone ?? "Telefon bilgisi yok";
}
