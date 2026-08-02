import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SKILL_AREAS } from "@/data/mock/skill-areas";
import { scenarioDataPackSchema } from "@/lib/scenario-data-pack";
import type {
  CandidateApplication,
  DynamicFollowUpAnswer,
  DynamicScenarioAnswer,
  Evaluation,
  ExperienceLevel,
  EvidenceConfidence,
  EvaluationSource,
  EnglishRoleFitEvaluation,
  EnglishRoleFitQuestion,
  EnglishRoleFitAnswer,
  EnglishRoleFitConfig,
  CandidateEvidenceProfile,
  CandidateReferenceSharingConsent,
  LevelFit,
  SeniorReviewCase,
  SkillArea,
  SkillAreaEvaluation,
  ScenarioTemplate,
  WorkStyleScale,
} from "@/types";

const roleSlug = "product-frontend-developer";

const fallbackScenarioTemplate: ScenarioTemplate = {
  title: "Ürün listeleme ekranında filtreleme hatası",
  stack: "React + TypeScript",
  dataSource: "REST API",
  expectedTime: "~10 dakika",
  description:
    "Bir SaaS panelinde ürün listeleme ekranı var. Ekranda ürün listesi, kategori filtresi, arama input'u, loading state ve hata mesajı bulunuyor. Veriler REST API üzerinden geliyor.",
  reportedProblems: [
    "Kategori filtresi seçildiğinde liste bazen yanlış güncelleniyor.",
    "Bazen eski veri ekranda kalıyor.",
    "Bazen loading state doğru çalışmıyor.",
  ],
  expectedFromCandidate: [
    "Sorunun muhtemel kaynaklarını açıklaması",
    "Nasıl debug edeceğini anlatması",
    "Kalıcı çözüm önermesi",
    "Gerekirse kod örneği sunması",
  ],
};

type CandidateRecord = Awaited<ReturnType<typeof findCandidateRecord>>;
type CandidateListRecord = Awaited<ReturnType<typeof listCandidateRecords>>[number];

const fallbackEvaluation: Evaluation = {
  segment: "C",
  overallFit: 0,
  evidenceConfidence: "LOW",
  summary: "Başvuru alındı. Manuel değerlendirme bekliyor.",
  strengths: ["Başvuru tamamlandı"],
  risks: ["Henüz değerlendirme yapılmadı"],
  interviewQuestions: ["Adayın teknik kanıtları manuel değerlendirmede netleştirilecek."],
  skillAreaScores: Object.fromEntries(
    SKILL_AREAS.map((area) => [
      area.key,
      { score: 0, confidence: "LOW", evidenceNote: "" },
    ])
  ) as Record<SkillArea, SkillAreaEvaluation>,
  nedaCandidateCommentShort: "",
  nedaCandidateCommentDetailed: "",
  targetRoleLevel: undefined,
  estimatedCandidateLevel: undefined,
  levelFit: undefined,
  seniorityExplanation: "",
  seniorityInterviewCheckpoints: [],
  scoreBreakdown: {},
  englishEvaluation: undefined,
  ownershipConfidence: undefined,
  aiUsageDeclared: undefined,
  aiUsageExplanation: undefined,
  ownershipSummary: undefined,
  showAiUsageToCompany: false,
  miniVerificationRequired: false,
  miniVerificationPriority: "LOW",
  miniVerificationReason: "",
  miniVerificationQuestions: [],
  miniVerificationStatus: "NOT_INVITED",
  miniVerificationResult: "NOT_ASSESSED",
  miniVerificationNote: undefined,
  evaluationSource: "MANUAL",
  evaluationConfigVersion: undefined,
  assessmentPromptVersion: undefined,
  reportPromptVersion: undefined,
  modelName: undefined,
};

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function asWorkStyleAnswers(value: unknown): Record<string, WorkStyleScale> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, WorkStyleScale>;
}

