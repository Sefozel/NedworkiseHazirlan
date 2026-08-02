import { createHash } from "node:crypto";
import {
  ANALYSIS_DEPTHS,
  CANDIDATE_TIME_LIMITS,
  EVALUATION_PRIORITIES,
  ROLE_FAMILIES,
  SCENARIO_PREFERENCES,
  SENIORITIES,
  SKILL_ATLAS_AREAS,
  type JobAnalysisInput,
  type JobAnalysisOutput,
  type ScenarioBrief,
} from "@/lib/job-analysis";
import { evaluationPlanSummary } from "@/lib/evaluation-framework/summary";
import {
  buildEvidenceCatalog,
  toModelEvidenceCatalog,
} from "@/lib/job-intelligence/evidence-catalog";
import {
  JOB_AUTOFILL_NORMALIZATION_VERSION,
  normalizeJobAutofillDraft,
  validateJobAutofillDraft,
} from "@/lib/job-autofill-normalization";
import type { JobIntelligenceInput } from "@/lib/job-intelligence/types";
import type { JobIntelligenceSnapshotOutput } from "@/lib/job-intelligence/schema";
import type {
  CompanyResearchResult,
  ReconciledJobContext,
} from "@/lib/company-research";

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
  schemaVersion: "ai-job-analysis-v2";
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
  clarificationQuestions: ClarificationQuestion[];
  readiness: "ready" | "draft_allowed" | "blocked";
};

