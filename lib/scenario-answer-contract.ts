export const SCENARIO_ANSWER_FREE_TEXT_MIN_CHARACTERS = 30;
export const SCENARIO_ANSWER_STRUCTURED_PART_MIN_CHARACTERS = 2;

export type ScenarioAnswerContractSection = {
  id: string;
  title: string;
  responseMode: string;
  expectedResponseParts: ReadonlyArray<string>;
  required?: boolean;
};

export type ScenarioAnswerSubmission = {
  answerSectionId: string;
  label?: string;
  value?: string;
  parts?: Readonly<Record<string, string>>;
};

export type EffectiveAnswerSectionPolicy<
  TSection extends ScenarioAnswerContractSection = ScenarioAnswerContractSection,
> = {
  section: TSection;
  sectionId: string;
  effectiveRequired: boolean;
  requiredSource: "explicit" | "legacy_no_required_sections";
};

export type EffectiveRequiredSectionResolution<
  TSection extends ScenarioAnswerContractSection = ScenarioAnswerContractSection,
> = {
  sections: Array<EffectiveAnswerSectionPolicy<TSection>>;
  requiredSections: Array<EffectiveAnswerSectionPolicy<TSection>>;
  hasExplicitRequiredSections: boolean;
  valid: boolean;
  contractErrors: string[];
  duplicateSectionIds: string[];
};

export type ScenarioAnswerValidationResult = {
  hasContent: boolean;
  complete: boolean;
  requirementSatisfied: boolean;
  missingPartIds: string[];
  errors: string[];
};

export type ScenarioSubmissionReadiness = {
  ready: boolean;
  contractValid: boolean;
  contractErrors: string[];
  requiredSectionCount: number;
  completedRequiredSectionCount: number;
  missingSectionIds: string[];
  incompleteSectionIds: string[];
  unknownSectionIds: string[];
  duplicateSectionIds: string[];
  duplicateCanonicalSectionIds: string[];
  sectionResults: Array<{
    sectionId: string;
    effectiveRequired: boolean;
    validation: ScenarioAnswerValidationResult;
  }>;
};

export type CanonicalScenarioAnswer = {
  answerSectionId: string;
  label: string;
  value: string;
  parts?: Record<string, string>;
};

type ScenarioAnswerPartDefinition = {
  id: string;
  label: string;
};

export function resolveEffectiveRequiredSections<
  TSection extends ScenarioAnswerContractSection,
>(
  sections: ReadonlyArray<TSection>
): EffectiveRequiredSectionResolution<TSection> {
  const hasExplicitRequiredSections = sections.some(
    (section) => section.required === true
  );
  const requiredSource = hasExplicitRequiredSections
    ? ("explicit" as const)
    : ("legacy_no_required_sections" as const);
  const duplicateSectionIds = duplicates(
    sections.map((section) => section.id.trim()).filter(Boolean)
  );
  const contractErrors: string[] = [];

  if (sections.length === 0) {
    contractErrors.push("SCENARIO_ANSWER_SECTIONS_EMPTY");
  }
  if (sections.some((section) => !section.id.trim())) {
    contractErrors.push("SCENARIO_ANSWER_SECTION_ID_EMPTY");
  }
  if (duplicateSectionIds.length > 0) {
    contractErrors.push("SCENARIO_ANSWER_SECTION_ID_DUPLICATE");
  }

  const resolvedSections = sections.map((section) => ({
    section,
    sectionId: section.id.trim(),
    effectiveRequired: hasExplicitRequiredSections
      ? section.required === true
      : true,
    requiredSource,
  }));

  return {
    sections: resolvedSections,
    requiredSections: resolvedSections.filter(
      (section) => section.effectiveRequired
    ),
    hasExplicitRequiredSections,
    valid: contractErrors.length === 0,
    contractErrors,
    duplicateSectionIds,
  };
}

export function hasScenarioAnswerContent(
  answer?: Pick<ScenarioAnswerSubmission, "value" | "parts"> | null
) {
  if (typeof answer?.value === "string" && answer.value.trim().length > 0) {
    return true;
  }
  return Object.values(answer?.parts ?? {}).some(
    (part) => typeof part === "string" && part.trim().length > 0
  );
}

export function isScenarioAnswerSingleTextMode(responseMode: string) {
  return responseMode === "text" || responseMode === "structured_text";
}

export function scenarioAnswerPartId(value: string, index: number) {
  const trimmed = String(value).trim();
  if (/^[A-Za-z][A-Za-z0-9_-]*$/.test(trimmed)) return trimmed;
  return (
    trimmed
      .toLocaleLowerCase("tr-TR")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ı/g, "i")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || `part_${index + 1}`
  );
}

export function scenarioAnswerPartDefinitions(
  section: Pick<ScenarioAnswerContractSection, "expectedResponseParts">
): ScenarioAnswerPartDefinition[] {
  const seenLabels = new Set<string>();
  return section.expectedResponseParts
    .map((part) => String(part).trim())
    .filter((part) => {
      const key = part.toLocaleLowerCase("tr-TR");
      if (!key || seenLabels.has(key)) return false;
      seenLabels.add(key);
      return true;
    })
    .map((label, index) => ({
      id: scenarioAnswerPartId(label, index),
      label,
    }));
}