function asLabelValueArray(value: unknown): Array<{ label: string; value: string }> {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is { label: string; value: string } =>
      !!item &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).label === "string" &&
      typeof (item as Record<string, unknown>).value === "string"
  );
}

function asDynamicScenarioAnswerArray(
  value: unknown
): DynamicScenarioAnswer[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const record = item as Record<string, unknown>;
    if (typeof record.label !== "string" || typeof record.value !== "string") {
      return [];
    }
    const rawParts = record.parts;
    const parts =
      rawParts && typeof rawParts === "object" && !Array.isArray(rawParts)
        ? Object.fromEntries(
            Object.entries(rawParts).filter(
              (entry): entry is [string, string] =>
                entry[0].trim().length > 0 && typeof entry[1] === "string"
            )
          )
        : undefined;
    return [
      {
        label: record.label,
        value: record.value,
        ...(typeof record.answerSectionId === "string" &&
        record.answerSectionId.trim()
          ? { answerSectionId: record.answerSectionId.trim() }
          : {}),
        ...(parts && Object.keys(parts).length > 0 ? { parts } : {}),
      },
    ];
  });
}

function asDynamicFollowUpArray(value: unknown): DynamicFollowUpAnswer[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is DynamicFollowUpAnswer =>
      !!item &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).question === "string" &&
      typeof (item as Record<string, unknown>).answer === "string"
  );
}

function asEnglishQuestionArray(value: unknown): EnglishRoleFitQuestion[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is EnglishRoleFitQuestion =>
      !!item &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).id === "string" &&
      typeof (item as Record<string, unknown>).prompt === "string"
  );
}

function asEnglishAnswerArray(value: unknown): EnglishRoleFitAnswer[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is EnglishRoleFitAnswer =>
      !!item &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).id === "string" &&
      typeof (item as Record<string, unknown>).prompt === "string" &&
      typeof (item as Record<string, unknown>).answer === "string"
  );
}

function asEnglishRoleFitConfig(value: unknown): EnglishRoleFitConfig | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  return {
    enabled: Boolean(raw.enabled),
    useCases: asStringArray(raw.useCases),
    intensity:
      raw.intensity === "STANDARD" || raw.intensity === "STRONG"
        ? raw.intensity
        : "SHORT",
    scoreImpact:
      raw.scoreImpact === "OVERALL_5" || raw.scoreImpact === "OVERALL_10"
        ? raw.scoreImpact
        : "REPORT_ONLY",
    voiceInterviewLanguageMode:
      raw.voiceInterviewLanguageMode === "TURKISH_PLUS_ONE_ENGLISH" ||
      raw.voiceInterviewLanguageMode === "FULL_ENGLISH"
        ? raw.voiceInterviewLanguageMode
        : "TURKISH",
  };
}

function asEnglishEvaluation(value: unknown): EnglishRoleFitEvaluation | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as EnglishRoleFitEvaluation;
  return typeof raw.enabled === "boolean" ? raw : undefined;
}