export type AiJobPostImportAnalysis = {
  source: "openai_job_intelligence";
  aiDraft: AiJobAnalysisDraft;
  companyResearch?: CompanyResearchResult;
  reconciledContext?: ReconciledJobContext;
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
    englishRequired: ExtractedField<string | boolean>;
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
    canonicalSector?: string;
    sectorMappingReason?: string;
    sectorMappingConfidence?: "HIGH" | "MEDIUM" | "LOW";
    companyNameMismatch: boolean;
    canUseImportedContextOverride: boolean;
    useImportedContextByDefault: boolean;
  };
  prefill: Partial<{
    companyName: string;
    sector: string;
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
  const focusAreas = [
    ...output.roleFrame.primaryResponsibilities.map((item) => item.label),
    ...output.skills.core.map((skill) => skill.displayLabel),
  ];

  return {
    schemaVersion: "ai-job-analysis-v2",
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
  rawJobPostText,
}: {
  draft: AiJobAnalysisDraft;
  accountCompanyName?: string | null;
  canUseImportedContextOverride: boolean;
  rawJobPostText?: string | null;
}): AiJobPostImportAnalysis {
  const normalization = normalizeJobAutofillDraft({
    draft,
    rawJobPostText,
    accountCompanyName,
    canUseImportedContextOverride,
  });
  const validation = validateJobAutofillDraft(normalization);
  const sector = normalization.sector;
  const companyName = draft.companyContext.postingCompanyName.value ?? "";
  const roleFamily = normalization.roleFamily;
  const seniority = normalization.seniority;
  const coreSkillLabels = normalization.coreSkills;
  const supportSkillLabels = normalization.supportingSkills;
  const preferredSkillLabels = normalization.preferredSkills;
  const companyStackLabels = draft.skills.companyStackContext.map((skill) => skill.label);
  const skillSignals = splitSkillSignals({
    core: coreSkillLabels,
    supporting: supportSkillLabels,
    preferred: preferredSkillLabels,
    companyStack: companyStackLabels,
    evidenceText: evidenceTextForMapper(draft),
  });
  const englishDecision = englishModuleDecision(draft);
  const responsibilities = normalization.firstMonthResponsibilities.length
    ? normalization.firstMonthResponsibilities
    : draft.role.primaryResponsibilities.value ?? [];
  const focusAreas = [
    ...responsibilities,
    ...coreSkillLabels,
  ].slice(0, 8);
  const measuredAreas = normalization.measuredAreas;
  const scenarioPreference = normalization.scenarioPreference;
  const isAiEvaluationRole = normalization.roleFamily === "AI Evaluation";
  const normalizedRoleFamilyField = {
    ...draft.role.roleFamily,
    value: roleFamily,
  };
  const normalizedSpecializationField = {
    ...draft.role.specialization,
    value: normalization.specialization,
  };
  const normalizedSeniorityField = {
    ...draft.role.seniority,
    value: seniority,
    status: draft.role.seniority.status === "missing" ? "inferred" as const : draft.role.seniority.status,
  };
  const normalizedSuccessField = {
    ...draft.role.successExpectation,
    value: normalization.successProfile,
  };
  const normalizationWarnings = normalization.warnings.map((warning) => warning.message);
  const validationErrors = validation.errors.map((error) => `Autofill validation: ${error}`);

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
      family: toExtracted(normalizedRoleFamilyField),
      specialization: toExtracted(normalizedSpecializationField),
      seniority: toExtracted(normalizedSeniorityField),
      summary: toExtracted(draft.role.summary),
      successExpectation: toExtracted(normalizedSuccessField),
    },
    responsibilities: toExtracted(draft.role.primaryResponsibilities),
    requiredQualifications: fieldFromList(coreSkillLabels, "inferred", draft.skills.core.flatMap((skill) => skill.evidence)),
    preferredQualifications: fieldFromList(preferredSkillLabels, "inferred", draft.skills.preferred.flatMap((skill) => skill.evidence)),
    technologies: fieldFromList(normalization.technologies.length ? normalization.technologies : skillSignals.technologies, "inferred", []),
    technologyGroups: {
      primaryTechnologies: fieldFromList(
        normalization.technologies.length ? normalization.technologies : skillSignals.coreTechnologies,
        "inferred",
        []
      ),
      supportingTools: fieldFromList(
        skillSignals.supportingTechnologies,
        "inferred",
        []
      ),
      adjacentTechnologies: fieldFromList(
        skillSignals.companyStackTechnologies,
        "inferred",
        []
      ),
      preferredTechnologies: fieldFromList(
        skillSignals.preferredTechnologies,
        "inferred",
        []
      ),
    },
    language: {
      englishRequired: englishDecision,
      englishUseCases: toExtracted(draft.languageRequirements.usageAreas),
      recommendedIntensity: toExtracted(draft.languageRequirements.suggestedModuleIntensity),
    },
    practical: {
      location: toExtracted({
        ...draft.employment.location,
        value: normalization.employment.location ?? draft.employment.location.value,
        status: normalization.employment.location ? "inferred" : draft.employment.location.status,
        confidence: normalization.employment.location ? 0.85 : draft.employment.location.confidence,
      }),
      workModel: toExtracted({
        ...draft.employment.workModel,
        value: normalization.employment.workModel ?? draft.employment.workModel.value,
        status: normalization.employment.workModel ? "inferred" : draft.employment.workModel.status,
        confidence: normalization.employment.workModel ? 0.85 : draft.employment.workModel.confidence,
      }),
      salaryRange: {
        value: normalization.employment.salaryRange ?? salaryRangeText(draft),
        confidence: normalization.employment.salaryRange
          ? "HIGH"
          : confidenceLabel(draft.employment.compensation.confidence, draft.employment.compensation.status),
        sourceSnippet: draft.employment.compensation.evidence[0]?.quote ?? normalization.employment.salaryRange ?? null,
        needsHumanReview: draft.employment.compensation.status !== "explicit" && !normalization.employment.salaryRange,
      },
      employmentType: toExtracted({
        ...draft.employment.jobType,
        value: normalization.employment.employmentType ?? draft.employment.jobType.value,
        status: normalization.employment.employmentType ? "inferred" : draft.employment.jobType.status,
        confidence: normalization.employment.employmentType ? 0.85 : draft.employment.jobType.confidence,
      }),
      contractType: toExtracted({
        ...draft.employment.contractType,
        value: [
          normalization.employment.contractType ?? draft.employment.contractType.value,
          normalization.employment.commitment,
        ].filter(Boolean).join(" · ") || null,
        status: normalization.employment.contractType || normalization.employment.commitment ? "inferred" : draft.employment.contractType.status,
        confidence: normalization.employment.contractType || normalization.employment.commitment ? 0.85 : draft.employment.contractType.confidence,
      }),
      startDate: emptyExtracted<string>(null),
      onCallOrShift: emptyExtracted<string>(null),
    },
    nedaSuggestions: {
      measuredAreas: fieldFromList(measuredAreas, measuredAreas.length ? "inferred" : "missing", []),
      scenarioDomains: fieldFromList([], "missing", []),
      scenarioTypes: fieldFromList([scenarioPreference], "inferred", []),
      interviewFocus: fieldFromList([], "missing", []),
    },
    nedaSuggestionEvidence: {
      measuredAreas: [],
      scenarioDomains: [],
      scenarioTypes: [],
      interviewFocus: [],
    },
    warnings: {
      missingFields: missingFields(draft),
      reviewFields: reviewFields(draft),
      seniorityWarnings: draft.role.seniority.status === "missing" && !normalization.guards.noTechnicalBackground ? ["Kıdem firma tarafından netleştirilmeli."] : [],
      roleComplexityWarnings: normalizationWarnings,
      scenarioWarnings: [
        ...(draft.readiness === "blocked" ? ["Senaryo için kritik bilgiler eksik."] : []),
        ...validationErrors,
      ],
      companyMismatchWarnings:
        accountCompanyName && companyName && normalize(accountCompanyName) !== normalize(companyName)
          ? [`İlan şirketi ${companyName}; hesap şirketi ${accountCompanyName}. Firma bağlamı ayrı tutuldu.`]
          : [],
    },
    importContext: {
      rawJobPostHash: draft.sourceHash,
      importVersion: 200,
      accountCompanyName: accountCompanyName ?? undefined,
      importedCompanyName: companyName || undefined,
      originalSectorLabel: draft.companyContext.sector.value ?? undefined,
      canonicalSector: sector,
      sectorMappingReason: `${JOB_AUTOFILL_NORMALIZATION_VERSION}: OpenAI draft sector mapped with role-aware guards.`,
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
      productType: normalization.productType,
      targetUsers: normalization.targetUsers.join(", "),
      companyDescription: normalization.companyDescription,
      realBusinessProblems: normalization.businessProblem,
      jobTitle: normalization.roleTitle,
      roleFamily,
      seniority,
      jobPostText: draft.role.summary.value ?? "",
      firstMonthResponsibilities: responsibilities.map((item) => `- ${item}`).join("\n"),
      successDefinition: normalization.successProfile,
      techStackText: (normalization.technologies.length ? normalization.technologies : skillSignals.technologies).join(", "),
      mustHaveSkillsText: coreSkillLabels.join(", "),
      niceToHaveSkillsText: [...supportSkillLabels, ...preferredSkillLabels].join(", "),
      criticalSkillAreas: normalization.criticalSkillAreas,
      evaluationPriorities: normalization.evaluationPriorities,
      analysisDepth: "Dengeli Analiz",
      candidateTimeLimit: seniority === "Intern" || seniority === "Junior" ? "12 dakika" : "20 dakika",
      scenarioPreference,
      wantsCustomScenario: false,
      customScenarioText: "",
      customScenarioGoal: "",
      englishModuleEnabled: isAiEvaluationRole || englishDecision.value !== "Kapalı kalsın",
      englishModuleUseCases: isAiEvaluationRole
        ? [
            "Kısa ve gerekçeli değerlendirme yazabilsin",
            "Global ekipte yazılı iletişim kurabilsin",
          ]
        : englishDecision.value === "Kapalı kalsın" ? [] : ["Teknik dokümanları anlayabilsin"],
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
  const plan = input.approvedEvaluationPlan;
  const planSummary = plan ? evaluationPlanSummary(plan) : null;
  const focus =
    planSummary?.measurementAreaLabels ??
    splitLines(input.realBusinessProblems).slice(0, 5);
  const planDuration = plan ? `${plan.durationMinutes} dakika` : input.candidateTimeLimit;
  const core = input.mustHaveSkills;
  const supporting = input.niceToHaveSkills;
  const companyResearch = isCompanyResearchResult(input.companyResearch)
    ? input.companyResearch
    : undefined;
  const reconciledContext = isReconciledJobContext(input.reconciledContext)
    ? input.reconciledContext
    : undefined;
  const guardrailText = reconciledContext?.scenarioGuardrails.length
    ? ` Context guardrails: ${reconciledContext.scenarioGuardrails.join(" ")}`
    : "";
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
    criticalSkillAtlasAreas: planSummary?.measurementAreaLabels ?? [],
    recommendedDuration: planDuration,
    businessProblems,
    testedSkillRecommendations: core,
    supportingSkillRecommendations: supporting,
    recommendedScenarioType: planSummary?.approachLabel ?? "Onaylı değerlendirme planı bekleniyor",
    scenarioBriefText:
      planSummary
        ? `${input.jobTitle} rolü için ${planSummary.approachLabel} yaklaşımıyla ${planSummary.measurementAreaLabels.slice(0, 5).join(", ")} alanlarını ölçen onaylı değerlendirme planı kullanılacak.${guardrailText}`
        : `${input.jobTitle} rolü için değerlendirme planı onayı bekleniyor.${guardrailText}`,
    customScenarioIncluded: input.wantsCustomScenario,
    customScenarioNote: input.customScenarioText || undefined,
    evaluationPlanSummary: planSummary && plan
      ? {
          evaluationIntent: plan.evaluationIntent,
          measurementAreas: planSummary.measurementAreaLabels,
          priorities: planSummary.priorityLabels,
          approach: planSummary.approachLabel,
          durationMinutes: plan.durationMinutes,
          depth: plan.depth,
        }
      : undefined,
  };
  const scenarioBrief: ScenarioBrief = {
    companyName: input.companyName,
    sector: input.sector,
    sectorSelection: input.sectorSelection,
    productType: input.productType,
    targetUsers: input.targetUsers,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    jobTitle: input.jobTitle,
    candidateTimeLimit: planDuration,
    scenarioPreference: planSummary?.approachLabel ?? input.scenarioPreference,
    recommendedScenarioType: planSummary?.approachLabel ?? input.scenarioPreference,
    scenarioContext: analysisOutput.scenarioBriefText,
    companyResearch,
    reconciledContext,
    scenarioGuardrails: reconciledContext?.scenarioGuardrails,
    problemContext: businessProblems,
    measuredSkillAreas: planSummary?.measurementAreaLabels ?? [],
    testedSkills: core,
    supportingSkills: supporting,
    expectedSignals: planSummary?.priorityLabels ?? [],
    followUpDirections: planSummary?.measurementAreaLabels ?? [],
    successDefinition: input.successDefinition,
    practicalHiringInfo: input.practicalHiringInfo,
    aiJobAnalysisDraft: draft ? {
      analysisRunId: draft.analysisRunId,
      schemaVersion: draft.schemaVersion,
      role: draft.role.title.value,
      roleFamily: draft.role.roleFamily.value,
      seniority: draft.role.seniority.value,
      focus,
      avoidAsPrimary: [],
      readiness: draft.readiness,
    } : undefined,
    approvedEvaluationPlan: plan
      ? {
          schemaVersion: plan.schemaVersion,
          catalogVersion: plan.catalogVersion,
          evaluationIntent: plan.evaluationIntent,
          measurementAreaIds: plan.measurementAreaIds,
          customMeasurementAreas: plan.customMeasurementAreas.map((item) => item.label),
          priorityIds: plan.priorityIds,
          approachId: plan.approachId,
          durationMinutes: plan.durationMinutes,
          depth: plan.depth,
          planInputHash: plan.planInputHash,
        }
      : undefined,
  };
  return { analysisOutput, scenarioBrief };
}