export function validateScenarioAnswerSection(
  section: ScenarioAnswerContractSection,
  answer?: ScenarioAnswerSubmission | null,
  options: { effectiveRequired?: boolean } = {}
): ScenarioAnswerValidationResult {
  const effectiveRequired =
    options.effectiveRequired ?? section.required === true;
  const hasContent = hasScenarioAnswerContent(answer);
  const missingPartIds: string[] = [];
  const errors: string[] = [];
  let complete = false;

  if (isScenarioAnswerSingleTextMode(section.responseMode)) {
    const value = answer?.value?.trim() ?? "";
    complete = value.length >= SCENARIO_ANSWER_FREE_TEXT_MIN_CHARACTERS;
    if (hasContent && !complete) {
      errors.push("SCENARIO_ANSWER_TEXT_TOO_SHORT");
    }
  } else {
    const definitions = scenarioAnswerPartDefinitions(section);
    const duplicatePartIds = duplicates(
      definitions.map((definition) => definition.id)
    );
    if (definitions.length === 0) {
      errors.push("SCENARIO_ANSWER_PARTS_EMPTY");
    }
    if (duplicatePartIds.length > 0) {
      errors.push("SCENARIO_ANSWER_PART_ID_DUPLICATE");
    }
    for (const definition of definitions) {
      const value = answer?.parts?.[definition.id]?.trim() ?? "";
      if (value.length < SCENARIO_ANSWER_STRUCTURED_PART_MIN_CHARACTERS) {
        missingPartIds.push(definition.id);
      }
    }
    complete =
      hasContent &&
      definitions.length > 0 &&
      duplicatePartIds.length === 0 &&
      missingPartIds.length === 0;
    if (hasContent && !complete && missingPartIds.length > 0) {
      errors.push("SCENARIO_ANSWER_REQUIRED_PART_MISSING");
    }
  }

  if (!hasContent && effectiveRequired) {
    errors.push("SCENARIO_REQUIRED_ANSWER_MISSING");
  }

  return {
    hasContent,
    complete,
    requirementSatisfied: !effectiveRequired || complete,
    missingPartIds: unique(missingPartIds),
    errors: unique(errors),
  };
}

export function evaluateScenarioSubmissionReadiness(
  sections: ReadonlyArray<ScenarioAnswerContractSection>,
  answers: ReadonlyArray<ScenarioAnswerSubmission>
): ScenarioSubmissionReadiness {
  const policy = resolveEffectiveRequiredSections(sections);
  const submittedIds = answers.map((answer) => answer.answerSectionId.trim());
  const duplicateSectionIds = duplicates(submittedIds.filter(Boolean));
  const canonicalIds = new Set(policy.sections.map((item) => item.sectionId));
  const unknownSectionIds = unique(
    submittedIds.filter((sectionId) => !sectionId || !canonicalIds.has(sectionId))
  );
  const answerBySectionId = new Map<string, ScenarioAnswerSubmission>();

  for (const answer of answers) {
    const sectionId = answer.answerSectionId.trim();
    if (!answerBySectionId.has(sectionId)) {
      answerBySectionId.set(sectionId, answer);
    }
  }

  const missingSectionIds: string[] = [];
  const incompleteSectionIds: string[] = [];
  const sectionResults: ScenarioSubmissionReadiness["sectionResults"] = [];
  let completedRequiredSectionCount = 0;

  for (const item of policy.sections) {
    const answer = answerBySectionId.get(item.sectionId);
    const validation = validateScenarioAnswerSection(item.section, answer, {
      effectiveRequired: item.effectiveRequired,
    });
    sectionResults.push({
      sectionId: item.sectionId,
      effectiveRequired: item.effectiveRequired,
      validation,
    });

    if (item.effectiveRequired && !validation.hasContent) {
      missingSectionIds.push(item.sectionId);
    } else if (
      item.effectiveRequired &&
      validation.hasContent &&
      !validation.complete
    ) {
      incompleteSectionIds.push(item.sectionId);
    }
    if (item.effectiveRequired && validation.complete) {
      completedRequiredSectionCount += 1;
    }
  }

  const result = {
    contractValid: policy.valid,
    contractErrors: policy.contractErrors,
    requiredSectionCount: policy.requiredSections.length,
    completedRequiredSectionCount,
    missingSectionIds: unique(missingSectionIds),
    incompleteSectionIds: unique(incompleteSectionIds),
    unknownSectionIds,
    duplicateSectionIds,
    duplicateCanonicalSectionIds: policy.duplicateSectionIds,
    sectionResults,
  };

  return {
    ...result,
    ready:
      result.contractValid &&
      result.requiredSectionCount > 0 &&
      result.missingSectionIds.length === 0 &&
      result.incompleteSectionIds.length === 0 &&
      result.unknownSectionIds.length === 0 &&
      result.duplicateSectionIds.length === 0,
  };
}

export function canonicalizeScenarioAnswer(
  section: ScenarioAnswerContractSection,
  answer: ScenarioAnswerSubmission
): CanonicalScenarioAnswer {
  if (isScenarioAnswerSingleTextMode(section.responseMode)) {
    return {
      answerSectionId: section.id.trim(),
      label: section.title.trim(),
      value: answer.value?.trim() ?? "",
    };
  }

  const definitions = scenarioAnswerPartDefinitions(section);
  const parts = Object.fromEntries(
    definitions.map((definition) => [
      definition.id,
      answer.parts?.[definition.id]?.trim() ?? "",
    ])
  );
  const value = definitions
    .map((definition) => {
      const partValue = parts[definition.id];
      return partValue ? `### ${definition.label}\n${partValue}` : "";
    })
    .filter(Boolean)
    .join("\n\n");

  return {
    answerSectionId: section.id.trim(),
    label: section.title.trim(),
    value,
    parts,
  };
}

function duplicates(values: ReadonlyArray<string>) {
  const seen = new Set<string>();
  const duplicateValues = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) duplicateValues.add(value);
    seen.add(value);
  }
  return Array.from(duplicateValues);
}

function unique(values: ReadonlyArray<string>) {
  return Array.from(new Set(values));
}