function asScenarioPackageContext(
  value: unknown
): CandidateApplication["scenarioPackage"] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const job = raw.jobAnalysis as Record<string, unknown> | undefined;
  const arrayFromSnapshot = (key: string) => asSnapshotStringArray(raw[key]);
  return {
    id: typeof raw.id === "string" ? raw.id : undefined,
    templateId: typeof raw.templateId === "string" ? raw.templateId : undefined,
    templateVersion:
      typeof raw.templateVersion === "string" ? raw.templateVersion : undefined,
    evaluationConfigVersion:
      typeof raw.evaluationConfigVersion === "string"
        ? raw.evaluationConfigVersion
        : undefined,
    selectionTags: arrayFromSnapshot("selectionTagsJson"),
    scenarioMode:
      typeof raw.scenarioMode === "string" ? raw.scenarioMode : undefined,
    title: typeof raw.title === "string" ? raw.title : undefined,
    variant: typeof raw.variant === "string" ? raw.variant : undefined,
    scenarioType:
      typeof raw.scenarioType === "string" ? raw.scenarioType : undefined,
    difficulty: typeof raw.difficulty === "string" ? raw.difficulty : undefined,
    estimatedDurationMinutes:
      typeof raw.estimatedDurationMinutes === "number"
        ? raw.estimatedDurationMinutes
        : undefined,
    rubricProfile:
      typeof raw.rubricProfile === "string" ? raw.rubricProfile : undefined,
    companyContext:
      typeof raw.companyContext === "string" ? raw.companyContext : undefined,
    problemContext:
      typeof raw.problemContext === "string" ? raw.problemContext : undefined,
    reportedProblems: arrayFromSnapshot("reportedProblemJson"),
    candidateTask:
      typeof raw.candidateTask === "string" ? raw.candidateTask : undefined,
    answerFields: arrayFromSnapshot("answerFieldsJson"),
    measuredSkillAreas: arrayFromSnapshot("measuredSkillAreasJson"),
    testedSkills: arrayFromSnapshot("testedSkillsJson"),
    supportingSkills: arrayFromSnapshot("supportingSkillsJson"),
    expectedStrongSignals: arrayFromSnapshot("expectedStrongSignalsJson"),
    weakSignals: arrayFromSnapshot("weakSignalsJson"),
    followUpQuestions: arrayFromSnapshot("followUpQuestionsJson"),
    companyExplanation:
      typeof raw.companyExplanation === "string"
        ? raw.companyExplanation
        : undefined,
    seniorReviewCase:
      raw.seniorReviewCaseJson && typeof raw.seniorReviewCaseJson === "string"
        ? asSeniorReviewCase(parseJson(raw.seniorReviewCaseJson))
        : asSeniorReviewCase(raw.seniorReviewCaseJson),
    scenarioDataPack:
      typeof raw.scenarioDataPackJson === "string"
        ? asScenarioDataPack(parseJson(raw.scenarioDataPackJson))
        : asScenarioDataPack(raw.scenarioDataPackJson),
    scenarioDataPackVersion:
      typeof raw.scenarioDataPackVersion === "string"
        ? raw.scenarioDataPackVersion
        : undefined,
    scenarioDataPackHash:
      typeof raw.scenarioDataPackHash === "string"
        ? raw.scenarioDataPackHash
        : undefined,
    candidateSkillProfile: asCandidateSkillProfile(raw.candidateSkillProfile),
    englishRoleFit: asEnglishRoleFitConfig(raw.englishRoleFit),
    jobAnalysis: job
      ? {
          id: typeof job.id === "string" ? job.id : undefined,
          jobTitle:
            typeof job.jobTitle === "string" ? job.jobTitle : undefined,
          roleFamily:
            typeof job.roleFamily === "string" ? job.roleFamily : undefined,
          seniority:
            typeof job.seniority === "string" ? job.seniority : undefined,
          companyName:
            typeof job.companyName === "string" ? job.companyName : undefined,
          sector: typeof job.sector === "string" ? job.sector : undefined,
          productType:
            typeof job.productType === "string" ? job.productType : undefined,
          englishModuleEnabled: Boolean(job.englishModuleEnabled),
          englishModuleUseCases: asStringArray(job.englishModuleUseCases),
          englishModuleIntensity:
            job.englishModuleIntensity === "STANDARD" ||
            job.englishModuleIntensity === "STRONG"
              ? job.englishModuleIntensity
              : "SHORT",
          englishScoreImpact:
            job.englishScoreImpact === "OVERALL_5" ||
            job.englishScoreImpact === "OVERALL_10"
              ? job.englishScoreImpact
              : "REPORT_ONLY",
          voiceInterviewLanguageMode:
            job.voiceInterviewLanguageMode === "TURKISH_PLUS_ONE_ENGLISH" ||
            job.voiceInterviewLanguageMode === "FULL_ENGLISH"
              ? job.voiceInterviewLanguageMode
              : "TURKISH",
        }
      : undefined,
  };
}