function isCompanyResearchResult(value: unknown): value is CompanyResearchResult {
  return value !== null && typeof value === "object" && "status" in value;
}

function isReconciledJobContext(value: unknown): value is ReconciledJobContext {
  return (
    value !== null &&
    typeof value === "object" &&
    "roleContextType" in value &&
    "scenarioGuardrails" in value
  );
}

export function parseAiDraft(value: unknown): AiJobAnalysisDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const draft = value as Partial<AiJobAnalysisDraft>;
  return draft.schemaVersion === "ai-job-analysis-v2" ? (draft as AiJobAnalysisDraft) : null;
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

export function splitSkillSignals(groups: {
  core: string[];
  supporting: string[];
  preferred: string[];
  companyStack: string[];
  evidenceText?: string[];
}) {
  const coreTechnologies = normalizeTechnologyItems(groups.core);
  const supportingTechnologies = normalizeTechnologyItems(groups.supporting);
  const preferredTechnologies = normalizeTechnologyItems(groups.preferred);
  const companyStackTechnologies = normalizeTechnologyItems(groups.companyStack);
  const evidenceTechnologies = extractDataAnalyticsTools(groups.evidenceText ?? []);
  return {
    coreTechnologies,
    supportingTechnologies,
    preferredTechnologies,
    companyStackTechnologies,
    evidenceTechnologies,
    technologies: uniqueStrings([
      ...coreTechnologies,
      ...supportingTechnologies,
      ...preferredTechnologies,
      ...companyStackTechnologies,
      ...evidenceTechnologies,
    ]),
    softSkills: uniqueStrings(
      [...groups.core, ...groups.supporting, ...groups.preferred].filter(isSoftSkill)
    ),
    domainTaskSignals: uniqueStrings(
      [...groups.core, ...groups.supporting, ...groups.preferred].filter(
        isDomainTaskSignal
      )
    ),
  };
}

