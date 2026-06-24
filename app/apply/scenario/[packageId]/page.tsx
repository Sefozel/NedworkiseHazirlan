import { DynamicScenarioApplication } from "@/components/candidate/dynamic-scenario-application";
import { buildCandidateSkillSelectionOptions } from "@/lib/candidate-skill-options";
import { normalizeJobPublicationStatus } from "@/lib/job-publication";
import { getReadyScenarioPackageById } from "@/lib/scenario-packages-db";

export const dynamic = "force-dynamic";

export default async function DynamicScenarioApplyPage({
  params,
}: {
  params: { packageId: string };
}) {
  const scenarioPackage = await getReadyScenarioPackageById(params.packageId);

  if (!scenarioPackage) {
    return <DynamicApplyState title="Başvuru paketi bulunamadı." />;
  }

  const publicationStatus = normalizeJobPublicationStatus(
    scenarioPackage.jobAnalysis.publicationStatus
  );

  if (publicationStatus === "PAUSED") {
    return (
      <DynamicApplyState title="Bu ilan şu anda yeni başvuru kabul etmiyor." />
    );
  }

  if (scenarioPackage.status !== "PUBLISHED" || publicationStatus !== "PUBLISHED") {
    return (
      <DynamicApplyState title="Bu ilan henüz aday başvurusu için açık değil." />
    );
  }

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
    />
  );
}

function DynamicApplyState({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-2xl rounded-lg border border-border bg-card p-8 text-center">
      <h1 className="text-xl font-semibold text-foreground">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Lütfen size iletilen başvuru bağlantısını kontrol edin.
      </p>
    </div>
  );
}
