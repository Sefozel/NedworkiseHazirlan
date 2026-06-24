import { createHash } from "node:crypto";
import {
  ANALYSIS_DEPTHS,
  CANDIDATE_TIME_LIMITS,
  EVALUATION_PRIORITIES,
  ROLE_FAMILIES,
  SCENARIO_PREFERENCES,
  SECTORS,
  SENIORITIES,
  SKILL_ATLAS_AREAS,
  type JobAnalysisInput,
  type JobAnalysisOutput,
  type ScenarioBrief,
} from "@/lib/job-analysis";
import {
  buildEvidenceCatalog,
  toModelEvidenceCatalog,
} from "@/lib/job-intelligence/evidence-catalog";
import type { JobIntelligenceInput } from "@/lib/job-intelligence/types";
import type { JobIntelligenceSnapshotOutput } from "@/lib/job-intelligence/schema";

export type AnalysisFieldStatus = "explicit" | "inferred" | "missing" | "conflicting";
export type FieldConfidence = "HIGH" | "MEDIUM" | "LOW" | "MISSING";

export type EvidenceReference = {
  sourceSpanId: string;
  quote: string;
};

export type AnalysisField<T> = {
  value: T | null;
  status: AnalysisFieldStatus;
  confidence: number;
  evidence: EvidenceReference[];
  requiresCompanyApproval: boolean;
};

export type ExtractedField<T> = {
  value: T | null;
  confidence: FieldConfidence;
  sourceSnippet?: string | null;
  reason?: string;
  needsHumanReview: boolean;
};

export type AnalysisSkill = {
  label: string;
  requirement:
    | "required"
    | "supporting"
    | "preferred"
    | "company_context"
    | "alternative"
    | "awareness"
    | "willingness";
  confidence: number;
  evidence: EvidenceReference[];
  requiresCompanyApproval: boolean;
};

export type AlternativeSkillGroup = {
  label: string;
  alternatives: string[];
  requirement: "alternative" | "at_least_one" | "willingness";
  confidence: number;
  evidence: EvidenceReference[];
};

export type ClarificationQuestion = {
  question: string;
  reason: string;
  targetField: string;
  priority: "critical" | "useful";
};

export type AiJobAnalysisDraft = {
  schemaVersion: "ai-job-analysis-v1";
  analysisRunId: string;
  model: string;
  generatedAt: string;
  sourceHash: string;
  rawOpenAiSnapshot: JobIntelligenceSnapshotOutput;
  companyContext: {
    postingCompanyName: AnalysisField<string>;
    sector: AnalysisField<string>;
    productType: AnalysisField<string>;
    targetUsers: AnalysisField<string[]>;
    companyDescription: AnalysisField<string>;
    cultureSignals: AnalysisField<string[]>;
  };
  employment: {
    jobType: AnalysisField<string>;
    contractType: AnalysisField<string>;
    location: AnalysisField<string>;
    workModel: AnalysisField<string>;
    compensation: {
      minimum: number | null;
      maximum: number | null;
      currency: string | null;
      period: string | null;
      grossOrNet: "gross" | "net" | "unknown";
      status: AnalysisFieldStatus;
      confidence: number;
      evidence: EvidenceReference[];
    };
  };
  role: {
    title: AnalysisField<string>;
    roleFamily: AnalysisField<string>;
    specialization: AnalysisField<string>;
    seniority: AnalysisField<string>;
    summary: AnalysisField<string>;
    successExpectation: AnalysisField<string>;
    primaryResponsibilities: AnalysisField<string[]>;
    firstMonthActivities: AnalysisField<string[]>;
  };
  skills: {
    core: AnalysisSkill[];
    supporting: AnalysisSkill[];
    preferred: AnalysisSkill[];
    companyStackContext: AnalysisSkill[];
    alternativeGroups: AlternativeSkillGroup[];
  };
  languageRequirements: {
    englishRequired: AnalysisField<boolean>;
    usageAreas: AnalysisField<string[]>;
    suggestedModuleIntensity: AnalysisField<string>;
  };
  evaluationGuidance: {
    measurementAreas: AnalysisField<string[]>;
    recommendedApproach: AnalysisField<string>;
    technicalFocus: AnalysisField<string[]>;
    avoidAsPrimary: AnalysisField<string[]>;
    recommendedScenarioTypes: AnalysisField<string[]>;
  };
  clarificationQuestions: ClarificationQuestion[];
  readiness: "ready" | "draft_allowed" | "blocked";
};