export function normalizeTechnologyItems(values: string[]) {
  return uniqueStrings(values.filter(isLikelyTechnologyOrTool));
}

export function extractDataAnalyticsTools(values: string[]) {
  const haystack = values.join("\n");
  const matches: string[] = [];
  for (const tool of DATA_ANALYTICS_TOOLS) {
    if (tool.pattern.test(haystack)) {
      matches.push(tool.label);
    }
  }
  return uniqueStrings(matches);
}

export function isLikelyTechnologyOrTool(value: string) {
  const text = normalize(value);
  if (!text) return false;
  if (isSoftSkill(value) || isDomainTaskSignal(value)) return false;
  if (
    /\b(analytical|communication|collaboration|problem solving|team oriented|stakeholder|interpreting complex data|feature effectiveness|purchase analysis|player behavior|user event|behavior analysis)\b/.test(
      text
    )
  ) {
    return false;
  }
  if (
    text === "r" ||
    /\b(sql|python|r language|tableau|power bi|looker|bigquery|excel|google sheets|spreadsheet|spss|sas|matlab|dbt|snowflake|redshift|databricks|airflow|amplitude|mixpanel|firebase|ga4|google analytics|data studio|metabase|superset)\b/.test(text)
  ) {
    return true;
  }
  if (
    /\b(javascript|typescript|node\.?js|react|next\.?js|nest\.?js|vue|angular|java|spring|go|golang|c#|\.net|php|ruby|rails|swift|kotlin|scala)\b/.test(
      text
    )
  ) {
    return true;
  }
  if (
    /\b(postgresql|postgres|mysql|mssql|sql server|oracle|mongodb|redis|elasticsearch|opensearch|dynamodb|cassandra|database|vector db|pinecone|weaviate|qdrant)\b/.test(
      text
    )
  ) {
    return true;
  }
  if (
    /\b(aws|azure|gcp|docker|kubernetes|terraform|jenkins|github|gitlab|git|jira|confluence|figma|linux|nginx|kafka|rabbitmq|ci cd|cicd)\b/.test(
      text
    )
  ) {
    return true;
  }
  if (/\b(tool|tools|platform|framework|library|language|database|bi)\b/.test(text)) {
    return true;
  }
  return false;
}