function asCandidateSkillProfile(
  value: unknown
): CandidateApplication["candidateSkillProfile"] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const raw = value as Record<string, unknown>;
  const testedSkills = asStringArray(raw.testedSkills);
  const selectedMappedTestedSkills = asStringArray(
    raw.selectedMappedTestedSkills
  ).length
    ? asStringArray(raw.selectedMappedTestedSkills)
    : asStringArray(raw.selectedTestedSkills);
  const normalizedMapped = selectedMappedTestedSkills.filter((skill) =>
    testedSkills.some((tested) => sameSkill(tested, skill))
  );
  const ratio =
    typeof raw.coreSkillMatchRatio === "number"
      ? raw.coreSkillMatchRatio
      : typeof raw.testedSkillMatchRatio === "number"
      ? raw.testedSkillMatchRatio
      : testedSkills.length
        ? normalizedMapped.length / testedSkills.length
        : null;
  const selectedSupportingSkills = asStringArray(raw.selectedSupportingSkills)
    .length
    ? asStringArray(raw.selectedSupportingSkills)
    : asStringArray(raw.supportingSkills);
  return {
    displayedSkillOptions: asDisplayedSkillOptions(raw.displayedSkillOptions),
    displayedCoreSkillOptions: asDisplayedSkillOptions(
      raw.displayedCoreSkillOptions
    ),
    displayedSupportingSkillOptions: asDisplayedSkillOptions(
      raw.displayedSupportingSkillOptions
    ),
    selectedSkillOptionIds: asStringArray(raw.selectedSkillOptionIds),
    selectedCandidateSkillOptionIds: asStringArray(
      raw.selectedCandidateSkillOptionIds
    ),
    selectedCoreSkillOptionIds: asStringArray(raw.selectedCoreSkillOptionIds),
    selectedSupportingSkillOptionIds: asStringArray(
      raw.selectedSupportingSkillOptionIds
    ),
    testedSkills,
    selectedMappedTestedSkills: normalizedMapped,
    selectedTestedSkills: normalizedMapped,
    coreSkillMatchRatio: ratio,
    coreSkillMatchScore:
      typeof raw.coreSkillMatchScore === "number"
        ? raw.coreSkillMatchScore
        : typeof raw.requiredSkillMatchScore === "number"
          ? raw.requiredSkillMatchScore
          : ratio === null
            ? null
            : Math.round(ratio * 100),
    testedSkillMatchRatio: ratio,
    requiredSkillMatchScore:
      typeof raw.requiredSkillMatchScore === "number"
        ? raw.requiredSkillMatchScore
        : ratio === null
          ? null
          : Math.round(ratio * 100),
    selectedSupportingSkills,
    supportingSkills: selectedSupportingSkills,
    supportingSkillsScored: false,
    coreSkillScoreImpact:
      typeof raw.coreSkillScoreImpact === "number"
        ? raw.coreSkillScoreImpact
        : undefined,
    scoreImpact:
      typeof raw.scoreImpact === "number" ? raw.scoreImpact : undefined,
  };
}

function asDisplayedSkillOptions(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  return value
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const raw = item as Record<string, unknown>;
      return typeof raw.id === "string" && typeof raw.label === "string"
        ? { id: raw.id, label: raw.label }
        : null;
    })
    .filter((item): item is { id: string; label: string } => Boolean(item));
}

function asScenarioDataPack(value: unknown) {
  const result = scenarioDataPackSchema.safeParse(value);
  return result.success ? result.data : undefined;
}

function sameSkill(left: string, right: string) {
  return left.toLocaleLowerCase("tr-TR") === right.toLocaleLowerCase("tr-TR");
}