export type AiJobPostImportAnalysis = {
  source: "openai_job_intelligence";
  aiDraft: AiJobAnalysisDraft;
  company: {
    name: ExtractedField<string>;
    sector: ExtractedField<string>;
    servedIndustries: ExtractedField<string[]>;
    productContext: ExtractedField<string>;
    companyDescription: ExtractedField<string>;
    cultureSignals: ExtractedField<string[]>;
  };
  role: {
    title: ExtractedField<string>;
    family: ExtractedField<string>;
    specialization: ExtractedField<string>;
    seniority: ExtractedField<string>;
    summary: ExtractedField<string>;
    successExpectation: ExtractedField<string>;
  };
  responsibilities: ExtractedField<string[]>;
  requiredQualifications: ExtractedField<string[]>;
  preferredQualifications: ExtractedField<string[]>;
  technologies: ExtractedField<string[]>;
  technologyGroups: {
    primaryTechnologies: ExtractedField<string[]>;
    supportingTools: ExtractedField<string[]>;
    adjacentTechnologies: ExtractedField<string[]>;
    preferredTechnologies: ExtractedField<string[]>;
  };
  language: {
    englishRequired: ExtractedField<boolean>;
    englishUseCases: ExtractedField<string[]>;
    recommendedIntensity: ExtractedField<string>;
  };
  practical: {
    location: ExtractedField<string>;
    workModel: ExtractedField<string>;
    salaryRange: ExtractedField<string>;
    employmentType: ExtractedField<string>;
    contractType: ExtractedField<string>;
    startDate: ExtractedField<string>;
    onCallOrShift: ExtractedField<string>;
  };
  nedaSuggestions: {
    measuredAreas: ExtractedField<string[]>;
    scenarioDomains: ExtractedField<string[]>;
    scenarioTypes: ExtractedField<string[]>;
    interviewFocus: ExtractedField<string[]>;
  };
  nedaSuggestionEvidence: {
    measuredAreas: Array<{ label: string; sourceSnippet?: string | null; reason: string; confidence: FieldConfidence }>;
    scenarioDomains: Array<{ label: string; sourceSnippet?: string | null; reason: string; confidence: FieldConfidence }>;
    scenarioTypes: Array<{ label: string; sourceSnippet?: string | null; reason: string; confidence: FieldConfidence }>;
    interviewFocus: Array<{ label: string; sourceSnippet?: string | null; reason: string; confidence: FieldConfidence }>;
  };
  warnings: {
    missingFields: string[];
    reviewFields: string[];
    seniorityWarnings: string[];
    roleComplexityWarnings: string[];
    scenarioWarnings: string[];
    companyMismatchWarnings: string[];
  };
  importContext: {
    rawJobPostHash: string;
    importVersion: number;
    accountCompanyName?: string;
    importedCompanyName?: string;
    originalSectorLabel?: string;
    canonicalSector?: (typeof SECTORS)[number];
    sectorMappingReason?: string;
    sectorMappingConfidence?: "HIGH" | "MEDIUM" | "LOW";
    companyNameMismatch: boolean;
    canUseImportedContextOverride: boolean;
    useImportedContextByDefault: boolean;
  };
  prefill: Partial<{
    companyName: string;
    sector: (typeof SECTORS)[number];
    productType: string;
    targetUsers: string;
    companyDescription: string;
    realBusinessProblems: string;
    jobTitle: string;
    roleFamily: (typeof ROLE_FAMILIES)[number];
    seniority: (typeof SENIORITIES)[number];
    jobPostText: string;
    firstMonthResponsibilities: string;
    successDefinition: string;
    techStackText: string;
    mustHaveSkillsText: string;
    niceToHaveSkillsText: string;
    criticalSkillAreas: (typeof SKILL_ATLAS_AREAS)[number][];
    evaluationPriorities: (typeof EVALUATION_PRIORITIES)[number][];
    analysisDepth: (typeof ANALYSIS_DEPTHS)[number];
    candidateTimeLimit: (typeof CANDIDATE_TIME_LIMITS)[number];
    scenarioPreference: (typeof SCENARIO_PREFERENCES)[number];
    wantsCustomScenario: boolean;
    customScenarioText: string;
    customScenarioGoal: string;
    englishModuleEnabled: boolean;
    englishModuleUseCases: string[];
    englishModuleIntensity: "SHORT" | "STANDARD" | "STRONG";
    englishScoreImpact: "REPORT_ONLY" | "OVERALL_5" | "OVERALL_10";
    voiceInterviewLanguageMode: "TURKISH" | "TURKISH_PLUS_ONE_ENGLISH" | "FULL_ENGLISH";
  }>;
};

type AccountCompanyContext = {
  name: string | null;
  sector: string | null;
  productType: string | null;
  targetUsers: string[];
  publicDescription: string | null;
};

export function buildJobIntelligenceInputFromRawText({
  rawJobPostText,
  accountCompanyContext,
}: {
  rawJobPostText: string;
  accountCompanyContext: AccountCompanyContext;
}): JobIntelligenceInput {
  const catalog = buildEvidenceCatalog(rawJobPostText);
  return {
    jobPosting: {
      rawText: rawJobPostText,
      sourceType: "pasted_text",
      evidenceCatalog: toModelEvidenceCatalog(catalog),
    },
    accountCompanyContext,
    analysisContext: {
      accountCompanyMayDifferFromPostingCompany: true,
      mode: "shadow",
    },
  };
}