const DATA_ANALYTICS_TOOLS: Array<{ label: string; pattern: RegExp }> = [
  { label: "SQL", pattern: tokenPattern("SQL") },
  { label: "Python", pattern: tokenPattern("Python") },
  { label: "R", pattern: tokenPattern("R") },
  { label: "Excel", pattern: tokenPattern("Excel") },
  { label: "Google Sheets", pattern: phrasePattern("Google Sheets") },
  { label: "Power BI", pattern: phrasePattern("Power BI") },
  { label: "Tableau", pattern: tokenPattern("Tableau") },
  { label: "Looker Studio", pattern: phrasePattern("Looker Studio") },
  { label: "Looker", pattern: tokenPattern("Looker") },
  { label: "BigQuery", pattern: tokenPattern("BigQuery") },
  { label: "Snowflake", pattern: tokenPattern("Snowflake") },
  { label: "PostgreSQL", pattern: tokenPattern("PostgreSQL") },
  { label: "MySQL", pattern: tokenPattern("MySQL") },
  { label: "pandas", pattern: tokenPattern("pandas") },
  { label: "NumPy", pattern: tokenPattern("NumPy") },
  { label: "Jupyter", pattern: tokenPattern("Jupyter") },
  { label: "dbt", pattern: tokenPattern("dbt") },
];

