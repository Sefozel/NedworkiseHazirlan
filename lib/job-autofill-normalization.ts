import {
  EVALUATION_PRIORITIES,
  ROLE_FAMILIES,
  SCENARIO_PREFERENCES,
  SENIORITIES,
  SKILL_ATLAS_AREAS,
} from "@/lib/job-analysis";
import type { AiJobAnalysisDraft } from "@/lib/ai-job-analysis/draft";
import {
  findSectorCatalogMatch,
  isLegacyOtherSector,
  normalizeSectorLabel,
  validateCustomSectorLabel,
} from "@/lib/job-sector-selection";

export const JOB_AUTOFILL_NORMALIZATION_VERSION = "job-autofill-normalization-v2" as const;

export type JobAutofillSkillCategory =
  | "technology"
  | "core_skill"
  | "supporting_skill"
  | "preferred_skill"
  | "background_context"
  | "interest_or_domain_affinity"
  | "employment_condition"
  | "negative_constraint"
  | "avoid_as_primary";

export type JobAutofillWarning = {
  code: string;
  message: string;
  severity: "info" | "warning";
  sourceSnippet?: string | null;
};

export type JobAutofillNormalizedDraft = {
  version: typeof JOB_AUTOFILL_NORMALIZATION_VERSION;
  roleTitle: string;
  roleFamily: (typeof ROLE_FAMILIES)[number];
  specialization: string;
  seniority: (typeof SENIORITIES)[number];
  sector: string;
  productType: string;
  targetUsers: string[];
  companyDescription: string;
  businessProblem: string;
  successProfile: string;
  firstMonthResponsibilities: string[];
  coreSkills: string[];
  supportingSkills: string[];
  preferredSkills: string[];
  technologies: string[];
  measuredAreas: string[];
  criticalSkillAreas: (typeof SKILL_ATLAS_AREAS)[number][];
  evaluationPriorities: (typeof EVALUATION_PRIORITIES)[number][];
  scenarioPreference: (typeof SCENARIO_PREFERENCES)[number];
  employment: {
    location?: string | null;
    workModel?: string | null;
    employmentType?: string | null;
    contractType?: string | null;
    commitment?: string | null;
    salaryRange?: string | null;
    salaryMin?: number | null;
    salaryMax?: number | null;
    salaryCurrency?: string | null;
    salaryPeriod?: string | null;
  };
  guards: {
    noTechnicalBackground: boolean;
    aiEvaluatorRole: boolean;
    aiEngineeringEvidence: boolean;
    employerMismatch: boolean;
  };
  skillCategories: Array<{
    label: string;
    category: JobAutofillSkillCategory;
    reason: string;
  }>;
  warnings: JobAutofillWarning[];
};

export type JobAutofillNormalizationInput = {
  draft: AiJobAnalysisDraft;
  rawJobPostText?: string | null;
  accountCompanyName?: string | null;
  canUseImportedContextOverride?: boolean;
};

export type JobAutofillValidationResult = {
  ok: boolean;
  errors: string[];
  warnings: JobAutofillWarning[];
};

export function normalizeJobAutofillDraft({
  draft,
  rawJobPostText,
  accountCompanyName,
}: JobAutofillNormalizationInput): JobAutofillNormalizedDraft {
  const evidenceItems = evidenceTextForNormalizer(draft);
  const allText = normalizeText([rawJobPostText, ...evidenceItems].filter(Boolean).join("\n"));
  const rawText = rawJobPostText?.trim() || evidenceItems.join("\n");
  const title = draft.role.title.value?.trim() || draft.rawOpenAiSnapshot.roleFrame.primaryRole.displayLabel;
  const roleText = normalizeText([
    title,
    draft.role.roleFamily.value,
    draft.role.specialization.value,
    draft.role.summary.value,
    ...evidenceItems,
  ].join(" "));
  const noTechnicalBackground = hasNoTechnicalBackgroundSignal(allText);
  const aiEvaluatorRole = hasAiEvaluatorSignal(roleText);
  const aiEngineeringEvidence = hasAiEngineeringEvidence(roleText);
  const employerMismatch =
    Boolean(
      accountCompanyName &&
        draft.companyContext.postingCompanyName.value &&
        normalizeText(accountCompanyName) !== normalizeText(draft.companyContext.postingCompanyName.value)
    );
  const sector = resolveSector(draft, allText, aiEvaluatorRole);
  const roleFamily = resolveRoleFamily({
    draft,
    title,
    roleText,
    aiEvaluatorRole,
    aiEngineeringEvidence,
    noTechnicalBackground,
  });
  const specialization = resolveSpecialization(draft, roleFamily, aiEvaluatorRole);
  const seniority = resolveSeniority(draft, rawText, noTechnicalBackground);
  const employment = resolveEmployment(draft, rawText);
  const skillCategories = categorizeSkills(draft, {
    allText,
    aiEvaluatorRole,
    noTechnicalBackground,
  });
  const skills = normalizeSkills(draft, skillCategories, {
    allText,
    aiEvaluatorRole,
    noTechnicalBackground,
    aiEngineeringEvidence,
  });
  const businessProblem = synthesizeBusinessProblem({
    draft,
    rawText,
    roleFamily,
    aiEvaluatorRole,
    sector,
  });
  const successProfile = synthesizeSuccessProfile({
    draft,
    roleFamily,
    aiEvaluatorRole,
    coreSkills: skills.coreSkills,
  });
  const measuredAreas = resolveMeasuredAreas(roleFamily, aiEvaluatorRole);
  const warnings = buildWarnings({
    noTechnicalBackground,
    aiEvaluatorRole,
    aiEngineeringEvidence,
    employerMismatch,
    employment,
    skillCategories,
    draft,
  });

  return {
    version: JOB_AUTOFILL_NORMALIZATION_VERSION,
    roleTitle: normalizeRoleTitle(title, aiEvaluatorRole),
    roleFamily,
    specialization,
    seniority,
    sector,
    productType: resolveProductType(draft, aiEvaluatorRole),
    targetUsers: normalizeTargetUsers(draft, aiEvaluatorRole),
    companyDescription: normalizeCompanyDescription(draft, aiEvaluatorRole, rawText),
    businessProblem,
    successProfile,
    firstMonthResponsibilities: normalizeResponsibilities(draft, aiEvaluatorRole),
    coreSkills: skills.coreSkills,
    supportingSkills: skills.supportingSkills,
    preferredSkills: skills.preferredSkills,
    technologies: skills.technologies,
    measuredAreas,
    criticalSkillAreas: skillAtlasAreasFor(roleFamily, aiEvaluatorRole),
    evaluationPriorities: evaluationPrioritiesFor(roleFamily, aiEvaluatorRole),
    scenarioPreference: aiEvaluatorRole ? "Test/kalite senaryosu" : "Debugging senaryosu",
    employment,
    guards: {
      noTechnicalBackground,
      aiEvaluatorRole,
      aiEngineeringEvidence,
      employerMismatch,
    },
    skillCategories,
    warnings,
  };
}

