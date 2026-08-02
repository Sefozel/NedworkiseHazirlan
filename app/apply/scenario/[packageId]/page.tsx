import {
  DynamicScenarioApplication,
  ScenarioPackageUnavailableState,
} from "@/components/candidate/dynamic-scenario-application";
import {
  buildCandidateScenarioPackageDto,
  isCandidateScenarioPackageProjectionError,
} from "@/lib/candidate-scenario-package";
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

  try {
    const candidateScenarioPackage =
      buildCandidateScenarioPackageDto(scenarioPackage);

    return (
      <DynamicScenarioApplication scenarioPackage={candidateScenarioPackage} />
    );
  } catch (error) {
    if (!isCandidateScenarioPackageProjectionError(error)) throw error;
    return <ScenarioPackageUnavailableState />;
  }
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