export function buildAiJobAnalysisDraft({
  output,
  analysisRunId,
  model,
  generatedAt = new Date().toISOString(),
  sourceHash,
}: {
  output: JobIntelligenceSnapshotOutput;
  analysisRunId: string;
  model: string;
  generatedAt?: string;
  sourceHash: string;
}): AiJobAnalysisDraft {
  const primaryRole = output.roleFrame.primaryRole;
  const responsibilityLabels = output.roleFrame.primaryResponsibilities.map((item) => item.label);
  const focusAreas = output.scenarioGuidance.focusAreas;
  const formats = output.scenarioGuidance.recommendedFormats.map((item) => item.label || item.format);

  return {
    schemaVersion: "ai-job-analysis-v1",
    analysisRunId,
    model,
    generatedAt,
    sourceHash,
    rawOpenAiSnapshot: output,
    companyContext: {
      postingCompanyName: textField(output.company.postingCompanyName),
      sector: textField(output.company.sector),
      productType: textField(output.company.productType),
      targetUsers: listField(output.company.targetUsers),
      companyDescription: textField(output.company.companyDescription),
      cultureSignals: inferredList([], "missing"),
    },
    employment: {
      jobType: textField(output.employment.jobType),
      contractType: textField(output.employment.contractType),
      location: textField(output.employment.location),
      workModel: textField(output.employment.workModel),
      compensation: {
        minimum: output.employment.compensation.minimum,
        maximum: output.employment.compensation.maximum,
        currency: output.employment.compensation.currency,
        period: output.employment.compensation.period,
        grossOrNet: output.employment.compensation.grossOrNet,
        status: output.employment.compensation.status,
        confidence: output.employment.compensation.confidence,
        evidence: evidence(output.employment.compensation.evidence),
      },
    },
    role: {
      title: textField(output.roleFrame.explicitTitle.value ? output.roleFrame.explicitTitle : {
        value: primaryRole.displayLabel,
        status: "inferred",
        confidence: primaryRole.confidence,
        evidence: primaryRole.evidence,
        requiresCompanyApproval: true,
      }),
      roleFamily: {
        value: primaryRole.roleFamily,
        status: "inferred",
        confidence: primaryRole.confidence,
        evidence: evidence(primaryRole.evidence),
        requiresCompanyApproval: true,
      },
      specialization: {
        value: primaryRole.specialization,
        status: primaryRole.specialization ? "inferred" : "missing",
        confidence: primaryRole.confidence,
        evidence: evidence(primaryRole.evidence),
        requiresCompanyApproval: true,
      },
      seniority: {
        value: output.roleFrame.seniority.suggestedBand,
        status: output.roleFrame.seniority.suggestedBand === "unknown" ? "missing" : "inferred",
        confidence: output.roleFrame.seniority.confidence,
        evidence: evidence(output.roleFrame.seniority.evidence),
        requiresCompanyApproval: output.roleFrame.seniority.requiresCompanyApproval,
      },
      summary: {
        value: output.conciseSummary,
        status: "inferred",
        confidence: primaryRole.confidence,
        evidence: evidence(primaryRole.evidence),
        requiresCompanyApproval: true,
      },
      successExpectation: {
        value: focusAreas.length
          ? `Aday ${focusAreas.slice(0, 4).join(", ")} alanlarında kanıt temelli açıklama yapabilmelidir.`
          : output.conciseSummary,
        status: "inferred",
        confidence: 0.72,
        evidence: evidence(output.roleFrame.primaryResponsibilities.flatMap((item) => item.evidence).slice(0, 3)),
        requiresCompanyApproval: true,
      },
      primaryResponsibilities: listAnalysisField(responsibilityLabels, output.roleFrame.primaryResponsibilities.flatMap((item) => item.evidence)),
      firstMonthActivities: listAnalysisField(responsibilityLabels.slice(0, 6), output.roleFrame.primaryResponsibilities.flatMap((item) => item.evidence)),
    },
    skills: {
      core: output.skills.core.map((skill) => mapSkill(skill, "required")),
      supporting: output.skills.supporting.map((skill) => mapSkill(skill, "supporting")),
      preferred: output.skills.preferred.map((skill) => mapSkill(skill, "preferred")),
      companyStackContext: output.skills.notAssessmentCritical.map((skill) => mapSkill(skill, "company_context")),
      alternativeGroups: output.skills.alternativeGroups.map((group) => ({
        label: group.label,
        alternatives: group.alternatives,
        requirement: group.requirementType,
        confidence: group.confidence,
        evidence: evidence(group.evidence),
      })),
    },
    languageRequirements: {
      englishRequired: inferredBoolean(false),
      usageAreas: inferredList([], "missing"),
      suggestedModuleIntensity: inferredText("SHORT", "missing"),
    },
    evaluationGuidance: {
      measurementAreas: listAnalysisField(measurementAreasFromDraft(output), output.roleFrame.primaryResponsibilities.flatMap((item) => item.evidence)),
      recommendedApproach: inferredText(formats[0] ?? "Kanıt temelli teknik değerlendirme", "inferred"),
      technicalFocus: listAnalysisField(focusAreas, output.roleFrame.primaryResponsibilities.flatMap((item) => item.evidence)),
      avoidAsPrimary: listAnalysisField(output.scenarioGuidance.avoidAreas, []),
      recommendedScenarioTypes: listAnalysisField(formats, []),
    },
    clarificationQuestions: output.clarificationQuestions.map((item) => ({
      question: item.question,
      reason: item.reason,
      targetField: item.targetField,
      priority: item.priority,
    })),
    readiness: output.readiness,
  };
}