export function validateJobAutofillDraft(
  input: JobAutofillNormalizedDraft | JobAutofillNormalizationInput
): JobAutofillValidationResult {
  const normalized = isNormalizedDraft(input)
    ? input
    : normalizeJobAutofillDraft(input);
  const errors: string[] = [];
  const warnings = [...normalized.warnings];

  if (
    normalized.guards.noTechnicalBackground &&
    normalized.roleFamily === "AI Engineering" &&
    !normalized.guards.aiEngineeringEvidence
  ) {
    errors.push("No-technical-background AI evaluator role cannot be classified as AI Engineering.");
  }
  if (normalized.sector) {
    const sectorValidation = validateCustomSectorLabel(normalized.sector);
    if (!sectorValidation.ok) {
      errors.push(`Invalid normalized sector: ${normalized.sector}`);
    }
  }
  if (!ROLE_FAMILIES.includes(normalized.roleFamily)) {
    errors.push(`Invalid normalized role family: ${normalized.roleFamily}`);
  }
  const employmentSkill = normalized.skillCategories.find(
    (item) =>
      item.category === "employment_condition" &&
      normalized.coreSkills.some((skill) => sameNormalized(skill, item.label))
  );
  if (employmentSkill) {
    errors.push(`Employment condition leaked into core skills: ${employmentSkill.label}`);
  }
  return { ok: errors.length === 0, errors, warnings };
}

function isNormalizedDraft(
  input: JobAutofillNormalizedDraft | JobAutofillNormalizationInput
): input is JobAutofillNormalizedDraft {
  return "version" in input && input.version === JOB_AUTOFILL_NORMALIZATION_VERSION;
}

function resolveRoleFamily({
  draft,
  title,
  roleText,
  aiEvaluatorRole,
  aiEngineeringEvidence,
  noTechnicalBackground,
}: {
  draft: AiJobAnalysisDraft;
  title: string;
  roleText: string;
  aiEvaluatorRole: boolean;
  aiEngineeringEvidence: boolean;
  noTechnicalBackground: boolean;
}): (typeof ROLE_FAMILIES)[number] {
  if ((aiEvaluatorRole || noTechnicalBackground) && !aiEngineeringEvidence) {
    return "AI Evaluation";
  }
  if (hasFullStackSignal(roleText)) return "Full-stack";
  if (/\b(ai engineering|machine learning engineer|ml engineer|rag implementation|model training|fine tune|fine tuning|mlops|training data generation|ai systems design)\b/.test(roleText)) {
    return "AI Engineering";
  }
  if (/\b(frontend|front end|react|next\.?js|ui developer|html|css)\b/.test(roleText)) {
    return "Frontend";
  }
  if (/\b(backend|back end|api|service|spring boot|nestjs|node\.?js)\b/.test(roleText)) {
    return "Backend";
  }
  if (/\b(data analyst|analytics|business intelligence|bi analyst|reporting)\b/.test(roleText)) {
    return "Data/Analytics";
  }
  if (hasStrongDbaSignal(roleText, title)) return "DevOps/Platform";
  if (/\b(devops|sre|platform|kubernetes|observability|ci cd|cicd|deployment)\b/.test(roleText)) {
    return "DevOps/Platform";
  }
  if (/\b(qa|quality assurance|test automation|sdet)\b/.test(roleText)) return "QA/Test Automation";
  return uiRoleFamilyFallback(draft.role.roleFamily.value, title, draft.role.specialization.value);
}

function resolveSector(
  draft: AiJobAnalysisDraft,
  _allText: string,
  _aiEvaluatorRole: boolean
): string {
  const explicitSector = normalizeSectorLabel(draft.companyContext.sector.value);
  if (explicitSector && !isLegacyOtherSector(explicitSector)) {
    const catalogMatch = findSectorCatalogMatch(explicitSector);
    if (catalogMatch) return catalogMatch.label;
    const validation = validateCustomSectorLabel(explicitSector);
    return validation.ok ? validation.label : "";
  }
  const exactProductMatch = findSectorCatalogMatch(
    draft.companyContext.productType.value
  );
  return exactProductMatch?.label ?? "";
}

function resolveSpecialization(
  draft: AiJobAnalysisDraft,
  roleFamily: (typeof ROLE_FAMILIES)[number],
  aiEvaluatorRole: boolean
) {
  if (aiEvaluatorRole) return "LLM Response Quality / AI Chatbot Evaluation";
  if (roleFamily === "Full-stack") {
    const text = evidenceTextForNormalizer(draft).join(" ");
    if (/\b(react|next\.?js|node\.?js|nestjs|javascript)\b/i.test(text)) {
      return "JavaScript Full Stack";
    }
  }
  return draft.role.specialization.value?.trim() || roleFamily;
}

