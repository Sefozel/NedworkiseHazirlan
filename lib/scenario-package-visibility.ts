type ScenarioPackageVisibilityInput = {
  scenarioDataPackSource?: string | null;
  scenarioDataPackGenerationMetadata?: {
    source?: string | null;
    fallbackReason?: string | null;
    generationStatus?: string | null;
    validationReport?: {
      ok?: boolean | null;
    } | null;
  } | null;
};

export type ScenarioPackageBlockReason =
  | "fallback_package"
  | "generation_failed"
  | "validation_failed";

export function getScenarioPackageVisibilityBlockReason(
  scenarioPackage: ScenarioPackageVisibilityInput
): ScenarioPackageBlockReason | null {
  const metadata = scenarioPackage.scenarioDataPackGenerationMetadata;
  if (
    scenarioPackage.scenarioDataPackSource === "DETERMINISTIC_FALLBACK" ||
    metadata?.source === "DETERMINISTIC_FALLBACK" ||
    Boolean(metadata?.fallbackReason)
  ) {
    return "fallback_package";
  }
  if (metadata?.generationStatus === "FAILED") {
    return "generation_failed";
  }
  if (metadata?.validationReport?.ok === false) {
    return "validation_failed";
  }
  return null;
}

export function isScenarioPackageCandidateVisible(
  scenarioPackage: ScenarioPackageVisibilityInput
) {
  return getScenarioPackageVisibilityBlockReason(scenarioPackage) === null;
}