export function aiDraftToImportAnalysis({
  draft,
  accountCompanyName,
  canUseImportedContextOverride,
}: {
  draft: AiJobAnalysisDraft;
  accountCompanyName?: string | null;
  canUseImportedContextOverride: boolean;
}): AiJobPostImportAnalysis {
  const sector = canonicalSector(draft.companyContext.sector.value, draft.companyContext.productType.value, draft.companyContext.companyDescription.value);
  const companyName = draft.companyContext.postingCompanyName.value ?? "";
  const roleFamily = uiRoleFamily(draft.role.roleFamily.value, draft.role.title.value, draft.role.specialization.value);
  const seniority = uiSeniority(draft.role.seniority.value);
  const coreSkillLabels = draft.skills.core.map((skill) => skill.label);
  const supportSkillLabels = draft.skills.supporting.map((skill) => skill.label);
  const preferredSkillLabels = draft.skills.preferred.map((skill) => skill.label);
  const companyStackLabels = draft.skills.companyStackContext.map((skill) => skill.label);
  const responsibilities = draft.role.primaryResponsibilities.value ?? [];
  const focusAreas = draft.evaluationGuidance.technicalFocus.value ?? [];
  const measuredAreas = measurementAreasFromLabels([...focusAreas, ...coreSkillLabels]);
  const scenarioPreference = scenarioPreferenceFromDraft(draft);

  return {
    source: "openai_job_intelligence",
    aiDraft: draft,
    company: {
      name: toExtracted(draft.companyContext.postingCompanyName),
      sector: toExtracted(draft.companyContext.sector),
      servedIndustries: toExtracted(draft.companyContext.targetUsers),
      productContext: toExtracted(draft.companyContext.productType),
      companyDescription: toExtracted(draft.companyContext.companyDescription),
      cultureSignals: toExtracted(draft.companyContext.cultureSignals),
    },
    role: {
      title: toExtracted(draft.role.title),
      family: toExtracted({ ...draft.role.roleFamily, value: roleFamily }),
      specialization: toExtracted(draft.role.specialization),
      seniority: toExtracted({ ...draft.role.seniority, value: seniority }),
      summary: toExtracted(draft.role.summary),
      successExpectation: toExtracted(draft.role.successExpectation),
    },
    responsibilities: toExtracted(draft.role.primaryResponsibilities),
    requiredQualifications: fieldFromList(coreSkillLabels, "inferred", draft.skills.core.flatMap((skill) => skill.evidence)),
    preferredQualifications: fieldFromList(preferredSkillLabels, "inferred", draft.skills.preferred.flatMap((skill) => skill.evidence)),
    technologies: fieldFromList([...coreSkillLabels, ...supportSkillLabels, ...preferredSkillLabels, ...companyStackLabels], "inferred", []),
    technologyGroups: {
      primaryTechnologies: fieldFromList(coreSkillLabels, "inferred", []),
      supportingTools: fieldFromList(supportSkillLabels, "inferred", []),
      adjacentTechnologies: fieldFromList(companyStackLabels, "inferred", []),
      preferredTechnologies: fieldFromList(preferredSkillLabels, "inferred", []),
    },
    language: {
      englishRequired: toExtracted(draft.languageRequirements.englishRequired),
      englishUseCases: toExtracted(draft.languageRequirements.usageAreas),
      recommendedIntensity: toExtracted(draft.languageRequirements.suggestedModuleIntensity),
    },
    practical: {
      location: toExtracted(draft.employment.location),
      workModel: toExtracted(draft.employment.workModel),
      salaryRange: {
        value: salaryRangeText(draft),
        confidence: confidenceLabel(draft.employment.compensation.confidence, draft.employment.compensation.status),
        sourceSnippet: draft.employment.compensation.evidence[0]?.quote ?? null,
        needsHumanReview: draft.employment.compensation.status !== "explicit",
      },
      employmentType: toExtracted(draft.employment.jobType),
      contractType: toExtracted(draft.employment.contractType),
      startDate: emptyExtracted<string>(null),
      onCallOrShift: emptyExtracted<string>(null),
    },
    nedaSuggestions: {
      measuredAreas: fieldFromList(measuredAreas, "inferred", []),
      scenarioDomains: fieldFromList(focusAreas, "inferred", []),
      scenarioTypes: fieldFromList(draft.evaluationGuidance.recommendedScenarioTypes.value ?? [], "inferred", []),
      interviewFocus: fieldFromList(focusAreas, "inferred", []),
    },
    nedaSuggestionEvidence: {
      measuredAreas: measuredAreas.map((label) => ({ label, reason: "OpenAI draft measurement area.", confidence: "MEDIUM" })),
      scenarioDomains: focusAreas.map((label) => ({ label, reason: "OpenAI draft technical focus.", confidence: "MEDIUM" })),
      scenarioTypes: (draft.evaluationGuidance.recommendedScenarioTypes.value ?? []).map((label) => ({ label, reason: "OpenAI draft scenario type.", confidence: "MEDIUM" })),
      interviewFocus: focusAreas.map((label) => ({ label, reason: "OpenAI draft interview focus.", confidence: "MEDIUM" })),
    },
    warnings: {
      missingFields: missingFields(draft),
      reviewFields: reviewFields(draft),
      seniorityWarnings: draft.role.seniority.status === "missing" ? ["Kıdem firma tarafından netleştirilmeli."] : [],
      roleComplexityWarnings: [],
      scenarioWarnings: draft.readiness === "blocked" ? ["Senaryo için kritik bilgiler eksik."] : [],
      companyMismatchWarnings:
        accountCompanyName && companyName && normalize(accountCompanyName) !== normalize(companyName)
          ? [`İlan şirketi ${companyName}; hesap şirketi ${accountCompanyName}. Firma bağlamı ayrı tutuldu.`]
          : [],
    },
    importContext: {
      rawJobPostHash: draft.sourceHash,
      importVersion: 100,
      accountCompanyName: accountCompanyName ?? undefined,
      importedCompanyName: companyName || undefined,
      originalSectorLabel: draft.companyContext.sector.value ?? undefined,
      canonicalSector: sector,
      sectorMappingReason: "OpenAI draft sector mapped to existing NEDA sector option.",
      sectorMappingConfidence: nonMissingConfidenceLabel(
        draft.companyContext.sector.confidence,
        draft.companyContext.sector.status
      ),
      companyNameMismatch:
        Boolean(accountCompanyName && companyName && normalize(accountCompanyName) !== normalize(companyName)),
      canUseImportedContextOverride,
      useImportedContextByDefault:
        Boolean(canUseImportedContextOverride && accountCompanyName && companyName && normalize(accountCompanyName) !== normalize(companyName)),
    },
    prefill: {
      companyName,
      sector,
      productType: draft.companyContext.productType.value ?? "",
      targetUsers: (draft.companyContext.targetUsers.value ?? []).join(", "),
      companyDescription: draft.companyContext.companyDescription.value ?? "",
      realBusinessProblems: focusAreas.map((item) => `- ${item}`).join("\n"),
      jobTitle: draft.role.title.value ?? "",
      roleFamily,
      seniority,
      jobPostText: draft.role.summary.value ?? "",
      firstMonthResponsibilities: responsibilities.map((item) => `- ${item}`).join("\n"),
      successDefinition: draft.role.successExpectation.value ?? "",
      techStackText: [...coreSkillLabels, ...supportSkillLabels, ...preferredSkillLabels].join(", "),
      mustHaveSkillsText: coreSkillLabels.join(", "),
      niceToHaveSkillsText: [...supportSkillLabels, ...preferredSkillLabels].join(", "),
      criticalSkillAreas: measuredAreas,
      evaluationPriorities: evaluationPrioritiesFromDraft(draft),
      analysisDepth: "Dengeli Analiz",
      candidateTimeLimit: seniority === "Intern" || seniority === "Junior" ? "12 dakika" : "20 dakika",
      scenarioPreference,
      wantsCustomScenario: false,
      customScenarioText: "",
      customScenarioGoal: "",
      englishModuleEnabled: false,
      englishModuleUseCases: [],
      englishModuleIntensity: "SHORT",
      englishScoreImpact: "REPORT_ONLY",
      voiceInterviewLanguageMode: "TURKISH",
    },
  };
}