function resolveSeniority(
  draft: AiJobAnalysisDraft,
  rawText: string,
  noTechnicalBackground: boolean
): (typeof SENIORITIES)[number] {
  const text = normalizeText(rawText);
  const productionSignals = productionMlSenioritySignals(text);
  const explicitJunior =
    /\b(junior|entry level|entry-level|intern|internship|trainee|new grad|new graduate)\b/.test(
      text
    );
  const explicitSenior =
    /\b(senior|lead|principal|staff|architect|mentor|mentoring|architecture ownership|own ml platform strategy)\b/.test(
      text
    );
  if (explicitSenior) return "Senior";
  const yearsMatch = text.match(/\b(?:minimum|min\.?|at least|en az)?\s*(\d+)\+?\s*(?:years?|yil|yıl)\b/);
  const years = yearsMatch ? Number(yearsMatch[1]) : null;
  if (years !== null) {
    if (years <= 1) return productionSignals >= 4 && !explicitJunior ? "Junior+" : "Junior";
    if (years <= 2) return productionSignals >= 4 && !explicitJunior ? "Mid" : "Junior+";
    if (years <= 4) return "Mid";
    return "Senior";
  }
  if (productionSignals >= 5 && !explicitJunior) return "Mid";
  const current = draft.role.seniority.value;
  if (current === "intern") return "Intern";
  if (current === "junior_plus") return "Junior+";
  if (current === "mid" || current === "mid_plus") return "Mid";
  if (current === "senior" || current === "lead") return "Senior";
  if (current === "junior") return productionSignals >= 4 && !explicitJunior ? "Mid" : "Junior";
  return noTechnicalBackground ? "Junior" : "Junior";
}

function resolveEmployment(draft: AiJobAnalysisDraft, rawText: string) {
  const text = normalizeText(rawText);
  const parsedSalary = parseSalary(rawText);
  const commitment = parseCommitment(rawText);
  const workModel =
    /\b(fully remote|remote|work from home|wfh|uzaktan)\b/.test(text)
      ? "remote"
      : draft.employment.workModel.value ?? null;
  const contractText = normalizeText([
    draft.employment.jobType.value,
    draft.employment.contractType.value,
    rawText,
  ].join(" "));
  const explicitJobType = draft.employment.jobType.value?.trim() || null;
  const employmentType = explicitJobType ??
    (/\b(hourly contract|contract.*hour|hour.*contract|hourly freelance)\b/.test(contractText)
      ? "hourly_contract"
      : /\b(contract|freelance|independent contractor|contractor)\b/.test(contractText)
        ? "contract"
        : null);
  return {
    location: /\b(fully remote|remote|work from home|wfh|uzaktan)\b/.test(text)
      ? "Remote"
      : draft.employment.location.value ?? null,
    workModel,
    employmentType,
    contractType: draft.employment.contractType.value ?? (employmentType === "hourly_contract" ? "Hourly contract" : null),
    commitment,
    salaryRange: parsedSalary?.salaryRange ?? salaryRangeFromDraft(draft),
    salaryMin: parsedSalary?.minimum ?? draft.employment.compensation.minimum,
    salaryMax: parsedSalary?.maximum ?? draft.employment.compensation.maximum,
    salaryCurrency: parsedSalary?.currency ?? draft.employment.compensation.currency,
    salaryPeriod: parsedSalary?.period ?? draft.employment.compensation.period,
  };
}

function categorizeSkills(
  draft: AiJobAnalysisDraft,
  context: {
    allText: string;
    aiEvaluatorRole: boolean;
    noTechnicalBackground: boolean;
  }
) {
  const labels = uniqueStrings([
    ...draft.skills.core.map((skill) => skill.label),
    ...draft.skills.supporting.map((skill) => skill.label),
    ...draft.skills.preferred.map((skill) => skill.label),
    ...draft.skills.companyStackContext.map((skill) => skill.label),
  ]);
  return labels.map((label) => {
    const text = normalizeText(label);
    if (isEmploymentCondition(text)) {
      return { label, category: "employment_condition" as const, reason: "Çalışma/ücret/kontrat bilgisi skill değildir." };
    }
    if (isNegativeConstraint(text) || /no technical background required/.test(context.allText)) {
      if (isNegativeConstraint(text)) {
        return { label, category: "negative_constraint" as const, reason: "Negatif şart role/skill olarak ölçülmemeli." };
      }
    }
    if (isBackgroundContext(text)) {
      return { label, category: "background_context" as const, reason: "Geçmiş/alan bağlamı; ana teknik rol sinyali değildir." };
    }
    if (isFamiliarityPhrase(text)) {
      return { label, category: "preferred_skill" as const, reason: "Deneyim/familiarity ifadesi teknoloji değil, tercih edilen sinyaldir." };
    }
    if (isInterestOrAffinity(text)) {
      return { label, category: "interest_or_domain_affinity" as const, reason: "İlgi veya domain afinite sinyali; core skill yapılmamalı." };
    }
    if (context.aiEvaluatorRole && isAiToolOrModelReference(text)) {
      return { label, category: "supporting_skill" as const, reason: "AI/LLM araç farkındalığı evaluator rolünde destekleyici sinyal." };
    }
    if (isTechnology(text)) {
      return { label, category: "technology" as const, reason: "Açık teknoloji veya araç etiketi." };
    }
    return { label, category: "core_skill" as const, reason: "Rol göreviyle doğrudan ilişkili beceri." };
  });
}

