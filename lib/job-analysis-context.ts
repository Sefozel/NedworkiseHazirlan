import {
  jobAnalysisInputSchema,
  type JobAnalysisInput,
} from "@/lib/job-analysis";
import {
  isLegacyOtherSector,
  validateCustomSectorLabel,
} from "@/lib/job-sector-selection";

export type JobAnalysisSector = JobAnalysisInput["sector"];

export type SectorResolutionSource =
  | "user_selection"
  | "canonical_import"
  | "company_profile"
  | "fallback";

export type SectorResolution = {
  sector: JobAnalysisSector;
  source: SectorResolutionSource;
};

export function isValidJobAnalysisSector(
  value: unknown
): value is JobAnalysisSector {
  return (
    typeof value === "string" &&
    (isLegacyOtherSector(value) || validateCustomSectorLabel(value).ok)
  );
}

export function resolveJobAnalysisSector({
  inputSector,
  canonicalSector,
  companyProfileSector,
  fallbackSector = "Other",
}: {
  inputSector?: string | null;
  canonicalSector?: string | null;
  companyProfileSector?: string | null;
  fallbackSector?: JobAnalysisSector;
}): SectorResolution {
  if (isValidJobAnalysisSector(inputSector)) {
    return { sector: inputSector, source: "user_selection" };
  }

  if (isValidJobAnalysisSector(canonicalSector)) {
    return { sector: canonicalSector, source: "canonical_import" };
  }

  if (isValidJobAnalysisSector(companyProfileSector)) {
    return { sector: companyProfileSector, source: "company_profile" };
  }

  return { sector: fallbackSector, source: "fallback" };
}

export function buildScopedJobAnalysisInput({
  input,
  accountCompanyName,
  canUseImportedContext,
  companyProfileSector,
}: {
  input: JobAnalysisInput;
  accountCompanyName: string;
  canUseImportedContext: boolean;
  companyProfileSector?: string | null;
}): JobAnalysisInput {
  const requestedImportContext =
    canUseImportedContext &&
    input.importContext?.useImportedCompanyContext &&
    input.importContext.importedCompanyName;
  const resolvedSector = resolveJobAnalysisSector({
    inputSector: input.sector,
    canonicalSector: input.importContext?.canonicalSector,
    companyProfileSector,
  });

  const scopedInput = {
    ...input,
    companyName: requestedImportContext
      ? input.importContext?.importedCompanyName?.trim() || accountCompanyName
      : accountCompanyName,
    realBusinessProblems: appendScenarioFocusContext(
      input.realBusinessProblems,
      input.importContext?.scenarioFocus
    ),
    sector: resolvedSector.sector,
  };

  const parsed = jobAnalysisInputSchema.safeParse(scopedInput);
  if (!parsed.success) {
    throw new Error("Scoped job analysis validation failed");
  }

  return parsed.data;
}

function appendScenarioFocusContext(base: string, scenarioFocus?: string) {
  const focus = scenarioFocus?.trim();
  if (!focus || base.includes(focus)) return base;
  return `${base}\n\nFirma tarafından seçilen odak: ${focus}`.trim();
}
