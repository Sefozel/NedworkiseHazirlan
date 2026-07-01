import type { ScenarioWorkPackV1 } from "@/lib/scenario-work-pack";
import {
  extractWorkActivity,
  inferForbiddenDomainTerms,
  normalizeWorkSampleText,
  type WorkActivityExtraction,
} from "@/lib/work-sample/work-activity-extractor";

export const DOMAIN_LEAKAGE_GUARD_VERSION =
  "domain-leakage-guard-v1" as const;

export type DomainLeakageGuardResult = {
  version: typeof DOMAIN_LEAKAGE_GUARD_VERSION;
  ok: boolean;
  blockingIssues: string[];
  warnings: string[];
  matchedForbiddenTerms: string[];
};

export function checkDomainLeakage(input: {
  extraction: WorkActivityExtraction;
  text: string;
}): DomainLeakageGuardResult {
  const normalized = normalizeWorkSampleText(input.text);
  const terms = inferForbiddenDomainTerms(
    input.extraction.roleFamily,
    input.extraction.sector,
    input.extraction.subSector
  );
  const matched = terms.filter((term) => matchesTerm(normalized, term));
  const blocking = matched.filter((term) =>
    isBlockingTerm(term, input.extraction)
  );
  const warnings = matched
    .filter((term) => !blocking.includes(term))
    .map((term) => `Potential role/sector noise: ${term}`);
  return {
    version: DOMAIN_LEAKAGE_GUARD_VERSION,
    ok: blocking.length === 0,
    blockingIssues: blocking.map(
      (term) =>
        `Forbidden domain term "${term}" appears for ${input.extraction.roleFamily} in ${input.extraction.sector}/${input.extraction.subSector}.`
    ),
    warnings,
    matchedForbiddenTerms: matched,
  };
}

export function checkScenarioWorkPackDomainLeakage(
  pack: ScenarioWorkPackV1
): DomainLeakageGuardResult {
  const extraction = extractWorkActivity({
    jobAnalysisId: pack.caseId,
    selectedScenarioId: pack.caseId,
    generationKey: pack.packHash,
    roleFamily: pack.roleCapabilityProfile.primaryFamilyId,
    scenarioType: pack.scenarioFormat,
    jobTitle: pack.roleCapabilityProfile.specializations.join(" "),
    problemContext: pack.candidateBrief.problem,
    candidateTask: pack.candidateBrief.task,
    companyContext: pack.publicFacts.join(" "),
    reportedProblems: pack.candidateVisibleNotes,
    seniority: "",
    measuredSkillAreas: pack.roleCapabilityProfile.capabilityIds,
    testedSkills: [],
    supportingSkills: [],
  });
  return checkDomainLeakage({
    extraction,
    text: candidateVisibleWorkPackText(pack),
  });
}

export function candidateVisibleWorkPackText(pack: ScenarioWorkPackV1) {
  return [
    pack.title,
    pack.description,
    pack.candidateBrief.problem,
    pack.candidateBrief.task,
    ...pack.candidateBrief.expectedDeliverables,
    ...pack.candidateVisibleNotes,
    ...pack.artifacts.flatMap((artifact) => [
      artifact.title,
      artifact.description,
      JSON.stringify(artifact.content),
    ]),
    ...pack.answerSections.flatMap((section) => [
      section.title,
      section.prompt,
      ...section.expectedResponseParts,
    ]),
    ...pack.ownershipPrompts.flatMap((prompt) => [
      prompt.title,
      prompt.prompt,
      prompt.evidenceHint,
    ]),
  ].join(" ");
}

function matchesTerm(normalizedText: string, rawTerm: string) {
  const term = normalizeWorkSampleText(rawTerm);
  if (!term) return false;
  if (/^[a-z0-9_]+$/.test(term) && term.includes("_")) {
    return normalizedText.includes(term);
  }
  if (/^[a-z0-9]+$/.test(term) && term.length <= 4) {
    return new RegExp(`\\b${escapeRegex(term)}\\b`, "i").test(normalizedText);
  }
  return normalizedText.includes(term);
}

function isBlockingTerm(term: string, extraction: WorkActivityExtraction) {
  const normalized = normalizeWorkSampleText(term);
  if (
    extraction.sector === "Telecommunications" &&
    /Geospatial/i.test(extraction.subSector)
  ) {
    return /iban|otp|para transferi|alici hesap|gonderen hesap|kart yonetimi|denizbank|transfer flow|\/api\/transfer-flow|api_transfer_flow|transferflowsummary|negatif yakit|yuksek tuketim|yakit|fuel_liters|liters_per_100|km_total|vehicle_id|arac filtresi|arac ve durum|dusuk km|sifir km|filo|surus|depo/.test(
      normalized
    );
  }
  if (
    extraction.roleFamily === "UX_UI_DESIGN" &&
    extraction.sector === "Finance" &&
    extraction.subSector === "Digital Banking"
  ) {
    return /km_total|distance_km|fuel_liters|liters_per_100_km|vehicle_id|route_id|fleet|truck|driver|mazot|yakit/.test(
      normalized
    );
  }
  if (extraction.roleFamily === "UX_UI_DESIGN" || extraction.roleFamily === "PRODUCT_MANAGEMENT") {
    return /backend logs|db query|api latency|monitoring|incident triage|runbook/.test(normalized);
  }
  if (extraction.roleFamily === "AI_EVALUATION") {
    return /backend log|db query|monitoring|hidden evaluator|correct answer key/.test(normalized);
  }
  return false;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