function normalizeSkills(
  draft: AiJobAnalysisDraft,
  categories: ReturnType<typeof categorizeSkills>,
  context: {
    allText: string;
    aiEvaluatorRole: boolean;
    noTechnicalBackground: boolean;
    aiEngineeringEvidence: boolean;
  }
) {
  const blockedCore = new Set(
    categories
      .filter((item) =>
        ["employment_condition", "negative_constraint", "background_context", "interest_or_domain_affinity"].includes(item.category)
      )
      .map((item) => normalizeText(item.label))
  );
  const core = draft.skills.core
    .map((skill) => skill.label)
    .filter((label) => !blockedCore.has(normalizeText(label)))
    .filter((label) => !(context.aiEvaluatorRole && isAiToolOrModelReference(normalizeText(label))));
  const supporting = [
    ...draft.skills.supporting.map((skill) => skill.label),
    ...categories
      .filter((item) => item.category === "background_context" || item.category === "supporting_skill")
      .map((item) => item.label),
  ];
  const preferred = [
    ...draft.skills.preferred.map((skill) => skill.label),
    ...categories
      .filter((item) => item.category === "interest_or_domain_affinity" || item.category === "preferred_skill")
      .map((item) => item.label),
  ];
  const technologies = categories
    .filter((item) => item.category === "technology" || item.category === "supporting_skill")
    .map((item) => item.label)
    .filter((label) => !isEmploymentCondition(normalizeText(label)))
    .filter((label) => !isFamiliarityPhrase(normalizeText(label)));
  const explicitTechnologies = extractExplicitTechnologies(context.allText);
  const explicitRequiredMlSkills = extractExplicitRequiredMlSkills(context.allText);
  const explicitPreferredMlSkills = extractExplicitPreferredMlSkills(context.allText);

  if (context.aiEvaluatorRole && !context.aiEngineeringEvidence) {
    const preferredSignals = preferredSignalsForAiEvaluator(context.allText);
    return {
      coreSkills: uniqueStrings([
        "AI chatbot response evaluation",
        "Critical thinking",
        "Prompt crafting",
        "Structured written feedback",
        "Attention to detail",
        "Bias / safety risk detection",
        "Response evaluation",
        "Written communication",
        ...core
          .filter((label) => !isBackgroundContext(normalizeText(label)))
          .filter((label) => !isBareAiEvaluationRiskToken(normalizeText(label))),
      ]).slice(0, 10),
      supportingSkills: uniqueStrings([
        "AI tool / language model familiarity",
        "Evaluation guideline following",
        ...supporting.filter((label) => !isBackgroundContext(normalizeText(label))),
      ]).slice(0, 10),
      preferredSkills: uniqueStrings([
        ...preferredSignals,
        ...preferred,
        ...supporting.filter((label) => isBackgroundContext(normalizeText(label))),
      ].map(normalizePreferredChip)).filter((label) => !isBrokenConnectorChip(label)).slice(0, 10),
      technologies: uniqueStrings([
        "AI chatbot systems",
        "Language models",
        "Chat-based evaluation tools",
        ...technologies,
      ].map(normalizeTechnologyChip)).filter((label) => !isFamiliarityPhrase(normalizeText(label))).slice(0, 8),
    };
  }

  return {
    coreSkills: uniqueStrings([
      ...explicitRequiredMlSkills,
      ...core,
    ]).slice(0, 14),
    supportingSkills: uniqueStrings(supporting).slice(0, 12),
    preferredSkills: uniqueStrings([
      ...preferred,
      ...explicitPreferredMlSkills,
    ])
      .filter((skill) => !explicitRequiredMlSkills.some((required) => sameNormalized(required, skill)))
      .slice(0, 14),
    technologies: uniqueStrings([
      ...explicitTechnologies,
      ...technologies,
    ]).slice(0, 14),
  };
}

function productionMlSenioritySignals(text: string) {
  const patterns = [
    /\bproduction deployment\b|\bdeploy(?:ment)?\b|\bproductionize\b/,
    /\bcloud platforms?\b|\baws\b|\bgoogle cloud\b|\bgcp\b|\bazure\b/,
    /\bmlops\b|\bmodel monitoring\b|\bmonitoring\b|\blogging\b/,
    /\bci\/cd\b|\bcicd\b|\bcontinuous integration\b/,
    /\bmodel optimization\b|\bhyperparameter tuning\b/,
    /\bfeature engineering\b|\bdata preprocessing\b|\bmodel training\b/,
    /\bwork independently\b|\bindependent contract\b|\bindependent contractor\b|\bcontract work\b/,
    /\bend to end\b|\bpipeline ownership\b|\bproduction ml systems?\b/,
  ];
  return patterns.filter((pattern) => pattern.test(text)).length;
}

function extractExplicitTechnologies(text: string) {
  const technologies: string[] = [];
  const checks: Array<[RegExp, string]> = [
    [/\bpython\b/, "Python"],
    [/\btensorflow\b/, "TensorFlow"],
    [/\bpytorch\b/, "PyTorch"],
    [/\bsql\b/, "SQL"],
    [/(?:^|\s)r(?:\s|$)/, "R"],
    [/\baws\b|\bamazon web services\b/, "AWS"],
    [/\bgoogle cloud\b|\bgcp\b/, "Google Cloud"],
    [/\bazure\b|\bmicrosoft azure\b/, "Azure"],
    [/\bgit\b/, "Git"],
  ];
  for (const [pattern, label] of checks) {
    if (pattern.test(text)) technologies.push(label);
  }
  return technologies;
}