function asSeniorReviewCase(value: unknown): SeniorReviewCase | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const raw = value as Record<string, unknown>;
  const junior = raw.juniorOrMidSolution as Record<string, unknown> | undefined;
  if (
    typeof raw.caseTitle !== "string" ||
    typeof raw.caseContext !== "string" ||
    !junior
  ) {
    return undefined;
  }
  return {
    caseTitle: raw.caseTitle,
    caseContext: raw.caseContext,
    juniorOrMidSolution: {
      authorLevel:
        typeof junior.authorLevel === "string" ? junior.authorLevel : "Junior",
      summary: typeof junior.summary === "string" ? junior.summary : "",
      answerSections: asLabelValueArray(junior.answerSections),
    },
    knownIssuesForEvaluator: asStringArray(raw.knownIssuesForEvaluator),
    reviewInstructions: asStringArray(raw.reviewInstructions),
  };
}

function asSnapshotStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return asStringArray(value);
  if (typeof value !== "string") return [];
  return asStringArray(parseJson(value));
}

function mapSkillAreaScores(
  evaluation: NonNullable<CandidateListRecord["evaluation"]>
) {
  const scores = { ...fallbackEvaluation.skillAreaScores };
  for (const row of evaluation.skillAreaScores) {
    scores[row.skillArea.key as SkillArea] = {
      score: row.score,
      confidence: row.confidence as EvidenceConfidence,
      evidenceNote: row.evidenceNote,
    };
  }
  return scores;
}

function mapEvaluation(
  evaluation: CandidateListRecord["evaluation"]
): Evaluation {
  if (!evaluation) return fallbackEvaluation;

  return {
    segment: evaluation.segment as Evaluation["segment"],
    overallFit: evaluation.overallFit,
    evidenceConfidence:
      evaluation.evidenceConfidence as Evaluation["evidenceConfidence"],
    summary: evaluation.summary,
    strengths: asStringArray(parseJson(evaluation.strengths)),
    risks: asStringArray(parseJson(evaluation.risks)),
    interviewQuestions: asStringArray(parseJson(evaluation.interviewQuestions)),
    skillAreaScores: mapSkillAreaScores(evaluation),
    nedaCandidateCommentShort: evaluation.nedaCandidateCommentShort,
    nedaCandidateCommentDetailed: evaluation.nedaCandidateCommentDetailed,
    targetRoleLevel: normalizePilotTargetRoleLevel(
      evaluation.targetRoleLevel ?? undefined
    ),
    estimatedCandidateLevel: normalizeEstimatedCandidateLevel(
      evaluation.estimatedCandidateLevel ?? undefined
    ),
    levelFit: (evaluation.levelFit as LevelFit | null) ?? undefined,
    seniorityExplanation: evaluation.seniorityExplanation,
    seniorityInterviewCheckpoints: asStringArray(
      parseJson(evaluation.seniorityInterviewCheckpoints)
    ),
    scoreBreakdown: {
      technicalScenarioScore: evaluation.technicalScenarioScore ?? undefined,
      skillConsistencyScore: evaluation.skillConsistencyScore ?? undefined,
      githubEvidenceScore: evaluation.githubEvidenceScore ?? undefined,
      motivationScore: evaluation.motivationScore ?? undefined,
      workStyleScore: evaluation.workStyleScore ?? undefined,
      ownershipScore: evaluation.ownershipScore,
      englishFitScore: asEnglishEvaluation(
        parseJson(evaluation.englishEvaluationJson ?? "")
      )?.score,
    },
    englishEvaluation: asEnglishEvaluation(
      parseJson(evaluation.englishEvaluationJson ?? "")
    ),
    ownershipConfidence:
      (evaluation.ownershipConfidence as EvidenceConfidence | null) ??
      undefined,
    aiUsageDeclared: evaluation.aiUsageDeclared ?? undefined,
    aiUsageExplanation: evaluation.aiUsageExplanation ?? undefined,
    ownershipSummary: evaluation.ownershipSummary ?? undefined,
    showAiUsageToCompany: evaluation.showAiUsageToCompany,
    miniVerificationRequired: evaluation.miniVerificationRequired,
    miniVerificationPriority:
      (evaluation.miniVerificationPriority as Evaluation["miniVerificationPriority"]) ??
      "LOW",
    miniVerificationReason: evaluation.miniVerificationReason,
    miniVerificationQuestions: asStringArray(
      parseJson(evaluation.miniVerificationQuestions)
    ),
    miniVerificationStatus:
      (evaluation.miniVerificationStatus as Evaluation["miniVerificationStatus"]) ??
      "NOT_INVITED",
    miniVerificationResult:
      (evaluation.miniVerificationResult as Evaluation["miniVerificationResult"]) ??
      "NOT_ASSESSED",
    miniVerificationNote: evaluation.miniVerificationNote ?? undefined,
    evaluationSource: evaluation.evaluationSource as EvaluationSource,
    evaluationConfigVersion: evaluation.evaluationConfigVersion ?? undefined,
    assessmentPromptVersion: evaluation.assessmentPromptVersion ?? undefined,
    reportPromptVersion: evaluation.reportPromptVersion ?? undefined,
    modelName: evaluation.modelName ?? undefined,
  };
}