function tokenPattern(token: string) {
  return new RegExp(`(^|[^A-Za-z0-9_+#.-])${escapeRegExp(token)}([^A-Za-z0-9_+#.-]|$)`, "i");
}

function phrasePattern(phrase: string) {
  const parts = phrase
    .trim()
    .split(/\s+/)
    .map(escapeRegExp)
    .join("[\\s-]+");
  return new RegExp(`(^|[^A-Za-z0-9_+#.-])${parts}([^A-Za-z0-9_+#.-]|$)`, "i");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isSoftSkill(value: string) {
  const text = normalize(value);
  return /\b(communication|collaboration|teamwork|team oriented|analytical thinking|analytical skills|problem solving|stakeholder|presentation|english|documentation|responsible|eager|ownership)\b/.test(
    text
  );
}

export function isDomainTaskSignal(value: string) {
  const text = normalize(value);
  return /\b(player behavior|purchase behavior|purchase analysis|user event|event analysis|feature effectiveness|engagement metrics|retention|cohort|funnel|ab test|a b test|product analytics|business analysis|interpreting complex data|data set|data sets)\b/.test(
    text
  );
}

function englishModuleDecision(
  draft: AiJobAnalysisDraft
): ExtractedField<string | boolean> {
  const evidenceText = JSON.stringify(draft.rawOpenAiSnapshot)
    .toLocaleLowerCase("en-US")
    .replace(/\s+/g, " ");
  const explicitEnglish = /\b(fluent|professional|excellent|good command of|strong)\s+english\b|\benglish\s+(required|must|required|mandatory|proficiency)\b|ingilizce/i.test(
    evidenceText
  );
  if (explicitEnglish || draft.languageRequirements.englishRequired.value === true) {
    return {
      value: "Aç",
      confidence: "HIGH",
      sourceSnippet:
        draft.languageRequirements.englishRequired.evidence[0]?.quote ??
        findEvidenceQuote(draft, /english|ingilizce/i),
      reason: "İlanda İngilizce gerekliliği açık sinyal olarak görünüyor.",
      needsHumanReview: true,
    };
  }
  if (
    draft.rawOpenAiSnapshot.detectedLanguage === "en" ||
    looksLikeEnglishPosting(draft)
  ) {
    return {
      value: "Sadece raporda öneri olarak göster",
      confidence: "MEDIUM",
      sourceSnippet: findEvidenceQuote(draft, /./),
      reason:
        "İlan İngilizce yazılmış; açık İngilizce zorunluluğu yok, firma onayıyla rapor önerisi olarak kullanılmalı.",
      needsHumanReview: true,
    };
  }
  return {
    value: "Kapalı kalsın",
    confidence: "LOW",
    sourceSnippet: null,
    reason: "İlanda açık İngilizce gerekliliği veya güçlü dil sinyali yok.",
    needsHumanReview: true,
  };
}

function looksLikeEnglishPosting(draft: AiJobAnalysisDraft) {
  if (draft.rawOpenAiSnapshot.detectedLanguage === "tr") return false;
  const text = evidenceTextForMapper(draft)
    .concat(draft.rawOpenAiSnapshot.conciseSummary)
    .join(" ")
    .toLocaleLowerCase("en-US");
  if (!text.trim()) return false;
  const englishMarkers = text.match(
    /\b(the|and|with|for|will|you|our|we|experience|requirements|skills|development|analysis|communication|team|ability|required|preferred)\b/g
  ) ?? [];
  const turkishMarkers = text.match(
    /\b(ve|ile|için|olan|gereken|tercihen|deneyim|takım|ekip|beceri|aranan|nitelikler|sorumluluklar)\b/g
  ) ?? [];
  return englishMarkers.length >= 4 && englishMarkers.length > turkishMarkers.length * 2;
}

function findEvidenceQuote(draft: AiJobAnalysisDraft, pattern: RegExp) {
  const raw = draft.rawOpenAiSnapshot;
  const evidence = [
    ...raw.roleFrame.primaryRole.evidence,
    ...raw.roleFrame.primaryResponsibilities.flatMap((item) => item.evidence),
    ...raw.skills.core.flatMap((item) => item.evidence),
    ...raw.skills.supporting.flatMap((item) => item.evidence),
    ...raw.skills.preferred.flatMap((item) => item.evidence),
  ];
  return evidence.find((item) => pattern.test(item.quote))?.quote ?? null;
}

function evidenceTextForMapper(draft: AiJobAnalysisDraft) {
  const raw = draft.rawOpenAiSnapshot;
  return uniqueStrings([
    raw.conciseSummary,
    raw.company.postingCompanyName.value ?? "",
    raw.company.sector.value ?? "",
    raw.company.productType.value ?? "",
    raw.company.companyDescription.value ?? "",
    raw.roleFrame.explicitTitle.value ?? "",
    raw.roleFrame.primaryRole.displayLabel,
    raw.roleFrame.primaryRole.specialization ?? "",
    ...raw.company.targetUsers.values,
    ...raw.roleFrame.primaryRole.evidence.map((item) => item.quote),
    ...raw.roleFrame.primaryResponsibilities.flatMap((item) => [
      item.label,
      ...item.evidence.map((evidenceItem) => evidenceItem.quote),
    ]),
    ...raw.roleFrame.implementationSurfaces.flatMap((item) => [
      item.label,
      ...item.evidence.map((evidenceItem) => evidenceItem.quote),
    ]),
    ...raw.roleFrame.supportSignals.flatMap((item) => [
      item.label,
      ...item.evidence.map((evidenceItem) => evidenceItem.quote),
    ]),
    ...raw.roleFrame.preferredDepth.flatMap((item) => [
      item.label,
      ...item.evidence.map((evidenceItem) => evidenceItem.quote),
    ]),
    ...raw.roleFrame.domainContext.flatMap((item) => [
      item.label,
      ...item.evidence.map((evidenceItem) => evidenceItem.quote),
    ]),
    ...raw.skills.core.flatMap((item) => [
      item.displayLabel,
      ...item.evidence.map((evidenceItem) => evidenceItem.quote),
    ]),
    ...raw.skills.supporting.flatMap((item) => [
      item.displayLabel,
      ...item.evidence.map((evidenceItem) => evidenceItem.quote),
    ]),
    ...raw.skills.preferred.flatMap((item) => [
      item.displayLabel,
      ...item.evidence.map((evidenceItem) => evidenceItem.quote),
    ]),
    ...raw.skills.notAssessmentCritical.flatMap((item) => [
      item.displayLabel,
      ...item.evidence.map((evidenceItem) => evidenceItem.quote),
    ]),
  ]);
}

function uniqueStrings(values: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const cleaned = value.trim();
    if (!cleaned) continue;
    const key = normalize(cleaned);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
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