function extractExplicitRequiredMlSkills(text: string) {
  const skills: string[] = [];
  const checks: Array<[RegExp, string]> = [
    [/\bmachine learning\b|\bml engineer\b/, "Machine Learning"],
    [/\bmodel development\b|\bdevelop(?:ing)? machine learning models?\b/, "Model development"],
    [/\bmodel deployment\b|\bdeploy(?:ing)? (?:machine learning )?models?\b|\bproduction deployment\b/, "Model deployment"],
    [/\bdata preprocessing\b|\bpreprocess(?:ing)? data\b/, "Data preprocessing"],
    [/\bfeature engineering\b/, "Feature engineering"],
    [/\bmodel training\b|\btrain(?:ing)? (?:machine learning )?models?\b/, "Model training"],
    [/\bmodel optimization\b|\boptimizing models?\b/, "Model optimization"],
    [/\bstatistical modeling\b/, "Statistical modeling"],
    [/\bmlops\b/, "MLOps"],
    [/\bmodel monitoring\b|\bmonitor(?:ing)? models?\b/, "Model monitoring"],
    [/\bhyperparameter tuning\b/, "Hyperparameter tuning"],
  ];
  for (const [pattern, label] of checks) {
    if (pattern.test(text)) skills.push(label);
  }
  return skills;
}

function extractExplicitPreferredMlSkills(text: string) {
  const skills: string[] = [];
  const checks: Array<[RegExp, string]> = [
    [/\bcloud deployment\b|\bcloud platforms?\b|\baws\b|\bgoogle cloud\b|\bgcp\b|\bazure\b/, "Cloud deployment"],
    [/\bscalable inference\b|\binference\b/, "Scalable inference"],
    [/\blogging\b/, "Logging"],
    [/\bci\/cd\b|\bcicd\b|\bcontinuous integration\b/, "CI/CD"],
    [/\bexperiment tracking\b/, "Experiment tracking"],
    [/\bmodel drift\b|\bdrift detection\b/, "Model drift detection"],
    [/\bproduction ml systems?\b|\bproduction machine learning\b|\bproduction cloud platforms?\b|\bdeploy(?:ing)? models? to production\b/, "Production ML systems"],
    [/\bpipeline maintenance\b|\bmaintain(?:ing)? pipelines?\b|\bmaintain(?:ing)?.*workflows?\b/, "Pipeline maintenance"],
  ];
  for (const [pattern, label] of checks) {
    if (pattern.test(text)) skills.push(label);
  }
  return skills;
}

function synthesizeBusinessProblem({
  draft,
  rawText,
  roleFamily,
  aiEvaluatorRole,
  sector,
}: {
  draft: AiJobAnalysisDraft;
  rawText: string;
  roleFamily: string;
  aiEvaluatorRole: boolean;
  sector: string;
}) {
  if (aiEvaluatorRole) {
    return "AI ekipleri, chatbot ve LLM yanıtlarının doğruluk, faydalılık, ton, güvenlik, bias ve mantık hatası açısından tutarlı biçimde değerlendirilmesine ihtiyaç duyuyor. Bu rolde adayın farklı konuşma senaryolarında sorunları tespit edip yapılandırılmış, kanıta dayalı geri bildirim sunması bekleniyor.";
  }
  const text = normalizeText(rawText);
  if (sector === "Gaming" && roleFamily === "Backend") {
    return "Oyun backend ekibi, canlı oyuncu trafiğinde düşük gecikmeli ve güvenilir servis davranışını korumak zorunda. Adayın API, veri akışı, performans ve hata senaryolarını ürün etkisiyle birlikte düşünebilmesi bekleniyor.";
  }
  if (sector === "Logistics" || /\b(fleet|vehicle|yakıt|yakit|kilometre|km|transportation)\b/.test(text)) {
    return "Operasyon ekipleri araç, yakıt ve kilometre kayıtlarını daha tutarlı izleyebilen iç araçlara ihtiyaç duyuyor. Adayın UI, API, veri doğrulama ve hata durumlarını birlikte ele alan uygulanabilir bir çözüm yaklaşımı göstermesi bekleniyor.";
  }
  const responsibilities = draft.role.primaryResponsibilities.value ?? [];
  const cleaned = responsibilities
    .map(cleanListItem)
    .filter(Boolean)
    .slice(0, 3);
  if (cleaned.length) {
    return `Bu rolde ekip, ${cleaned.join(", ")} sorumluluklarını gerçek ürün bağlamında güvenilir şekilde yürütmek istiyor. Adayın teknik kararlarını rolün iş etkisiyle ilişkilendirerek açıklaması bekleniyor.`;
  }
  return draft.role.summary.value?.trim() || "Rolün gerçek iş bağlamı firma tarafından netleştirilmeli.";
}

function synthesizeSuccessProfile({
  draft,
  roleFamily,
  aiEvaluatorRole,
  coreSkills,
}: {
  draft: AiJobAnalysisDraft;
  roleFamily: string;
  aiEvaluatorRole: boolean;
  coreSkills: string[];
}) {
  if (aiEvaluatorRole) {
    return "Aday, AI chatbot yanıtlarını objektif biçimde değerlendirir; doğruluk, faydalılık, ton, güvenlik ve bias sorunlarını gerekçelendirerek açıklar. Zorlayıcı promptlar tasarlayabilir ve araştırma ekiplerine uygulanabilir, yapılandırılmış geri bildirim sunar.";
  }
  const current = draft.role.successExpectation.value?.trim() ?? "";
  if (!current || /^Aday\s+[A-Z][^,]+,\s*/.test(current) || /alanlarında kanıt temelli açıklama yapabilmelidir/i.test(current)) {
    return `Aday, ${roleFamily} rolünün ana sorumluluklarını ${coreSkills.slice(0, 4).join(", ") || "rol becerileri"} üzerinden açıklayabilmeli; kararlarını edge-case, kalite ve iş etkisiyle gerekçelendirebilmelidir.`;
  }
  return current;
}