function normalizePilotTargetRoleLevel(value: string | undefined) {
  const trimmed = value?.trim();
  if (!trimmed || /product frontend developer/i.test(trimmed)) return "Junior";
  return trimmed;
}

function normalizeEstimatedCandidateLevel(value: string | undefined) {
  const trimmed = value?.trim();
  if (trimmed === "Junior") return "Junior / Junior+";
  return trimmed || undefined;
}

function mapCandidate(row: CandidateListRecord): CandidateApplication {
  const scenarioPackageSnapshot = row.scenarioPackageSnapshotJson
    ? asScenarioPackageContext(parseJson(row.scenarioPackageSnapshotJson))
    : undefined;
  return {
    id: row.id,
    userId: row.userId ?? undefined,
    candidateProfileId: row.candidateProfileId ?? undefined,
    applicationSource: row.applicationSource,
    scenarioPackageId: row.scenarioPackageId ?? undefined,
    jobAnalysisId: row.jobAnalysisId ?? undefined,
    companyProfileId: row.companyProfileId ?? undefined,
    scenarioPackage: scenarioPackageSnapshot,
    dynamicScenarioAnswers: asDynamicScenarioAnswerArray(
      parseJson(row.dynamicScenarioAnswersJson)
    ),
    dynamicFollowUpAnswers: asDynamicFollowUpArray(
      parseJson(row.dynamicFollowUpAnswersJson)
    ),
    englishQuestionSet: asEnglishQuestionArray(
      parseJson(row.englishQuestionSetJson)
    ),
    englishAnswers: asEnglishAnswerArray(parseJson(row.englishAnswersJson)),
    fullName: row.fullName,
    email: row.email,
    normalizedEmail: row.normalizedEmail ?? undefined,
    phone: row.phone ?? undefined,
    normalizedPhone: row.normalizedPhone ?? undefined,
    candidateEvidenceProfile: mapCandidateEvidenceProfile(row.candidateProfile),
    linkedinUrl: row.linkedinUrl ?? undefined,
    githubUrl: row.githubUrl ?? undefined,
    experienceLevel: row.experienceLevel as ExperienceLevel,
    appliedAt: row.appliedAt.toISOString(),
    archivedAt: row.archivedAt?.toISOString(),
    archivedBy: row.archivedBy ?? undefined,
    archiveReason: row.archiveReason ?? undefined,
    archiveReasonNote: row.archiveReasonNote ?? undefined,
    excludedFromReevaluation: row.excludedFromReevaluation,
    isTestApplication: row.isTestApplication,
    selectedSkills: asStringArray(
      parseJson(row.selectedSkills)
    ) as CandidateApplication["selectedSkills"],
    supportingSkills: asStringArray(
      parseJson(row.supportingSkills)
    ) as CandidateApplication["supportingSkills"],
    candidateSkillProfile:
      scenarioPackageSnapshot?.candidateSkillProfile ??
      fallbackCandidateSkillProfile(
        asStringArray(parseJson(row.selectedSkills)),
        asStringArray(parseJson(row.supportingSkills))
      ),
    scenario: {
      problemAnalysis: row.scenarioProblemAnalysis,
      debuggingApproach: row.scenarioDebuggingApproach,
      proposedSolution: row.scenarioProposedSolution,
      codeSnippet: row.scenarioCodeSnippet ?? undefined,
    },
    technicalFollowUp: {
      criticalDecision: row.followUpCriticalDecision ?? undefined,
      tradeoffChoice: row.followUpTradeoffChoice ?? undefined,
      reproductionPlan: row.followUpReproductionPlan ?? undefined,
      aiUsage: row.followUpAiUsage ?? undefined,
    },
    githubProject: {
      repoUrl: row.githubProjectRepoUrl,
      note: row.githubProjectNote ?? undefined,
    },
    motivation: row.motivation,
    workStyleAnswers: asWorkStyleAnswers(parseJson(row.workStyleAnswers)),
    status:
      row.status === "ARCHIVED"
        ? "ARCHIVED"
        : row.evaluation
          ? "evaluated"
          : (row.status as CandidateApplication["status"]),
    evaluation: mapEvaluation(row.evaluation),
  };
}

