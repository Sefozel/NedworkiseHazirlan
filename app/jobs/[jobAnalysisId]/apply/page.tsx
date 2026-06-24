import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BriefcaseBusiness } from "lucide-react";
import { DynamicScenarioApplication } from "@/components/candidate/dynamic-scenario-application";
import { Badge } from "@/components/ui/badge";
import {
  buildCandidateApplyInitialProfile,
  type CandidateApplyInitialProfile,
} from "@/lib/candidate-apply-session";
import { buildCandidateSkillSelectionOptions } from "@/lib/candidate-skill-options";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { getPublicJobApplyState } from "@/lib/public-jobs";
import { getReadyScenarioPackageById } from "@/lib/scenario-packages-db";

export const dynamic = "force-dynamic";

export default async function PublicJobApplyPage({
  params,
}: {
  params: { jobAnalysisId: string };
}) {
  const applyState = await getPublicJobApplyState(params.jobAnalysisId);
  if (!applyState) notFound();
  if (applyState.state === "PAUSED") {
    return <ClosedJobState />;
  }

  const job = applyState.job;
  if (!job?.scenarioPackage) notFound();

  const scenarioPackage = await getReadyScenarioPackageById(job.scenarioPackage.id);
  if (!scenarioPackage) notFound();
  const session = await getSessionUser();
  const candidateSession =
    session?.user.role === "CANDIDATE" ? session : null;
  const initialProfile = candidateSession
    ? buildCandidateApplyInitialProfile(candidateSession)
    : undefined;

  const { coreOptions, supportingOptions } = buildCandidateSkillSelectionOptions({
    scenarioPackageId: scenarioPackage.id,
    roleFamily: scenarioPackage.jobAnalysis.roleFamily,
    seniority: scenarioPackage.jobAnalysis.seniority,
    sector: scenarioPackage.jobAnalysis.sector,
    productType: scenarioPackage.jobAnalysis.productType,
    jobTitle: scenarioPackage.jobAnalysis.jobTitle,
    scenarioTitle: scenarioPackage.title,
    scenarioType: scenarioPackage.scenarioType,
    testedSkills: scenarioPackage.testedSkillsJson,
    supportingSkills: scenarioPackage.supportingSkillsJson,
  });

  return (
    <div className="app-canvas min-h-screen">
      <header className="border-b border-border bg-card/85">
        <div className="container flex min-h-16 flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href="/jobs"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Açık ilanlara dön
            </Link>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant="outline" shape="pill" className="gap-1.5">
                <BriefcaseBusiness className="h-3.5 w-3.5" />
                {scenarioPackage.jobAnalysis.companyName}
              </Badge>
              <span className="text-sm font-medium text-foreground">
                {scenarioPackage.jobAnalysis.jobTitle}
              </span>
              <span className="text-sm text-muted-foreground">
                {scenarioPackage.jobAnalysis.roleFamily} ·{" "}
                {scenarioPackage.jobAnalysis.seniority}
              </span>
            </div>
          </div>
          <HeaderAccountLink session={session} />
        </div>
      </header>
      <main className="container py-6">
        <DynamicScenarioApplication
          scenarioPackage={{
            ...scenarioPackage,
            testedSkillsJson: [],
            supportingSkillsJson: [],
            measuredSkillAreasJson: [],
            companyEvidenceJson: {},
            candidateCoreSkillOptionsJson: coreOptions,
            candidateSupportingSkillOptionsJson: supportingOptions,
          }}
          initialProfile={initialProfile}
        />
      </main>
    </div>
  );
}

function HeaderAccountLink({ session }: { session: SessionUser | null }) {
  if (session?.user.role === "CANDIDATE") {
    return (
      <Link
        href="/candidate"
        className="text-sm font-medium text-foreground hover:underline"
      >
        {session.user.name?.trim() || "Aday paneli"}
      </Link>
    );
  }

  return (
    <Link
      href="/auth/login"
      className="text-sm text-muted-foreground hover:text-foreground"
    >
      Aday hesabına giriş
    </Link>
  );
}


function ClosedJobState() {
  return (
    <div className="app-canvas flex min-h-screen items-center justify-center px-4">
      <div className="max-w-lg rounded-lg border border-border bg-card p-8 text-center shadow-xs">
        <h1 className="text-xl font-semibold text-foreground">
          Bu ilan şu anda yeni başvuru kabul etmiyor.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          İlan tekrar açılırsa bu bağlantı üzerinden başvurabilirsiniz.
        </p>
      </div>
    </div>
  );
}