function resolveMeasuredAreas(roleFamily: string, aiEvaluatorRole: boolean) {
  if (aiEvaluatorRole) {
    return [
      "LLM output evaluation",
      "AI failure mode reasoning",
      "Defect, risk, bias and safety analysis",
      "Structured feedback writing",
      "Prompt stress-test thinking",
    ];
  }
  if (roleFamily === "Full-stack") {
    return ["Full-stack feature flow", "API and UI behavior", "Data validation", "Error handling"];
  }
  if (roleFamily === "Backend") {
    return ["API/service behavior", "Data access", "Validation and error handling"];
  }
  return [];
}

function skillAtlasAreasFor(
  roleFamily: string,
  aiEvaluatorRole: boolean
): (typeof SKILL_ATLAS_AREAS)[number][] {
  if (aiEvaluatorRole) {
    return [
      "Problem çözme ve algoritmik düşünme",
      "Test ve kalite farkındalığı",
      "Teknik iletişim ve karar açıklama",
    ];
  }
  if (roleFamily === "Full-stack") {
    return [
      "API ve veri akışı",
      "Framework kullanımı",
      "Veri tabanı / veri modelleme",
      "Test ve kalite farkındalığı",
    ];
  }
  return [];
}

function evaluationPrioritiesFor(
  roleFamily: string,
  aiEvaluatorRole: boolean
): (typeof EVALUATION_PRIORITIES)[number][] {
  if (aiEvaluatorRole) return ["Kalite", "Teknik iletişim"];
  if (roleFamily === "Full-stack") return ["Kalite", "Ürün mantığı", "Test"];
  return [];
}

function normalizeResponsibilities(draft: AiJobAnalysisDraft, aiEvaluatorRole: boolean) {
  if (aiEvaluatorRole) {
    return [
      "AI chatbotlarla farklı konu ve senaryolarda konuşmalar yürütür.",
      "Yanıtları doğruluk, faydalılık, ton, güvenlik ve bias açısından değerlendirir.",
      "Mantık hatası, yanlış bilgi ve zayıf ifade problemlerini işaretler.",
      "Zorlayıcı promptlar hazırlayarak model sınırlarını test eder.",
      "Bulgularını yapılandırılmış ve gerekçeli geri bildirim olarak sunar.",
    ];
  }
  return (draft.role.firstMonthActivities.value ?? draft.role.primaryResponsibilities.value ?? [])
    .map(cleanListItem)
    .filter(Boolean)
    .slice(0, 8);
}

function normalizeRoleTitle(title: string, aiEvaluatorRole: boolean) {
  if (aiEvaluatorRole && /chatbot/i.test(title)) return title.replace(/\s+/g, " ").trim();
  return title;
}

function resolveProductType(draft: AiJobAnalysisDraft, aiEvaluatorRole: boolean) {
  if (aiEvaluatorRole && !draft.companyContext.productType.value) {
    return "AI chatbot evaluation and response quality workflows";
  }
  return draft.companyContext.productType.value ?? "";
}

function normalizeTargetUsers(draft: AiJobAnalysisDraft, aiEvaluatorRole: boolean) {
  const current = draft.companyContext.targetUsers.value ?? [];
  if (current.length) return current;
  return aiEvaluatorRole ? ["AI research teams", "LLM product teams"] : [];
}

function normalizeCompanyDescription(
  draft: AiJobAnalysisDraft,
  aiEvaluatorRole: boolean,
  rawText: string
) {
  const current = draft.companyContext.companyDescription.value?.trim() ?? "";
  if (aiEvaluatorRole && (!current || isGenericAiEvaluationCompanyDescription(current))) {
    return synthesizeAiEvaluationCompanyDescription(draft, rawText);
  }
  if (current) return current;
  if (aiEvaluatorRole) {
    return synthesizeAiEvaluationCompanyDescription(draft, rawText);
  }
  return "";
}

function synthesizeAiEvaluationCompanyDescription(
  draft: AiJobAnalysisDraft,
  rawText: string
) {
  const companyName = draft.companyContext.postingCompanyName.value?.trim();
  const text = normalizeText(rawText);
  const org = companyName ? `${companyName},` : "Bu organizasyon,";
  const remoteContract = /\b(remote|hourly contract|contract|freelance|uzaktan)\b/.test(text)
    ? " remote ve kontrat bazlı"
    : "";
  return `${org} araştırma ekipleri için AI chatbot yanıtlarının doğruluk, faydalılık, ton, güvenlik, bias ve genel kalite açısından değerlendirilmesine destek olan${remoteContract} AI değerlendirme işleri sunar. Bu rol, farklı konuşma senaryolarından structured feedback üreterek model yanıt kalitesini iyileştirme bağlamında değerlendirilir.`;
}

function isGenericAiEvaluationCompanyDescription(value: string) {
  const text = normalizeText(value);
  if (!text) return true;
  return (
    /\bai focused organization\b/.test(text) ||
    /\bai response quality and evaluation context inferred\b/.test(text) ||
    (/\bai\b/.test(text) &&
      /\b(remote|contract|organization|company)\b/.test(text) &&
      !/\b(research teams?|chatbot response|accuracy|helpfulness|safety|bias|structured feedback)\b/.test(text))
  );
}