export function buildAiFirstJobAnalysisOutput(input: JobAnalysisInput): {
  analysisOutput: JobAnalysisOutput;
  scenarioBrief: ScenarioBrief;
} {
  const draft = parseAiDraft(input.aiJobAnalysisDraft);
  const focus = draft?.evaluationGuidance.technicalFocus.value ?? splitLines(input.realBusinessProblems);
  const avoid = draft?.evaluationGuidance.avoidAsPrimary.value ?? [];
  const scenarioTypes = draft?.evaluationGuidance.recommendedScenarioTypes.value ?? [input.scenarioPreference];
  const core = input.mustHaveSkills;
  const supporting = input.niceToHaveSkills;
  const businessProblems = splitLines(input.realBusinessProblems).length
    ? splitLines(input.realBusinessProblems)
    : focus;
  const analysisOutput: JobAnalysisOutput = {
    companyContextSummary: [
      input.companyName,
      input.sector,
      input.productType,
      input.targetUsers,
    ].filter(Boolean).join(" · "),
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    criticalSkillAtlasAreas: input.criticalSkillAreas,
    recommendedDuration: input.candidateTimeLimit,
    businessProblems,
    testedSkillRecommendations: core,
    supportingSkillRecommendations: supporting,
    recommendedScenarioType: scenarioTypes[0] ?? input.scenarioPreference,
    scenarioBriefText:
      draft?.evaluationGuidance.recommendedApproach.value ??
      `${input.jobTitle} rolü için ${focus.slice(0, 4).join(", ")} alanlarını ölçen kanıt temelli değerlendirme önerilir.`,
    customScenarioIncluded: input.wantsCustomScenario,
    customScenarioNote: input.customScenarioText || undefined,
  };
  const scenarioBrief: ScenarioBrief = {
    companyName: input.companyName,
    sector: input.sector,
    productType: input.productType,
    targetUsers: input.targetUsers,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    jobTitle: input.jobTitle,
    candidateTimeLimit: input.candidateTimeLimit,
    scenarioPreference: input.scenarioPreference,
    recommendedScenarioType: scenarioTypes[0] ?? input.scenarioPreference,
    scenarioContext: analysisOutput.scenarioBriefText,
    problemContext: businessProblems,
    measuredSkillAreas: input.criticalSkillAreas,
    testedSkills: core,
    supportingSkills: supporting,
    expectedSignals: input.evaluationPriorities,
    followUpDirections: input.criticalSkillAreas,
    successDefinition: input.successDefinition,
    practicalHiringInfo: input.practicalHiringInfo,
    aiJobAnalysisDraft: draft ? {
      analysisRunId: draft.analysisRunId,
      schemaVersion: draft.schemaVersion,
      role: draft.role.title.value,
      roleFamily: draft.role.roleFamily.value,
      seniority: draft.role.seniority.value,
      focus,
      avoidAsPrimary: avoid,
      readiness: draft.readiness,
    } : undefined,
  };
  return { analysisOutput, scenarioBrief };
}