function mapCandidateEvidenceProfile(
  profile: CandidateListRecord["candidateProfile"]
): CandidateEvidenceProfile | undefined {
  if (!profile) return undefined;
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    phone: profile.phone ?? undefined,
    normalizedPhone: profile.normalizedPhone ?? undefined,
    location: profile.location ?? undefined,
    preferredWorkModel: profile.preferredWorkModel ?? undefined,
    salaryExpectationMin: profile.salaryExpectationMin ?? undefined,
    salaryExpectationMax: profile.salaryExpectationMax ?? undefined,
    salaryCurrency: profile.salaryCurrency ?? undefined,
    salaryVisible: profile.salaryVisible,
    availabilityType: profile.availabilityType ?? undefined,
    availabilityDate: profile.availabilityDate?.toISOString(),
    githubUrl: profile.githubUrl ?? undefined,
    linkedinUrl: profile.linkedinUrl ?? undefined,
    portfolioUrl: profile.portfolioUrl ?? undefined,
    projectNote: profile.projectNote ?? undefined,
    references: profile.references.map((reference) => ({
      id: reference.id,
      fullName: reference.fullName,
      company: reference.company ?? undefined,
      title: reference.title ?? undefined,
      relationship: reference.relationship ?? undefined,
      email: reference.email ?? undefined,
      phone: reference.phone ?? undefined,
      note: reference.note ?? undefined,
      sharingConsent: normalizeReferenceSharingConsent(reference.sharingConsent),
    })),
  };
}

function normalizeReferenceSharingConsent(
  value: string
): CandidateReferenceSharingConsent {
  if (
    value === "ON_REQUEST" ||
    value === "SHARE_WITH_APPLIED_COMPANIES" ||
    value === "HIDDEN"
  ) {
    return value;
  }
  return "HIDDEN";
}

function fallbackCandidateSkillProfile(
  testedSkills: string[],
  supportingSkills: string[]
): CandidateApplication["candidateSkillProfile"] {
  return {
    testedSkills,
    displayedSkillOptions: [],
    displayedCoreSkillOptions: [],
    displayedSupportingSkillOptions: [],
    selectedSkillOptionIds: [],
    selectedCandidateSkillOptionIds: [],
    selectedCoreSkillOptionIds: [],
    selectedSupportingSkillOptionIds: [],
    selectedMappedTestedSkills: [],
    selectedTestedSkills: [],
    coreSkillMatchRatio: null,
    coreSkillMatchScore: null,
    testedSkillMatchRatio: null,
    requiredSkillMatchScore: null,
    selectedSupportingSkills: supportingSkills,
    supportingSkills,
    supportingSkillsScored: false,
  };
}