function buildWarnings(input: {
  noTechnicalBackground: boolean;
  aiEvaluatorRole: boolean;
  aiEngineeringEvidence: boolean;
  employerMismatch: boolean;
  employment: JobAutofillNormalizedDraft["employment"];
  skillCategories: JobAutofillNormalizedDraft["skillCategories"];
  draft: AiJobAnalysisDraft;
}): JobAutofillWarning[] {
  const warnings: JobAutofillWarning[] = [];
  if (input.noTechnicalBackground && input.aiEvaluatorRole && !input.aiEngineeringEvidence) {
    warnings.push({
      code: "no_technical_background_engineering_guard",
      severity: "warning",
      message:
        "İlanda teknik geçmiş gerekmiyor sinyali var; rol AI Engineering yerine AI Evaluation olarak normalize edildi.",
    });
  }
  if (input.aiEvaluatorRole && !input.aiEngineeringEvidence) {
    warnings.push({
      code: "ai_evaluation_not_ai_engineering",
      severity: "info",
      message:
        "AI/LLM sinyalleri model yanıtı değerlendirme bağlamında; build/train/deploy mühendislik kanıtı olmadan AI Engineering'e yükseltilmedi.",
    });
  }
  if (input.employerMismatch) {
    warnings.push({
      code: "employer_account_mismatch",
      severity: "warning",
      message: "İlandaki işveren adı hesap şirketinden farklı; firma bağlamı override edilmeden review için işaretlendi.",
    });
  }
  if (input.employment.salaryRange || input.employment.commitment || input.employment.employmentType) {
    warnings.push({
      code: "employment_terms_not_skills",
      severity: "info",
      message: "Ücret, saat ve kontrat bilgileri skill listesine değil pratik işe alım alanlarına aktarıldı.",
    });
  }
  if (input.skillCategories.some((item) => item.category === "background_context")) {
    warnings.push({
      code: "background_not_core_skill",
      severity: "info",
      message: "Writing/journalism/education gibi geçmiş bilgileri core teknik skill yapılmadı.",
    });
  }
  return warnings;
}

function hasAiEvaluatorSignal(text: string) {
  return /\b(ai chatbot tester|chatbot tester|ai response evaluator|llm evaluator|model response evaluator|response quality|rate ai responses|evaluate ai responses|evaluate chatbot responses|evaluate model responses|chatbot responses|llm responses|helpfulness|structured feedback|bias|safety|prompt stress|stress test prompt|challenging prompts)\b/.test(text);
}

function hasNoTechnicalBackgroundSignal(text: string) {
  return /\b(no technical background required|no prior technical experience required|no coding required|technical background is not required|engineering background is not required|without technical background)\b/.test(text);
}

function hasAiEngineeringEvidence(text: string) {
  return /\b(build|develop|deploy|train|fine tune|fine tuning|mlops|model code|python|pytorch|tensorflow|data pipeline|rag implementation|backend api|api implementation|productionize|feature implementation|systems design|sql|training data generation)\b/.test(text);
}

function hasFullStackSignal(text: string) {
  const title = /\b(full stack|fullstack|end to end)\b/.test(text);
  const frontend = /\b(frontend|front end|react|next\.?js|html|css|responsive ui)\b/.test(text);
  const backend = /\b(backend|back end|node\.?js|nestjs|api|service based)\b/.test(text);
  return title || (frontend && backend);
}

function hasStrongDbaSignal(text: string, title: string) {
  const normalizedTitle = normalizeText(title);
  if (/\b(dba|database administrator|database administration)\b/.test(normalizedTitle)) return true;
  const signals = [
    /\bbackup\b|\brecovery\b/,
    /\breplication\b|\bfailover\b|\bha cluster\b|\bpatroni\b/,
    /\bmonitoring\b|\bon call\b|\bincident\b/,
    /\binstance configuration\b|\bpatching\b|\bupgrades\b|\bcapacity planning\b/,
    /\bdatabase security administration\b|\boracle administration\b|\bpostgresql administration\b/,
  ].filter((pattern) => pattern.test(text)).length;
  return signals >= 2 && /\bdatabase\b/.test(text);
}

function uiRoleFamilyFallback(
  family: string | null,
  title: string | null,
  specialization: string | null
): (typeof ROLE_FAMILIES)[number] {
  const text = normalizeText([family, title, specialization].filter(Boolean).join(" "));
  if (/\b(full stack|fullstack)\b/.test(text)) return "Full-stack";
  if (/\b(frontend|front end|react|ui)\b/.test(text)) return "Frontend";
  if (/\b(backend|back end|java|spring|api)\b/.test(text)) return "Backend";
  if (/\b(database administration|dba)\b/.test(text)) return "DevOps/Platform";
  if (/\b(devops|sre|platform|kubernetes)\b/.test(text)) return "DevOps/Platform";
  if (/\b(data|analytics|analyst|sql)\b/.test(text)) return "Data/Analytics";
  if (/\b(qa|test automation)\b/.test(text)) return "QA/Test Automation";
  if (/\b(ai engineering|machine learning|ml engineer)\b/.test(text)) return "AI Engineering";
  return "Other";
}

function parseSalary(rawText: string) {
  const text = rawText.replace(/\u2013|\u2014/g, "-");
  const match =
    text.match(/(?:\$|usd\s*)\s*(\d+(?:[.,]\d+)?)\s*-\s*(?:\$|usd\s*)?\s*(\d+(?:[.,]\d+)?)\s*(?:usd)?\s*(?:\/|per\s*)?(hour|hr|month|monthly|year|yearly)?/i) ??
    text.match(/(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)\s*(usd|\$|eur|try)\s*(?:\/|per\s*)?(hour|hr|month|monthly|year|yearly)?/i);
  if (!match) return null;
  const minimum = Number(match[1].replace(",", "."));
  const maximum = Number(match[2].replace(",", "."));
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) return null;
  const currencyMatch = text.match(/\b(usd|eur|try)\b|\$/i);
  const currency = currencyMatch?.[0] === "$" ? "USD" : (currencyMatch?.[0] ?? "USD").toUpperCase();
  const periodRaw = match[3] ?? match[4] ?? "hour";
  const period = /month/i.test(periodRaw) ? "monthly" : /year/i.test(periodRaw) ? "yearly" : "hourly";
  return {
    minimum,
    maximum,
    currency,
    period,
    salaryRange: `${minimum}-${maximum} ${currency}/${period === "hourly" ? "hour" : period}`,
  };
}

