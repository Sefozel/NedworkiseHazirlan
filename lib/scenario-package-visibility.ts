export const SCENARIO_PACKAGE_VISIBILITY_POLICY_VERSION =
  "scenario-package-visibility-policy-v1" as const;

// export: test/smoke script'leri ham (unknown metadata taşıyan) paket
// nesnelerini bu sözleşmeye daraltırken tipe ad ile başvurabilsin diye.
export type ScenarioPackageVisibilityInput = {
  scenarioDataPackSource?: string | null;
  scenarioDataPackGenerationMetadata?: {
    source?: string | null;
    fallbackReason?: string | null;
    generationStatus?: string | null;
    outcome?: string | null;
    candidatePublishable?: boolean | null;
    scenarioPackageReady?: boolean | null;
    validationReport?: {
      ok?: boolean | null;
    } | null;
  } | null;
};

export type ScenarioPackageBlockReason =
  | "fallback_package"
  | "generation_failed"
  | "validation_failed"
  | "candidate_boundary_closed";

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
  if (
    metadata?.candidatePublishable === false ||
    metadata?.scenarioPackageReady === false ||
    (metadata?.outcome != null &&
      metadata.outcome !== "VALID" &&
      metadata.outcome !== "REPAIRED")
  ) {
    return "candidate_boundary_closed";
  }
  return null;
}

export function isScenarioPackageCandidateVisible(
  scenarioPackage: ScenarioPackageVisibilityInput
) {
  return getScenarioPackageVisibilityBlockReason(scenarioPackage) === null;
}