export function parseAiDraft(value: unknown): AiJobAnalysisDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const draft = value as Partial<AiJobAnalysisDraft>;
  return draft.schemaVersion === "ai-job-analysis-v1" ? (draft as AiJobAnalysisDraft) : null;
}

function textField(field: {
  value: string | null;
  status: AnalysisFieldStatus;
  confidence: number;
  evidence: Array<{ sourceSpanId: string; quote: string }>;
  requiresCompanyApproval: boolean;
}): AnalysisField<string> {
  return {
    value: field.value,
    status: field.status,
    confidence: field.confidence,
    evidence: evidence(field.evidence),
    requiresCompanyApproval: field.requiresCompanyApproval,
  };
}

function listField(field: {
  values: string[];
  status: AnalysisFieldStatus;
  confidence: number;
  evidence: Array<{ sourceSpanId: string; quote: string }>;
  requiresCompanyApproval: boolean;
}): AnalysisField<string[]> {
  return {
    value: field.values,
    status: field.status,
    confidence: field.confidence,
    evidence: evidence(field.evidence),
    requiresCompanyApproval: field.requiresCompanyApproval,
  };
}

function listAnalysisField(values: string[], sourceEvidence: Array<{ sourceSpanId: string; quote: string }>): AnalysisField<string[]> {
  return {
    value: values,
    status: values.length ? "inferred" : "missing",
    confidence: values.length ? 0.72 : 0,
    evidence: evidence(sourceEvidence).slice(0, 3),
    requiresCompanyApproval: true,
  };
}

function mapSkill(
  skill: JobIntelligenceSnapshotOutput["skills"]["core"][number],
  fallbackRequirement: AnalysisSkill["requirement"]
): AnalysisSkill {
  return {
    label: skill.displayLabel,
    requirement: requirementFromSkill(skill.requirementType, fallbackRequirement),
    confidence: skill.confidence,
    evidence: evidence(skill.evidence),
    requiresCompanyApproval: skill.requiresCompanyApproval,
  };
}