function parseCommitment(rawText: string) {
  const text = rawText.replace(/\u2013|\u2014/g, "-");
  const match = text.match(/(\d+)\s*(?:-|to)\s*(\d+)\s*(?:hours?|hrs?)\s*(?:\/|per\s*)?week/i);
  if (!match) return null;
  return `${match[1]}-${match[2]} hours/week`;
}

function salaryRangeFromDraft(draft: AiJobAnalysisDraft) {
  const c = draft.employment.compensation;
  if (c.minimum === null && c.maximum === null) return null;
  const amount = c.minimum !== null && c.maximum !== null && c.minimum !== c.maximum
    ? `${c.minimum}-${c.maximum}`
    : `${c.minimum ?? c.maximum}`;
  return `${amount} ${c.currency ?? ""} ${c.period ?? ""} ${c.grossOrNet === "unknown" ? "" : c.grossOrNet}`.trim();
}

function evidenceTextForNormalizer(draft: AiJobAnalysisDraft) {
  const raw = draft.rawOpenAiSnapshot;
  return uniqueStrings([
    raw.conciseSummary,
    raw.company.postingCompanyName.value ?? "",
    raw.company.sector.value ?? "",
    raw.company.productType.value ?? "",
    raw.company.companyDescription.value ?? "",
    raw.roleFrame.explicitTitle.value ?? "",
    raw.roleFrame.primaryRole.displayLabel,
    raw.roleFrame.primaryRole.roleFamily,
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

function isEmploymentCondition(text: string) {
  return /\b(remote|onsite|hybrid|contract|hourly|salary|usd|eur|try|per hour|hours per week|hours week|full time|part time|freelance|independent contractor)\b/.test(text);
}

function isFamiliarityPhrase(text: string) {
  return /\b(experience with|familiarity with|hands on experience|worked with|background with|knowledge of)\b/.test(text);
}

function isNegativeConstraint(text: string) {
  return /\b(no technical background|required not|not required|no coding)\b/.test(text);
}

function isBackgroundContext(text: string) {
  return /\b(journalism|education|academic|research background|writing background|editing background|teacher|linguistics|humanities|creative writing)\b/.test(text);
}

function isInterestOrAffinity(text: string) {
  return /\b(interest|interested|curiosity|affinity|enthusiasm|ethics|responsible ai|ai safety|mobile puzzle games|domain interest)\b/.test(text);
}

function isAiToolOrModelReference(text: string) {
  return /\b(ai tools?|language models?|llm|chatgpt|claude|gemini|chatbot|large language model)\b/.test(text);
}

function isBareAiEvaluationRiskToken(text: string) {
  return /^(bias|safety|tone|hallucination|accuracy|helpfulness)$/.test(text);
}

function preferredSignalsForAiEvaluator(text: string) {
  const signals: string[] = [];
  if (/\b(experience with|familiarity with|hands on experience).*?\b(ai tools?|language models?|llm|chatbot)\b/.test(text)) {
    signals.push("Experience with AI tools or language models");
  }
  if (/\b(backgrounds? in|background in).*\b(writing|editing|journalism|education|research)\b/.test(text)) {
    signals.push("Background in writing / journalism / education / research");
  }
  if (/\b(interest|interested|curiosity).*\b(ethics|safety|responsible ai)\b/.test(text)) {
    signals.push("Interest in ethics / safety / responsible AI development");
  }
  return signals;
}

function normalizePreferredChip(value: string) {
  const text = normalizeText(value);
  if (isBrokenConnectorChip(value)) return "";
  if (/\b(experience with|familiarity with|hands on experience).*?\b(ai tools?|language models?|llm|chatbot)\b/.test(text)) {
    return "Experience with AI tools or language models";
  }
  if (/\b(backgrounds? in|background in|writing background|journalism|education|research)\b/.test(text)) {
    return "Background in writing / journalism / education / research";
  }
  if (/\b(ethics|safety|responsible ai|ai ethics interest)\b/.test(text)) {
    return "Interest in ethics / safety / responsible AI development";
  }
  return value.replace(/^\s*(?:or|veya|ya da)\s+/i, "").replace(/\s+/g, " ").trim();
}

function normalizeTechnologyChip(value: string) {
  const text = normalizeText(value);
  if (/\b(chat based evaluation|evaluation tools?)\b/.test(text)) return "Chat-based evaluation tools";
  if (/\b(ai chatbot|chatbot systems?)\b/.test(text)) return "AI chatbot systems";
  if (/\b(language models?|llm)\b/.test(text)) return "Language models";
  return value.replace(/\s+/g, " ").trim();
}

function isBrokenConnectorChip(value: string) {
  return /^\s*(?:or|veya|ya da)\s+\S+/i.test(value.trim()) || normalizeText(value).split(" ").length <= 1 && /\b(bias|safety|research|journalism|education)\b/.test(normalizeText(value));
}

function isTechnology(text: string) {
  if (text === "r") return true;
  return /\b(javascript|typescript|react|next\.?js|node\.?js|nestjs|html|css|java|spring|python|tensorflow|pytorch|sql|mssql|postgresql|mysql|mongodb|docker|aws|google cloud|gcp|azure|git|api|rest|vector db|rag|embeddings?|llm|ai tools?|language models?|data analysis tools?|analytics tools?)\b/.test(text);
}

function cleanListItem(value: string) {
  return value
    .replace(/\s+/g, " ")
    .replace(/^[\s"'“”‘’.,:;!?-]+|[\s"'“”‘’]+$/g, "")
    .trim();
}

function uniqueStrings(values: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const cleaned = cleanListItem(value);
    if (!cleaned) continue;
    const key = normalizeText(cleaned);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

function sameNormalized(a: string, b: string) {
  return normalizeText(a) === normalizeText(b);
}

function normalizeText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[_/+-]+/g, " ")
    .replace(/[^a-z0-9#. ]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