function includeEvaluation() {
  return {
    candidateProfile: {
      include: {
        references: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
        },
      },
    },
    evaluation: {
      include: {
        skillAreaScores: {
          include: { skillArea: true },
        },
      },
    },
  } as const;
}

async function listCandidateRecords() {
  return prisma.candidateApplication.findMany({
    where: {
      role: { slug: roleSlug },
      archivedAt: null,
      status: { notIn: ["ARCHIVED", "DELETED"] },
    },
    orderBy: { appliedAt: "desc" },
    include: includeEvaluation(),
  });
}

async function listAdminCandidateRecords() {
  return prisma.candidateApplication.findMany({
    orderBy: { appliedAt: "desc" },
    include: includeEvaluation(),
  });
}

async function listCandidateRecordsByJobAnalysis(
  jobAnalysisId: string,
  options: { includeArchived?: boolean } = {}
) {
  return prisma.candidateApplication.findMany({
    where: {
      jobAnalysisId,
      ...(options.includeArchived
        ? {}
        : {
            archivedAt: null,
            status: { notIn: ["ARCHIVED", "DELETED"] },
          }),
    },
    orderBy: { appliedAt: "desc" },
    include: includeEvaluation(),
  });
}

async function findCandidateRecord(id: string) {
  return prisma.candidateApplication.findUnique({
    where: { id },
    include: includeEvaluation(),
  });
}

export async function getCandidates(): Promise<CandidateApplication[]> {
  const rows = await listCandidateRecords();
  return rows.map(mapCandidate);
}

export async function getAdminCandidates(): Promise<CandidateApplication[]> {
  const rows = await listAdminCandidateRecords();
  return rows.map(mapCandidate);
}

export async function getCandidatesByJobAnalysisId(
  jobAnalysisId: string,
  options: { includeArchived?: boolean } = {}
): Promise<CandidateApplication[]> {
  const rows = await listCandidateRecordsByJobAnalysis(jobAnalysisId, options);
  return rows.map(mapCandidate);
}

export async function getScenarioTemplate(): Promise<ScenarioTemplate> {
  const scenario = await prisma.scenario.findFirst({
    where: { role: { slug: roleSlug } },
    orderBy: { slug: "asc" },
  });

  if (!scenario) return fallbackScenarioTemplate;

  const facts = asLabelValueArray(parseJson(scenario.facts));
  const valueFor = (label: string) =>
    facts.find((fact) => fact.label.toLowerCase() === label.toLowerCase())
      ?.value;

  return {
    ...fallbackScenarioTemplate,
    title: scenario.title || fallbackScenarioTemplate.title,
    stack: valueFor("Stack") ?? fallbackScenarioTemplate.stack,
    dataSource: valueFor("Veri kaynağı") ?? fallbackScenarioTemplate.dataSource,
    expectedTime:
      valueFor("Beklenen süre")?.replace("dk", "dakika") ??
      fallbackScenarioTemplate.expectedTime,
  };
}

export async function getCandidateById(
  id: string
): Promise<CandidateApplication | null> {
  const row = await findCandidateRecord(id);
  return row ? mapCandidate(row) : null;
}

export async function requireCandidateById(id: string) {
  const candidate = await getCandidateById(id);
  if (!candidate) notFound();
  return candidate;
}

export async function getAdminRubricDebugJsonByCandidateId(id: string) {
  const evaluation = await prisma.evaluation.findUnique({
    where: { candidateId: id },
    select: { rubricDebugJson: true },
  });

  return evaluation?.rubricDebugJson ?? null;
}

export async function getDefaultRole() {
  return prisma.role.findUnique({
    where: { slug: roleSlug },
  });
}

export async function requireDefaultRole() {
  const role = await getDefaultRole();
  if (!role) {
    throw new Error(
      "Default role not found. Run `npx prisma db seed` before using the MVP."
    );
  }
  return role;
}