function requirementFromSkill(
  value: string,
  fallback: AnalysisSkill["requirement"]
): AnalysisSkill["requirement"] {
  if (value === "preferred") return "preferred";
  if (value === "awareness") return "awareness";
  if (value === "willingness") return "willingness";
  if (value === "alternative" || value === "at_least_one") return "alternative";
  if (value === "mentioned") return fallback;
  return fallback;
}

function evidence(items: Array<{ sourceSpanId: string; quote: string }>): EvidenceReference[] {
  return items.map((item) => ({ sourceSpanId: item.sourceSpanId, quote: item.quote }));
}

function inferredText(value: string, status: AnalysisFieldStatus): AnalysisField<string> {
  return { value, status, confidence: status === "missing" ? 0 : 0.65, evidence: [], requiresCompanyApproval: true };
}

function inferredBoolean(value: boolean): AnalysisField<boolean> {
  return { value, status: "missing", confidence: 0, evidence: [], requiresCompanyApproval: true };
}

function inferredList(value: string[], status: AnalysisFieldStatus): AnalysisField<string[]> {
  return { value, status, confidence: value.length ? 0.65 : 0, evidence: [], requiresCompanyApproval: true };
}

function toExtracted<T>(field: AnalysisField<T>): ExtractedField<T> {
  return {
    value: field.value,
    confidence: confidenceLabel(field.confidence, field.status),
    sourceSnippet: field.evidence[0]?.quote ?? null,
    reason: field.status === "missing" ? "OpenAI draft marked this field missing." : "OpenAI Job Intelligence draft.",
    needsHumanReview: field.requiresCompanyApproval || field.status !== "explicit" || field.confidence < 0.75,
  };
}

function fieldFromList(
  values: string[],
  status: AnalysisFieldStatus,
  sourceEvidence: EvidenceReference[]
): ExtractedField<string[]> {
  return toExtracted({
    value: values,
    status,
    confidence: values.length ? 0.72 : 0,
    evidence: sourceEvidence,
    requiresCompanyApproval: true,
  });
}

function emptyExtracted<T>(value: T | null): ExtractedField<T> {
  return { value, confidence: "MISSING", sourceSnippet: null, needsHumanReview: true };
}

function confidenceLabel(confidence: number, status: AnalysisFieldStatus): FieldConfidence {
  if (status === "missing") return "MISSING";
  if (confidence >= 0.8) return "HIGH";
  if (confidence >= 0.55) return "MEDIUM";
  return "LOW";
}

function nonMissingConfidenceLabel(
  confidence: number,
  status: AnalysisFieldStatus
): "HIGH" | "MEDIUM" | "LOW" | undefined {
  const label = confidenceLabel(confidence, status);
  return label === "MISSING" ? undefined : label;
}

function canonicalSector(
  sector: string | null,
  productType: string | null,
  description: string | null
): (typeof SECTORS)[number] {
  const text = normalize([sector, productType, description].filter(Boolean).join(" "));
  if (/fintech|payment|payments|credit|bank|finance|financial/.test(text)) return "Fintech";
  if (/e commerce|retail|commerce|shop|marketplace/.test(text)) return text.includes("marketplace") ? "Marketplace" : "E-commerce";
  if (/game|gaming/.test(text)) return "Gaming";
  if (/telecom/.test(text)) return "Telecom";
  if (/logistics|shipment|delivery/.test(text)) return "Logistics";
  if (/education|edtech/.test(text)) return "EdTech";
  if (/health|medical/.test(text)) return "HealthTech";
  if (/internal tool/.test(text)) return "Internal Tools";
  if (/saas|software platform/.test(text)) return "SaaS";
  return "Other";
}

function uiRoleFamily(
  family: string | null,
  title: string | null,
  specialization: string | null
): (typeof ROLE_FAMILIES)[number] {
  const text = normalize([family, title, specialization].filter(Boolean).join(" "));
  if (/ai|machine learning|llm/.test(text)) return "AI Engineering";
  if (/full stack|fullstack/.test(text)) return "Full-stack";
  if (/frontend|front end|react|ui/.test(text)) return "Frontend";
  if (/backend|back end|java|spring|api/.test(text)) return "Backend";
  if (/database administration|dba/.test(text)) return "DevOps/Platform";
  if (/devops|sre|platform|kubernetes/.test(text)) return "DevOps/Platform";
  if (/data|analytics|analyst|sql/.test(text)) return "Data/Analytics";
  if (/qa|test automation/.test(text)) return "QA/Test Automation";
  return "Other";
}

function uiSeniority(value: string | null): (typeof SENIORITIES)[number] {
  if (value === "intern") return "Intern";
  if (value === "junior" || value === "unknown") return value === "unknown" ? "Junior" : "Junior";
  if (value === "junior_plus") return "Junior+";
  if (value === "mid" || value === "mid_plus") return "Mid";
  if (value === "senior" || value === "lead") return "Senior";
  return "Junior";
}

function salaryRangeText(draft: AiJobAnalysisDraft) {
  const c = draft.employment.compensation;
  if (c.minimum === null && c.maximum === null) return null;
  const amount = c.minimum !== null && c.maximum !== null && c.minimum !== c.maximum
    ? `${c.minimum}-${c.maximum}`
    : `${c.minimum ?? c.maximum}`;
  return `${amount} ${c.currency ?? ""} ${c.period ?? ""} ${c.grossOrNet === "unknown" ? "" : c.grossOrNet}`.trim();
}

function measurementAreasFromDraft(output: JobIntelligenceSnapshotOutput) {
  return measurementAreasFromLabels([
    ...output.scenarioGuidance.focusAreas,
    ...output.skills.core.map((skill) => skill.displayLabel),
  ]);
}

function measurementAreasFromLabels(labels: string[]): (typeof SKILL_ATLAS_AREAS)[number][] {
  const text = normalize(labels.join(" "));
  const areas: (typeof SKILL_ATLAS_AREAS)[number][] = [];
  if (/debug|code review|kod|llm|ai|python|javascript|java|react|api/.test(text)) areas.push("Kod okuma ve debugging");
  if (/problem|reason|analysis|analiz|edge|quality|training data/.test(text)) areas.push("Problem çözme ve algoritmik düşünme");
  if (/api|integration|service|data flow|sql/.test(text)) areas.push("API ve veri akışı");
  if (/database|sql|data|model/.test(text)) areas.push("Veri tabanı / veri modelleme");
  if (/test|validation|quality/.test(text)) areas.push("Test ve kalite farkındalığı");
  if (/communication|feedback|technical english|collaboration/.test(text)) areas.push("Teknik iletişim ve karar açıklama");
  return areas.length ? Array.from(new Set(areas)).slice(0, 5) : ["Problem çözme ve algoritmik düşünme", "Teknik iletişim ve karar açıklama"];
}

function scenarioPreferenceFromDraft(draft: AiJobAnalysisDraft): (typeof SCENARIO_PREFERENCES)[number] {
  const text = normalize([
    ...(draft.evaluationGuidance.recommendedScenarioTypes.value ?? []),
    ...(draft.evaluationGuidance.technicalFocus.value ?? []),
    draft.evaluationGuidance.recommendedApproach.value ?? "",
  ].join(" "));
  if (/data|sql|metric|analysis|training data/.test(text)) return "Ürün/veri akışı senaryosu";
  if (/test|validation|quality/.test(text)) return "Test/kalite senaryosu";
  if (/system|architecture|decision/.test(text)) return "Mimari karar senaryosu";
  if (/api|model/.test(text)) return "API/veri modelleme senaryosu";
  return "Debugging senaryosu";
}

function evaluationPrioritiesFromDraft(draft: AiJobAnalysisDraft): (typeof EVALUATION_PRIORITIES)[number][] {
  const text = normalize([...(draft.evaluationGuidance.technicalFocus.value ?? []), ...(draft.skills.core.map((skill) => skill.label))].join(" "));
  const priorities: (typeof EVALUATION_PRIORITIES)[number][] = ["Kalite", "Teknik iletişim"];
  if (/test|validation|quality/.test(text)) priorities.push("Test");
  if (/architecture|system|design/.test(text)) priorities.push("Mimari");
  if (/product|business|user/.test(text)) priorities.push("Ürün mantığı");
  return Array.from(new Set(priorities)).slice(0, 4);
}

function missingFields(draft: AiJobAnalysisDraft) {
  return [
    draft.companyContext.postingCompanyName.status === "missing" ? "Firma adı" : null,
    draft.role.seniority.status === "missing" ? "Kıdem" : null,
    draft.employment.location.status === "missing" ? "Lokasyon" : null,
  ].filter(Boolean) as string[];
}

function reviewFields(draft: AiJobAnalysisDraft) {
  const fields = [
    draft.role.title.requiresCompanyApproval ? "Rol" : null,
    draft.role.roleFamily.requiresCompanyApproval ? "Rol ailesi" : null,
    draft.role.seniority.requiresCompanyApproval ? "Kıdem" : null,
    draft.evaluationGuidance.recommendedApproach.requiresCompanyApproval ? "Değerlendirme yaklaşımı" : null,
  ].filter(Boolean) as string[];
  return Array.from(new Set(fields));
}

function splitLines(value: string) {
  return value
    .split(/\n|•|-/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[_/]+/g, " ")
    .replace(/[^a-z0-9çğıöşü+#.]+/gi, " ")
    .trim();
}

export function sourceHashForText(value: string) {
  return createHash("sha256").update(value.replace(/\r\n?/g, "\n").trim()).digest("hex");
}
