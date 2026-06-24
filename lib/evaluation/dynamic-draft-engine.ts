import { SKILL_AREAS } from "@/data/mock/skill-areas";
import type {
  CandidateApplication,
  Evaluation,
  EvaluationSegment,
  EvidenceConfidence,
  LevelFit,
  MiniVerificationPriority,
  SkillArea,
  SkillAreaEvaluation,
} from "@/types";
import type {
  DraftEvaluationOptions,
  DraftEvaluationResult,
  RubricDebugJson,
} from "@/lib/evaluation/draft-engine";
import {
  createSeniorReviewDraftEvaluationWithDebug,
  isSeniorReviewApplication,
} from "@/lib/evaluation/senior-review-engine";
import { buildCandidateSkillSelectionOptions } from "@/lib/candidate-skill-options";
import { parseAiUsageDeclaration } from "@/lib/evaluation/ai-usage";
import {
  applyEnglishScoreToOverall,
  evaluateEnglishRoleFit,
  normalizeEnglishRoleFitConfig,
  type EnglishRoleFitConfig,
  type EnglishRoleFitEvaluation,
} from "@/lib/english-role-fit";

const CONFIG_VERSION = "dynamic-scenario-rubric-v1.1-calibrated";
const GITHUB_REPOSITORY_ANALYZED = false;

const WEIGHTS = {
  technicalScenarioScore: 0.7,
  skillConsistencyScore: 0.05,
  githubEvidenceScore: 0,
  motivationScore: 0.1,
  workStyleScore: 0.05,
} as const;

type ScoreResult = {
  score: number;
  hits: string[];
  misses: string[];
  breakdown?: Record<string, number>;
  maxBreakdown?: Record<string, number>;
  caps?: string[];
  expectedStrongSignalsMatched?: string[];
  weakSignalsDetected?: string[];
  suppressedWeakSignals?: string[];
  signalConflictResolutionApplied?: boolean;
};

type CandidateSkillMatchResult = {
  displayedSkillOptions?: Array<{ id: string; label: string }>;
  displayedCoreSkillOptions?: Array<{ id: string; label: string }>;
  displayedSupportingSkillOptions?: Array<{ id: string; label: string }>;
  selectedSkillOptionIds: string[];
  selectedCandidateSkillOptionIds: string[];
  selectedCoreSkillOptionIds: string[];
  selectedSupportingSkillOptionIds: string[];
  testedSkills: string[];
  selectedMappedTestedSkills: string[];
  selectedTestedSkills: string[];
  coreSkillMatchRatio: number | null;
  coreSkillMatchScore: number | null;
  coreSkillScoreImpact: number;
  testedSkillMatchRatio: number | null;
  requiredSkillMatchScore: number | null;
  scoreImpact: number;
  selectedSupportingSkills: string[];
  supportingSkills: string[];
  supportingSkillsScored: false;
  note: string;
};

type DynamicWeightedOverallFitInput = {
  technicalScenarioScore: number;
  skillConsistencyScore: number;
  githubEvidenceScore: number;
  motivationScore: number;
  workStyleScore: number;
  ownershipBoost: number;
  candidateSkillMatchBoost: number;
};

type DynamicWeightedOverallFitResult = {
  baseTotalBeforeBoost: number;
  rawOverallFit: number;
  overallFit: number;
  capsApplied: string[];
};

type DynamicContext = {
  packageId?: string;
  jobAnalysisId?: string;
  companyName: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  sector: string;
  productType: string;
  scenarioTitle: string;
  scenarioType: string;
  rubricProfile: string;
  companyContext: string;
  problemContext: string;
  reportedProblems: string[];
  candidateTask: string;
  measuredSkillAreas: string[];
  testedSkills: string[];
  supportingSkills: string[];
  expectedStrongSignals: string[];
  weakSignals: string[];
  followUpQuestions: string[];
  englishRoleFit: EnglishRoleFitConfig;
};

type OwnershipResult = {
  score: number | null;
  status: "measured" | "not_measured";
  confidence: EvidenceConfidence;
  hits: string[];
  misses: string[];
  signals: string[];
  risks: string[];
  summary: string;
  aiUsageDeclared: boolean | "unknown";
  aiUsageExplanation?: string;
};

type OwnershipAlignment =
  | "aligned"
  | "partial"
  | "mismatch"
  | "not_measured";

type VerificationRecommendation = {
  required: boolean;
  priority: MiniVerificationPriority;
  reason: string;
  questions: string[];
  triggeredRules: string[];
  verificationType:
    | "standard_top_candidate_review"
    | "evidence_gap"
    | "ownership_risk"
    | "technical_inconsistency"
    | "technical_evidence_missing"
    | "not_required";
  verificationLabel: string;
  verificationReasonCategory:
    | "standard_review"
    | "github_or_project_evidence_gap"
    | "ownership_missing"
    | "ownership_weak"
    | "technical_ownership_mismatch"
    | "technical_evidence_weak"
    | "insufficient_technical_evidence"
    | "not_required";
  isStandardTopCandidateReview: boolean;
  isRiskBasedVerification: boolean;
};

export function isDynamicScenarioApplication(candidate: CandidateApplication) {
  return (
    candidate.applicationSource === "READY_SCENARIO_PACKAGE" ||
    Boolean(candidate.scenarioPackageId) ||
    Boolean(candidate.scenarioPackage?.id)
  );
}

export function calculateDynamicWeightedOverallFit(
  input: DynamicWeightedOverallFitInput
): DynamicWeightedOverallFitResult {
  const baseTotalBeforeBoost = Math.round(
    input.technicalScenarioScore * WEIGHTS.technicalScenarioScore +
      input.skillConsistencyScore * WEIGHTS.skillConsistencyScore +
      input.githubEvidenceScore * WEIGHTS.githubEvidenceScore +
      input.motivationScore * WEIGHTS.motivationScore +
      input.workStyleScore * WEIGHTS.workStyleScore
  );
  const rawOverallFit = clampScore(
    baseTotalBeforeBoost +
      input.ownershipBoost +
      input.candidateSkillMatchBoost
  );
  const capsApplied: string[] = [];
  const overallFit =
    input.technicalScenarioScore < 45 && rawOverallFit > 64
      ? (capsApplied.push("weak_dynamic_technical_evidence_overall_cap_64"),
        64)
      : input.technicalScenarioScore < 60 && rawOverallFit > 79
        ? (capsApplied.push("limited_dynamic_technical_evidence_overall_cap_79"),
          79)
        : rawOverallFit;

  return {
    baseTotalBeforeBoost,
    rawOverallFit,
    overallFit,
    capsApplied,
  };
}

// Deterministic dynamic scenario evaluator v1. No AI/model calls.
export function createDynamicDraftEvaluationWithDebug(
  candidate: CandidateApplication,
  options: DraftEvaluationOptions = {}
): DraftEvaluationResult {
  if (isSeniorReviewApplication(candidate)) {
    return createSeniorReviewDraftEvaluationWithDebug(candidate, options);
  }

  const context = buildDynamicContext(candidate);
  const technicalQuality = dynamicScenarioEvidenceQuality(candidate);
  const technical = scoreDynamicTechnicalScenario(candidate, context);
  const skillConsistency = scoreDynamicSkillConsistency(candidate, context);
  const github = scoreDynamicGithubEvidence(candidate, context);
  const motivation = scoreDynamicMotivation(candidate, context);
  const workStyle = scoreDynamicWorkStyle(candidate, context);
  const ownership = scoreDynamicOwnership(candidate, context, technical.score);
  const ownershipAlignment = determineOwnershipAlignment(
    technical.score,
    ownership
  );
  const ownershipBoost =
    ownership.status === "measured" &&
    technical.score >= 80 &&
    (ownership.score ?? 0) >= 75 &&
    !ownershipAlignment.inconsistencyDetected
      ? 2
      : 0;
  const candidateSkillMatch = scoreCandidateSkillMatch(candidate, context);
  const weightedOverallFit = calculateDynamicWeightedOverallFit({
    technicalScenarioScore: technical.score,
    skillConsistencyScore: skillConsistency.score,
    githubEvidenceScore: github.score,
    motivationScore: motivation.score,
    workStyleScore: workStyle.score,
    ownershipBoost,
    candidateSkillMatchBoost: candidateSkillMatch.scoreImpact,
  });
  const englishEvaluationBase = evaluateEnglishRoleFit({
    config: context.englishRoleFit,
    questionSet: candidate.englishQuestionSet ?? [],
    answers: candidate.englishAnswers ?? [],
    roleFamily: context.roleFamily,
    technicalContextText: [
      context.scenarioTitle,
      context.scenarioType,
      context.companyContext,
      context.problemContext,
      context.reportedProblems.join(" "),
      context.candidateTask,
      dynamicScenarioText(candidate),
    ].join(" "),
  });
  const englishOverall = applyEnglishScoreToOverall({
    baseOverallFit: weightedOverallFit.overallFit,
    englishEvaluation: englishEvaluationBase,
  });
  const englishEvaluation: EnglishRoleFitEvaluation = {
    ...englishEvaluationBase,
    weightedContribution: englishOverall.contribution,
  };
  const rawOverallFit = weightedOverallFit.rawOverallFit;
  const overallFit = englishOverall.overallFit;
  const capsApplied = [...weightedOverallFit.capsApplied];
  if (englishOverall.contribution !== 0) {
    capsApplied.push("english_role_fit_bounded_overall_adjustment");
  }
  let segment = segmentForScore(overallFit);
  if (
    segment === "C" &&
    isStrongJuniorDataBoundaryEligible({
      candidate,
      context,
      technical,
      overallFit,
      ownershipAlignment,
      technicalQuality,
    })
  ) {
    segment = "B";
    capsApplied.push("data_strong_junior_boundary_segment_b");
  }
  if (
    segment === "C" &&
    isSeniorMetricReportingBoundaryEligible({
      candidate,
      context,
      technical,
      overallFit,
      ownershipAlignment,
      technicalQuality,
    })
  ) {
    segment = "B";
    capsApplied.push("senior_metric_reporting_boundary_segment_b");
  }
  if (
    segment === "C" &&
    isStrongJuniorEngineeringBoundaryEligible({
      candidate,
      context,
      technical,
      overallFit,
      ownershipAlignment,
      technicalQuality,
    })
  ) {
    segment = "B";
    capsApplied.push("engineering_strong_junior_boundary_segment_b");
  }
  const confidence = determineDynamicEvidenceConfidence({
    technical,
    skillConsistency,
    github,
    ownership,
    ownershipAlignment,
  });
  const verification = buildDynamicVerification({
    context,
    segment,
    overallFit,
    confidence: confidence.confidence,
    technical,
    github,
    ownership,
    ownershipAlignment,
    evaluatedRank: options.evaluatedRank,
  });
  const skillAreaScores = buildDynamicSkillAreaScores({
    context,
    technical,
    skillConsistency,
    github,
    workStyle,
  });
  const strengths = buildDynamicStrengths({
    context,
    technical,
    skillConsistency,
    github,
    ownership,
  });
  const risks = buildDynamicRisks({
    context,
    technical,
    skillConsistency,
    github,
    ownership,
    ownershipAlignment,
  });
  const interviewQuestions = buildDynamicInterviewQuestions({
    context,
    technical,
    ownership,
    ownershipAlignment,
  });
  const estimatedCandidateLevel = estimateDynamicCandidateLevel(
    technical.score,
    skillConsistency.score,
    ownership.score
  );
  const levelFit = levelFitFor(estimatedCandidateLevel, overallFit);
  const debugJson = buildDynamicDebugJson({
    candidate,
    context,
    segment,
    overallFit,
    rawOverallFit,
    capsApplied,
    confidenceReason: confidence.reason,
    technicalQuality,
    technical,
    skillConsistency,
    github,
    motivation,
    workStyle,
    ownership,
    ownershipAlignment,
    ownershipBoost,
    candidateSkillMatch,
    englishEvaluation,
    englishOverallWeight: englishOverall.weight,
    verification,
    evidenceConfidence: confidence.confidence,
  });

  const evaluation: Evaluation = {
    segment,
    overallFit,
    evidenceConfidence: confidence.confidence,
    summary: buildDynamicSummary({
      candidate,
      context,
      segment,
      overallFit,
      technical,
      ownership,
    }),
    strengths,
    risks,
    interviewQuestions,
    skillAreaScores,
    nedaCandidateCommentShort: buildDynamicShortComment({
      context,
      technical,
      ownership,
      ownershipAlignment,
      overallFit,
    }),
    nedaCandidateCommentDetailed: buildDynamicDetailedComment({
      context,
      technical,
      skillConsistency,
      github,
      ownership,
      ownershipAlignment,
      evidenceConfidence: confidence.confidence,
      verification,
    }),
    targetRoleLevel: context.seniority || "Rol bazlı",
    estimatedCandidateLevel,
    levelFit,
    seniorityExplanation: `${context.jobTitle || "Bu rol"} için seviye sinyali teknik senaryo, test edilen beceri kanıtı ve çözümü sahiplenme cevapları birlikte okunarak oluşturuldu.`,
    seniorityInterviewCheckpoints: [
      `${context.scenarioTitle} senaryosunu uçtan uca kendi cümleleriyle açıklaması istenmeli.`,
      roleFamilyIncludes(context, "backend")
        ? "API, servis state, log ve veri modeli kararlarını hangi kanıta göre aldığı doğrulanmalı."
        : roleFamilyIncludes(context, "frontend")
          ? "State, API isteği, loading/error ve cache/stale data kararlarını nasıl verdiği doğrulanmalı."
          : "Frontend/backend veri akışı ve kalıcı çözüm kararları birlikte doğrulanmalı.",
      "Destekleyici yeteneklerin bu modülde doğrudan test edilmediği unutulmamalı.",
    ],
    scoreBreakdown: {
      technicalScenarioScore: technical.score,
      skillConsistencyScore: skillConsistency.score,
      githubEvidenceScore: github.score,
      motivationScore: motivation.score,
      workStyleScore: workStyle.score,
      ownershipScore: ownership.score,
      englishFitScore: englishEvaluation.enabled
        ? englishEvaluation.score
        : undefined,
    },
    englishEvaluation: englishEvaluation.enabled ? englishEvaluation : undefined,
    ownershipConfidence: ownership.confidence,
    aiUsageDeclared:
      ownership.aiUsageDeclared === "unknown"
        ? undefined
        : ownership.aiUsageDeclared
          ? "Evet"
          : "Hayır",
    aiUsageExplanation: ownership.aiUsageExplanation,
    ownershipSummary: ownership.summary,
    showAiUsageToCompany: false,
    miniVerificationRequired: verification.required,
    miniVerificationPriority: verification.priority,
    miniVerificationReason: verification.reason,
    miniVerificationQuestions: dedupeQuestions(verification.questions),
    miniVerificationStatus: "NOT_INVITED",
    miniVerificationResult: "NOT_ASSESSED",
    miniVerificationNote: undefined,
    evaluationSource: "RUBRIC_DRAFT",
    evaluationConfigVersion: CONFIG_VERSION,
    assessmentPromptVersion: undefined,
    reportPromptVersion: undefined,
    modelName: undefined,
  };

  logDynamicDraftDebug(debugJson);
  return { evaluation, debugJson };
}

function buildDynamicContext(candidate: CandidateApplication): DynamicContext {
  const pack = candidate.scenarioPackage;
  const job = pack?.jobAnalysis;
  return {
    packageId: candidate.scenarioPackageId ?? pack?.id,
    jobAnalysisId: candidate.jobAnalysisId ?? job?.id,
    companyName: job?.companyName ?? "Firma",
    jobTitle: job?.jobTitle ?? "Dinamik senaryo rolü",
    roleFamily: job?.roleFamily ?? inferRoleFamily(pack?.rubricProfile ?? ""),
    seniority: job?.seniority ?? candidate.experienceLevel,
    sector: job?.sector ?? "",
    productType: job?.productType ?? "",
    scenarioTitle: pack?.title ?? "Dinamik teknik senaryo",
    scenarioType: pack?.scenarioType ?? "Senaryo paketi",
    rubricProfile: pack?.rubricProfile ?? "dynamic-scenario-v1",
    companyContext: pack?.companyContext ?? "",
    problemContext: pack?.problemContext ?? "",
    reportedProblems: pack?.reportedProblems ?? [],
    candidateTask: pack?.candidateTask ?? "",
    measuredSkillAreas: pack?.measuredSkillAreas ?? [],
    testedSkills: pack?.testedSkills?.length
      ? pack.testedSkills
      : candidate.selectedSkills,
    supportingSkills: pack?.supportingSkills ?? candidate.supportingSkills ?? [],
    expectedStrongSignals: pack?.expectedStrongSignals ?? [],
    weakSignals: pack?.weakSignals ?? [],
    followUpQuestions: pack?.followUpQuestions ?? [],
    englishRoleFit: normalizeEnglishRoleFitConfig(pack?.englishRoleFit),
  };
}

function scoreDynamicTechnicalScenario(
  candidate: CandidateApplication,
  context: DynamicContext
): ScoreResult {
  const quality = dynamicScenarioEvidenceQuality(candidate);
  if (quality.missing || quality.invalid) {
    return {
      score: 6,
      hits: [],
      misses: [
        "Dinamik teknik senaryo cevabı değerlendirilebilir kanıt içermiyor.",
        "Yanıtlar boş, çok kısa veya anlamsız.",
      ].filter(Boolean) as string[],
      caps: [
        "dynamic_technical_missing_or_invalid_penalty",
        "insufficient_or_nonsense_evidence",
      ],
      expectedStrongSignalsMatched: [],
      weakSignalsDetected: [
        "Dinamik teknik senaryo cevabı değerlendirilebilir kanıt içermiyor.",
        "Yanıtlar boş, çok kısa veya anlamsız.",
      ],
      breakdown: {
        scenarioUnderstanding: 0,
        investigationApproach: 0,
        solutionDesign: 0,
        scenarioSpecificSignalMatch: 0,
        technicalCommunication: 0,
      },
      maxBreakdown: dynamicTechnicalMaxBreakdown(),
    };
  }

  const answers = dynamicScenarioAnswers(candidate);
  const text = dynamicScenarioText(candidate);
  const contextText = [
    context.companyContext,
    context.problemContext,
    context.reportedProblems.join(" "),
    context.candidateTask,
  ].join(" ");
  const roleSignals = roleSignalGroups(context);
  const hits: string[] = [];
  const misses: string[] = [];
  const add = (
    condition: boolean,
    points: number,
    hit: string,
    miss: string
  ) => {
    if (condition) {
      hits.push(hit);
      return points;
    }
    misses.push(miss);
    return 0;
  };

  const scenarioTermsTouched = keywordOverlapCount(text, contextText);
  let scenarioUnderstanding =
    add(
      scenarioTermsTouched >= 3 || matchesAny(text, roleSignals.context),
      7,
      "senaryo bağlamındaki ana belirtileri yakalıyor",
      "senaryo bağlamındaki ana belirtiler sınırlı"
    ) +
    add(
      hasBusinessImpact(text, context),
      5,
      "iş/ürün etkisini teknik problemle ilişkilendiriyor",
      "iş/ürün etkisi zayıf"
    ) +
    add(
      matchesAny(text, roleSignals.systems),
      6,
      "ilgili sistem/komponentleri ayırt ediyor",
      "ilgili sistem/komponent ayrımı sınırlı"
    ) +
    add(
      hasRootCauseLanguage(text),
      7,
      "semptom ile kök neden ihtimalini ayırıyor",
      "semptom/kök neden ayrımı net değil"
    );

  let investigationApproach =
    add(
      matchesAny(text, roleSignals.investigation),
      7,
      "senaryo tipine uygun inceleme kanallarını öneriyor",
      "inceleme kanalları sınırlı"
    ) +
    add(
      hasSequenceLanguage(text),
      5,
      "kontrolleri sıralı bir süreç olarak anlatıyor",
      "kontrol süreci sıralı değil"
    ) +
    add(
      hasEvidenceBeforeFix(text),
      5,
      "çözüme gitmeden önce kanıt toplamayı öneriyor",
      "kanıt toplamadan çözüme atlıyor"
    ) +
    add(
      hasReproductionOrVerification(text),
      3,
      "reproduce/doğrulama adımı var",
      "reproduce/doğrulama adımı zayıf"
    );

  let solutionDesign =
    add(
      matchesAny(text, roleSignals.solution),
      9,
      "role/senaryoya uygun çözüm alanlarını ele alıyor",
      "çözüm senaryo bağlamına yeterince oturmuyor"
    ) +
    add(
      hasDurableSolution(text),
      6,
      "geçici fix yerine sürdürülebilir çözüm dili var",
      "sürdürülebilirlik sinyali sınırlı"
    ) +
    add(
      hasReliabilityOrConsistency(text, context),
      6,
      "güvenilirlik/tutarlılık risklerini ele alıyor",
      "güvenilirlik/tutarlılık riski zayıf"
    ) +
    add(
      hasTradeoffOrAlternative(text),
      4,
      "alternatif/trade-off farkındalığı var",
      "alternatif/trade-off farkındalığı sınırlı"
    );

  const rawStrongMatches = signalMatches(text, context.expectedStrongSignals);
  const rawWeakMatches = signalMatches(text, context.weakSignals);
  const signalResolution = resolveSignalConflicts({
    expectedStrongSignalsMatched: rawStrongMatches,
    weakSignalsDetected: rawWeakMatches,
    answerText: text,
    context,
  });
  const strongMatches = signalResolution.expectedStrongSignalsMatched;
  const weakMatches = signalResolution.weakSignalsDetected;
  let scenarioSpecificSignalMatch = clampScore(
    Math.min(15, strongMatches.length * 4 + Math.max(0, 4 - weakMatches.length))
  );
  if (strongMatches.length === 0) scenarioSpecificSignalMatch = Math.min(7, scenarioSpecificSignalMatch);

  let technicalCommunication =
    add(
      hasClearStructure(answers.map((answer) => answer.value)),
      5,
      "cevaplar okunabilir ve bölümlenmiş",
      "cevap yapısı kısa veya dağınık"
    ) +
    add(
      hasCauseEffectLanguage(text),
      5,
      "neden-sonuç akıl yürütmesi var",
      "neden-sonuç akıl yürütmesi sınırlı"
    ) +
    add(
      !isGenericText(text),
      3,
      "cevap genel iddia seviyesinde kalmıyor",
      "cevap genel iddia seviyesinde kalıyor"
    ) +
    add(
      hasDecisionExplanation(text),
      2,
      "teknik karar gerekçesi var",
      "teknik karar gerekçesi sınırlı"
    );

  const caps: string[] = [];
  const seniorMetricEvidence = isSeniorFullStackMetricReportingContext(context)
    ? seniorMetricReportingEvidenceProfile(text)
    : null;
  const dataEvidence = isDataAnalyticsContext(context)
    ? dataAnalyticsEvidenceProfile(text)
    : null;
  const engineeringJuniorEvidence = isJuniorEngineeringContext(context)
    ? juniorEngineeringEvidenceProfile(text, context)
    : null;
  if (seniorMetricEvidence) {
    if (
      seniorMetricEvidence.criticalSignalCount <= 2 &&
      scenarioUnderstanding > 18
    ) {
      scenarioUnderstanding = 18;
      caps.push("senior_metric_reporting_generic_understanding_cap_18");
    }
    if (
      seniorMetricEvidence.criticalSignalCount <= 3 &&
      investigationApproach > 14
    ) {
      investigationApproach = 14;
      caps.push("senior_metric_reporting_limited_investigation_cap_14");
    }
    if (
      !seniorMetricEvidence.hasMetricGovernance &&
      !seniorMetricEvidence.hasSharedReportingStandard &&
      solutionDesign > 14
    ) {
      solutionDesign = 14;
      caps.push("senior_metric_reporting_no_governance_solution_cap_14");
    }
    if (
      hasStrongSeniorMetricReportingEvidence(seniorMetricEvidence) &&
      scenarioSpecificSignalMatch >= 6 &&
      scenarioSpecificSignalMatch < 12
    ) {
      scenarioSpecificSignalMatch = 12;
      caps.push("senior_metric_reporting_signal_match_floor_12");
    } else if (
      seniorMetricEvidence.criticalSignalCount >= 5 &&
      scenarioSpecificSignalMatch >= 5 &&
      scenarioSpecificSignalMatch < 10
    ) {
      scenarioSpecificSignalMatch = 10;
      caps.push("senior_metric_reporting_signal_match_floor_10");
    } else if (
      seniorMetricEvidence.criticalSignalCount <= 2 &&
      scenarioSpecificSignalMatch > 6
    ) {
      scenarioSpecificSignalMatch = 6;
      caps.push("senior_metric_reporting_generic_signal_match_cap_6");
    }
  }
  if (dataEvidence) {
    const strongJuniorDataEvidence = hasStrongJuniorDataAnalyticsEvidence(dataEvidence);
    if (
      !dataEvidence.hasUserLevelReasoning &&
      !dataEvidence.hasMetricDefinition &&
      !dataEvidence.hasDashboardRawReconciliation &&
      scenarioUnderstanding > 16
    ) {
      scenarioUnderstanding = 16;
      caps.push("data_generic_dashboard_awareness_scenario_understanding_cap_16");
    } else if (
      (!dataEvidence.hasUserLevelReasoning || !dataEvidence.hasMetricDefinition) &&
      scenarioUnderstanding > 21
    ) {
      scenarioUnderstanding = 21;
      caps.push("data_partial_metric_or_user_reasoning_scenario_understanding_cap_21");
    }
    if (!dataEvidence.hasAdvancedFunnelLogic && investigationApproach > 15) {
      investigationApproach = 15;
      caps.push("data_funnel_transition_depth_investigation_cap_15");
    }
    if (!dataEvidence.hasUserLevelReasoning && investigationApproach > 12) {
      investigationApproach = 12;
      caps.push("data_no_user_level_reasoning_investigation_cap_12");
    }
    if (
      (!dataEvidence.hasStrongMetricDefinition ||
        !dataEvidence.hasStrongDataValidation) &&
      solutionDesign > 15
    ) {
      solutionDesign = 15;
      caps.push("data_metric_validation_solution_cap_15");
    }
    if (
      !dataEvidence.hasMetricDefinition &&
      !dataEvidence.hasStrongDataValidation &&
      solutionDesign > 10
    ) {
      solutionDesign = 10;
      caps.push("data_no_metric_definition_solution_cap_10");
    }
    if (
      !strongJuniorDataEvidence &&
      (!dataEvidence.hasStrongSegmentLogic ||
        !dataEvidence.hasDurableDataQualityPlan) &&
      scenarioSpecificSignalMatch > 8
    ) {
      scenarioSpecificSignalMatch = 8;
      caps.push("data_partial_signal_match_cap_8");
    }
    if (
      strongJuniorDataEvidence &&
      scenarioSpecificSignalMatch >= 6 &&
      scenarioSpecificSignalMatch < 10
    ) {
      scenarioSpecificSignalMatch = 10;
      caps.push("data_strong_junior_signal_match_floor_10");
    }
    if (
      (!dataEvidence.hasUserLevelReasoning || !dataEvidence.hasMetricDefinition) &&
      scenarioSpecificSignalMatch > 5
    ) {
      scenarioSpecificSignalMatch = 5;
      caps.push("data_weak_user_or_metric_signal_match_cap_5");
    }
  }
  if (engineeringJuniorEvidence) {
    const strongFrontend = hasStrongJuniorFrontendEvidence(engineeringJuniorEvidence);
    const strongFullstack = hasStrongJuniorFullstackEvidence(engineeringJuniorEvidence);
    const shallowFrontend = isShallowJuniorFrontendAnswer(engineeringJuniorEvidence);
    if (strongFrontend || strongFullstack) {
      if (scenarioUnderstanding < 20) {
        scenarioUnderstanding = 20;
        caps.push("engineering_strong_junior_understanding_floor_20");
      }
      if (solutionDesign < 17) {
        solutionDesign = 17;
        caps.push("engineering_strong_junior_solution_floor_17");
      }
      if (technicalCommunication < 10) {
        technicalCommunication = 10;
        caps.push("engineering_strong_junior_communication_floor_10");
      }
    }
    if (shallowFrontend) {
      if (investigationApproach > 14) {
        investigationApproach = 14;
        caps.push("junior_frontend_shallow_investigation_cap_14");
      }
      if (solutionDesign > 12) {
        solutionDesign = 12;
        caps.push("junior_frontend_shallow_solution_cap_12");
      }
      if (scenarioSpecificSignalMatch > 6) {
        scenarioSpecificSignalMatch = 6;
        caps.push("junior_frontend_shallow_signal_match_cap_6");
      }
      if (technicalCommunication > 8) {
        technicalCommunication = 8;
        caps.push("junior_frontend_shallow_communication_cap_8");
      }
    }
  }
  let score = clampScore(
    scenarioUnderstanding +
      investigationApproach +
      solutionDesign +
      scenarioSpecificSignalMatch +
      technicalCommunication
  );

  if (!matchesAny(text, roleSignals.systems) && score > 70) {
    score = 70;
    caps.push("dynamic_missing_role_system_evidence_cap_70");
  }
  if (isGenericText(text) && score > 45) {
    score = 45;
    caps.push("dynamic_generic_answer_cap_45");
  }
  if (text.length < 300 && score > 62) {
    score = 62;
    caps.push("dynamic_short_answer_cap_62");
  }
  if (dataEvidence) {
    const criticalSignalCount = dataAnalyticsCriticalSignalCount(dataEvidence);
    if (
      dataEvidence.hasDashboardCountReliance &&
      !dataEvidence.hasUserLevelReasoning &&
      score > 55
    ) {
      score = 55;
      caps.push("data_dashboard_basic_counts_without_user_level_cap_55");
    }
    if (
      dataEvidence.hasCountStar &&
      !dataEvidence.hasCountDistinct &&
      !dataEvidence.hasUserLevelReasoning &&
      score > 55
    ) {
      score = 55;
      caps.push("data_count_star_without_unique_user_cap_55");
    }
    if (!dataEvidence.hasUserLevelReasoning && score > 60) {
      score = 60;
      caps.push("data_no_unique_user_reasoning_cap_60");
    }
    if (criticalSignalCount <= 2 && score > 55) {
      score = 55;
      caps.push("data_low_critical_signal_count_cap_55");
    } else if (criticalSignalCount <= 3 && score > 65) {
      score = 65;
      caps.push("data_limited_critical_signal_count_cap_65");
    }
    if (
      (!dataEvidence.hasStrongMetricDefinition ||
        !dataEvidence.hasStrongDataValidation ||
        !dataEvidence.hasAdvancedFunnelLogic) &&
      score > 82
    ) {
      score = 82;
      caps.push("data_missing_deep_metric_validation_cap_82");
    }
    if (
      dataEvidence.hasBasicSqlOnly &&
      !dataEvidence.hasDurableDataQualityPlan &&
      score > 78
    ) {
      score = 78;
      caps.push("data_basic_sql_without_durable_validation_cap_78");
    }
    if (hasMeaningfulJuniorDataAnalyticsEvidence(dataEvidence) && score >= 60 && score < 72) {
      score = 72;
      caps.push("data_meaningful_junior_evidence_floor_72");
    }
    if (hasStrongJuniorDataAnalyticsEvidence(dataEvidence) && score >= 72 && score < 85) {
      score = 85;
      caps.push("data_strong_junior_evidence_floor_85");
    }
    if (
      hasStrongJuniorDataAnalyticsEvidence(dataEvidence) &&
      !dataEvidence.hasDurableDataQualityPlan &&
      score > 85
    ) {
      score = 85;
      caps.push("data_strong_junior_without_durable_quality_cap_85");
    }
  }
  if (seniorMetricEvidence) {
    if (seniorMetricEvidence.criticalSignalCount <= 2 && score > 62) {
      score = 62;
      caps.push("senior_metric_reporting_low_signal_count_cap_62");
    }
    if (hasStrongSeniorMetricReportingEvidence(seniorMetricEvidence) && score >= 68 && score < 82) {
      score = 82;
      caps.push("senior_metric_reporting_architecture_evidence_floor_82");
    }
    if (
      hasStrongSeniorMetricReportingEvidence(seniorMetricEvidence) &&
      !hasCompleteSeniorMetricReportingEvidence(seniorMetricEvidence) &&
      score > 88
    ) {
      score = 88;
      caps.push("senior_metric_reporting_realistic_senior_cap_88");
    }
  }
  if (engineeringJuniorEvidence) {
    const strongFrontend = hasStrongJuniorFrontendEvidence(engineeringJuniorEvidence);
    const strongFullstack = hasStrongJuniorFullstackEvidence(engineeringJuniorEvidence);
    const shallowFrontend = isShallowJuniorFrontendAnswer(engineeringJuniorEvidence);
    if (shallowFrontend && score > 64) {
      score = 64;
      caps.push("junior_frontend_shallow_answer_technical_cap_64");
    } else if (
      engineeringJuniorEvidence.isFrontend &&
      !hasJuniorFrontendEvidenceOrdering(engineeringJuniorEvidence) &&
      !engineeringJuniorEvidence.hasSpecificFrontendTest &&
      !engineeringJuniorEvidence.hasSustainableFrontendSolution &&
      score > 68
    ) {
      score = 68;
      caps.push("junior_frontend_no_evidence_ordering_test_or_durable_solution_cap_68");
    }
    if ((strongFrontend || strongFullstack) && score >= 76 && score < 80) {
      score = 80;
      caps.push("engineering_strong_junior_evidence_floor_80");
    }
    if ((strongFrontend || strongFullstack) && score > 88) {
      score = 88;
      caps.push("engineering_strong_junior_realistic_cap_88");
    }
  }

  return {
    score,
    hits: dedupeSignals([...hits, ...strongMatches]),
    misses: dedupeSignals([
      ...misses,
      ...weakMatches,
    ]),
    caps,
    expectedStrongSignalsMatched: strongMatches,
    weakSignalsDetected: weakMatches,
    suppressedWeakSignals: signalResolution.suppressedWeakSignals,
    signalConflictResolutionApplied:
      signalResolution.suppressedWeakSignals.length > 0,
    breakdown: {
      scenarioUnderstanding,
      investigationApproach,
      solutionDesign,
      scenarioSpecificSignalMatch,
      technicalCommunication,
    },
    maxBreakdown: dynamicTechnicalMaxBreakdown(),
  };
}

function scoreDynamicSkillConsistency(
  candidate: CandidateApplication,
  context: DynamicContext
): ScoreResult {
  const quality = dynamicScenarioEvidenceQuality(candidate);
  if (quality.missing || quality.invalid) {
    return {
      score: 0,
      hits: [],
      misses: [
        "Teknik yaklaşım yazılı yanıtlardan doğrulanamadı.",
        "Test edilen yetenekler için değerlendirilebilir cevap kanıtı yok.",
      ],
      caps: ["technical_skill_consistency_skipped_insufficient_evidence"],
      breakdown: {
        packageSkillAlignment: 0,
        testedSkillEvidenceSupport: 0,
        roleCriticalEvidence: 0,
        noSupportingSkillBoost: 0,
      },
      maxBreakdown: {
        packageSkillAlignment: 0,
        testedSkillEvidenceSupport: 45,
        roleCriticalEvidence: 15,
        noSupportingSkillBoost: 0,
      },
    };
  }
  const text = dynamicScenarioText(candidate);
  const testedSkills = context.testedSkills.length
    ? context.testedSkills
    : candidate.selectedSkills;
  if (isDataAnalyticsContext(context)) {
    const evidenceBySkill = testedSkills.map((skill) => ({
      skill,
      level: dataAnalyticsTestedSkillEvidenceLevel(skill, text),
    }));
    const evidenceSupport = testedSkills.length
      ? clampScore(
          (evidenceBySkill.reduce((total, item) => total + item.level, 0) /
            (testedSkills.length * 2)) *
            45
        )
      : 0;
    const roleCritical = scoreDataAnalyticsRoleCriticalEvidence(text);
    const evidenceOnlyScore = evidenceSupport + roleCritical;
    let score = clampScore((evidenceOnlyScore / 60) * 100);
    const allStrong =
      evidenceBySkill.length > 0 &&
      evidenceBySkill.every((item) => item.level >= 2);
    const hasLimitedEvidence = evidenceBySkill.some((item) => item.level < 2);
    const caps = [
      "package_skill_alignment_metadata_not_scored",
      "no_supporting_skill_boost_metadata_not_scored",
    ];
    if (!allStrong && score >= 100) {
      score = 85;
      caps.push("data_skill_consistency_requires_all_skills_strong_for_100");
    }
    const dataEvidence = dataAnalyticsEvidenceProfile(text);
    const strongJuniorEvidence = hasStrongJuniorDataAnalyticsEvidence(dataEvidence);
    if (hasLimitedEvidence && !strongJuniorEvidence && score > 75) {
      score = 75;
      caps.push("data_partial_tested_skill_evidence_cap_75");
    } else if (hasLimitedEvidence && score > 78) {
      score = 78;
      caps.push("data_partial_tested_skill_evidence_cap_78");
    }
    if (strongJuniorEvidence && score < 78) {
      score = 78;
      caps.push("data_strong_junior_skill_evidence_floor_78");
    }
    if (
      strongJuniorEvidence &&
      !dataEvidence.hasDurableDataQualityPlan &&
      score > 78
    ) {
      score = 78;
      caps.push("data_strong_junior_skill_without_durable_quality_cap_78");
    }

    return {
      score,
      hits: [
        "Test edilen Data/Analytics yetenekleri aday cevabındaki kanıt düzeyine göre okundu.",
        ...evidenceBySkill
          .filter((item) => item.level >= 2)
          .map((item) => `${item.skill} için güçlü cevap kanıtı var`),
        ...evidenceBySkill
          .filter((item) => item.level === 1)
          .map((item) => `${item.skill} için kısmi cevap kanıtı var`),
        "Destekleyici yetenekler profil bağlamıdır; skoru artırmak için kullanılmadı.",
      ],
      misses: evidenceBySkill
        .filter((item) => item.level === 0)
        .map(
          (item) =>
            `${item.skill} test edilen yetenek olarak var ancak cevap kanıtı sınırlı`
        ),
      breakdown: {
        packageSkillAlignment: 0,
        testedSkillEvidenceSupport: evidenceSupport,
        roleCriticalEvidence: roleCritical,
        noSupportingSkillBoost: 0,
      },
      maxBreakdown: {
        packageSkillAlignment: 0,
        testedSkillEvidenceSupport: 45,
        roleCriticalEvidence: 15,
        noSupportingSkillBoost: 0,
      },
      caps,
    };
  }
  if (isJuniorFrontendApiStateContext(context)) {
    const evidence = juniorEngineeringEvidenceProfile(text, context);
    const evidenceBySkill = testedSkills.map((skill) => ({
      skill,
      level: juniorFrontendTestedSkillEvidenceLevel(skill, evidence, text),
    }));
    const evidenceSupport = testedSkills.length
      ? clampScore(
          (evidenceBySkill.reduce((total, item) => total + item.level, 0) /
            (testedSkills.length * 2)) *
            45
        )
      : 0;
    const roleCritical = scoreJuniorFrontendRoleCriticalEvidence(evidence);
    const evidenceOnlyScore = evidenceSupport + roleCritical;
    let score = clampScore((evidenceOnlyScore / 60) * 100);
    const allStrong =
      evidenceBySkill.length > 0 &&
      evidenceBySkill.every((item) => item.level >= 2);
    const hasLimitedEvidence = evidenceBySkill.some((item) => item.level < 2);
    const caps = [
      "package_skill_alignment_metadata_not_scored",
      "no_supporting_skill_boost_metadata_not_scored",
      "junior_frontend_skill_consistency_requires_answer_evidence",
    ];
    if (isShallowJuniorFrontendAnswer(evidence) && score > 65) {
      score = 65;
      caps.push("junior_frontend_shallow_skill_consistency_cap_65");
    } else if (hasLimitedEvidence && !allStrong && score > 78) {
      score = 78;
      caps.push("junior_frontend_partial_tested_skill_evidence_cap_78");
    }
    if (hasStrongJuniorFrontendEvidence(evidence) && score < 78) {
      score = 78;
      caps.push("junior_frontend_strong_skill_evidence_floor_78");
    }

    return {
      score,
      hits: [
        "Test edilen frontend yetenekleri adayın yazılı teknik kanıtına göre okundu.",
        ...evidenceBySkill
          .filter((item) => item.level >= 2)
          .map((item) => `${item.skill} için güçlü cevap kanıtı var`),
        ...evidenceBySkill
          .filter((item) => item.level === 1)
          .map((item) => `${item.skill} için kısmi cevap kanıtı var`),
        "Seçilen yetenekler profil bağlamıdır; teknik skoru tek başına yükseltmedi.",
      ],
      misses: evidenceBySkill
        .filter((item) => item.level === 0)
        .map(
          (item) =>
            `${item.skill} test edilen yetenek olarak var ancak cevap kanıtı sınırlı`
        ),
      breakdown: {
        packageSkillAlignment: 0,
        testedSkillEvidenceSupport: evidenceSupport,
        roleCriticalEvidence: roleCritical,
        noSupportingSkillBoost: 0,
      },
      maxBreakdown: {
        packageSkillAlignment: 0,
        testedSkillEvidenceSupport: 45,
        roleCriticalEvidence: 15,
        noSupportingSkillBoost: 0,
      },
      caps,
    };
  }
  const supported = testedSkills.filter((skill) =>
    hasSkillEvidence(skill, text, context)
  );
  const unsupported = testedSkills.filter((skill) => !supported.includes(skill));
  const packageAlignment = testedSkills.length > 0 ? 25 : 10;
  const evidenceSupport = testedSkills.length
    ? clampScore((supported.length / testedSkills.length) * 45)
    : 0;
  const roleCritical = scoreRoleCriticalEvidence(text, context);
  const noSupportingBoost = 15;
  const evidenceOnlyScore = evidenceSupport + roleCritical;
  const score = clampScore((evidenceOnlyScore / 60) * 100);

  return {
    score,
    hits: [
      "Test edilen yetenekler senaryo paketinden alındı; paket hizalaması aday puanı olarak eklenmedi.",
      ...supported.map((skill) => `${skill} için cevaplarda anlamlı kanıt var`),
      "Destekleyici yetenekler profil bağlamıdır; skoru artırmak için kullanılmadı.",
    ],
    misses: unsupported.map(
      (skill) => `${skill} test edilen yetenek olarak var ancak cevap kanıtı sınırlı`
    ),
    breakdown: {
      packageSkillAlignment: 0,
      testedSkillEvidenceSupport: evidenceSupport,
      roleCriticalEvidence: roleCritical,
      noSupportingSkillBoost: 0,
    },
    maxBreakdown: {
      packageSkillAlignment: 0,
      testedSkillEvidenceSupport: 45,
      roleCriticalEvidence: 15,
      noSupportingSkillBoost: 0,
    },
    caps: [
      packageAlignment > 0 ? "package_skill_alignment_metadata_not_scored" : "",
      noSupportingBoost > 0 ? "no_supporting_skill_boost_metadata_not_scored" : "",
    ].filter(Boolean),
  };
}

function scoreDynamicGithubEvidence(
  candidate: CandidateApplication,
  context: DynamicContext
): ScoreResult {
  const repoUrl = candidate.githubProject.repoUrl ?? "";
  const note = candidate.githubProject.note ?? "";
  const text = `${repoUrl}\n${note}`;
  const hasProjectNote = note.trim().length > 0;
  const validRepoLink =
    /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/?$/i.test(repoUrl) &&
    !/neda\/internal-project-evidence/i.test(repoUrl)
    ? 15
    : 0;
  if (!validRepoLink && !hasProjectNote) {
    return {
      score: 0,
      hits: [],
      misses: [
        "GitHub/proje kanıtı sunulmadığı için bu alan değerlendirmeye dahil edilmedi. Görüşmede adaydan örnek çalışma veya somut çıktı istenebilir.",
      ],
      caps: ["github_or_project_evidence_not_provided"],
      breakdown: {
        validRepoLink: 0,
        roleRelevance: 0,
        candidateContributionClarity: 0,
        technicalDepth: 0,
        readmeOrProjectExplanation: 0,
        testQualitySignal: 0,
      },
      maxBreakdown: {
        validRepoLink: 15,
        roleRelevance: 25,
        candidateContributionClarity: 20,
        technicalDepth: 25,
        readmeOrProjectExplanation: 10,
        testQualitySignal: 5,
      },
    };
  }
  const roleRelevance = matchesAny(text, roleSignalGroups(context).github)
    ? 22
    : note.length > 80
      ? 14
      : 7;
  const contribution = matchesAny(text, [
    "ben yaptım",
    "geliştirdim",
    "sorumlu",
    "katkım",
    "implemented",
    "built",
    "designed",
  ])
    ? 18
    : note.length > 120
      ? 11
      : 5;
  const technicalDepth = matchesAny(text, roleSignalGroups(context).solution)
    ? 16
    : matchesAny(text, roleSignalGroups(context).systems)
      ? 12
      : 7;
  const explanation = note.length > 120 ? 8 : note.length > 40 ? 5 : 2;
  const testQuality = matchesAny(text, [
    "test",
    "unit",
    "integration",
    "qa",
    "validation",
    "doğrulama",
  ])
    ? 3
    : 0;
  const caps: string[] = [];
  let score = clampScore(
    validRepoLink +
      roleRelevance +
      contribution +
      technicalDepth +
      explanation +
      testQuality
  );
  if (!GITHUB_REPOSITORY_ANALYZED && score > 75) {
    score = 75;
    caps.push("github_not_automatically_analyzed_cap_75");
  }
  if (!GITHUB_REPOSITORY_ANALYZED && note.length < 120 && score > 62) {
    score = 62;
    caps.push("github_note_limited_without_analysis_cap_62");
  }
  return {
    score,
    hits: [
      validRepoLink
        ? "Repo bağlantısı aday tarafından sunuldu; içerik otomatik doğrulanmadı."
        : "",
      !validRepoLink && hasProjectNote
        ? "Aday repo bağlantısı sunmadı ancak proje açıklaması paylaştı."
        : "",
      roleRelevance >= 20
        ? roleFamilyIncludes(context, "backend")
          ? "Proje notu API/veri/servis bağlamında ek açıklama sağlıyor; katkı görüşmede doğrulanmalı."
          : "Proje notu rol/senaryo bağlamında ek açıklama sağlıyor; katkı görüşmede doğrulanmalı."
        : "",
      contribution >= 18
        ? "Proje notu ek bağlam sağlar; adayın gerçek katkısı teknik görüşmede doğrulanmalıdır."
        : "",
    ].filter(Boolean),
    misses: [
      !validRepoLink && !hasProjectNote
        ? "GitHub/proje kanıtı sunulmadı; görüşmede örnek çalışma veya somut çıktı istenmelidir."
        : "GitHub/proje katkısı otomatik doğrulanmadığı için adayın gerçek katkısı teknik görüşmede teyit edilmelidir.",
      testQuality === 0 ? "Test/kalite kanıtı proje notunda sınırlı." : "",
    ].filter(Boolean),
    caps,
    breakdown: {
      validRepoLink,
      roleRelevance,
      candidateContributionClarity: contribution,
      technicalDepth,
      readmeOrProjectExplanation: explanation,
      testQualitySignal: testQuality,
    },
    maxBreakdown: {
      validRepoLink: 15,
      roleRelevance: 25,
      candidateContributionClarity: 20,
      technicalDepth: 25,
      readmeOrProjectExplanation: 10,
      testQualitySignal: 5,
    },
  };
}

function scoreDynamicMotivation(
  candidate: CandidateApplication,
  context: DynamicContext
): ScoreResult {
  const text = candidate.motivation ?? "";
  const quality = classifyAnswerQuality(text);
  if (quality.quality !== "evaluable") {
    return {
      score: 0,
      hits: [],
      misses: [
        "Adayın motivasyon cevabı rol ilgisi veya profesyonel yönelim açısından değerlendirilebilir kanıt üretmiyor. Bu alan mevcut başvuruda karar destekleyici sinyal olarak kullanılmamalıdır.",
      ],
      caps: ["motivation_insufficient_or_nonsense_evidence"],
      breakdown: {
        roleSpecificMotivation: 0,
        concreteExperience: 0,
        productOrServiceConnection: 0,
        professionalClarity: 0,
      },
      maxBreakdown: {
        roleSpecificMotivation: 30,
        concreteExperience: 25,
        productOrServiceConnection: 25,
        professionalClarity: 20,
      },
    };
  }
  const roleTerms = roleSignalGroups(context);
  const roleSpecific = matchesAny(text, [
    context.jobTitle,
    context.roleFamily,
    context.sector,
    ...roleTerms.context,
  ])
    ? 30
    : text.length > 150
      ? 20
      : 12;
  const concrete = matchesAny(text, [
    "proje",
    "deneyim",
    "örnek",
    "geliştirdim",
    "çalıştım",
    "built",
    "implemented",
  ])
    ? 24
    : 10;
  const productConnection = matchesAny(text, [
    "kullanıcı",
    "müşteri",
    "ürün",
    "operasyon",
    "güvenilir",
    "dashboard",
    "servis",
    "veri",
  ])
    ? 24
    : 12;
  const clarity = text.length >= 80 && !isGenericText(text) ? 18 : 10;
  return {
    score: clampScore(roleSpecific + concrete + productConnection + clarity),
    hits: ["Motivasyon cevabı rol/senaryo bağlamıyla birlikte okundu."],
    misses: text.length < 80 ? ["Motivasyon cevabı kısa."] : [],
    breakdown: {
      roleSpecificMotivation: roleSpecific,
      concreteExperience: concrete,
      productOrServiceConnection: productConnection,
      professionalClarity: clarity,
    },
    maxBreakdown: {
      roleSpecificMotivation: 30,
      concreteExperience: 25,
      productOrServiceConnection: 25,
      professionalClarity: 20,
    },
  };
}

function scoreDynamicWorkStyle(
  candidate: CandidateApplication,
  context: DynamicContext
): ScoreResult {
  const values = Object.values(candidate.workStyleAnswers ?? {});
  if (!values.length) {
    return {
      score: 35,
      hits: [],
      misses: ["Çalışma tarzı cevapları eksik."],
    };
  }
  const answeredRatio = Math.min(1, values.length / 6);
  const balancedChoices = values.filter((value) => value >= 2 && value <= 4)
    .length;
  const edgeChoices = values.filter((value) => value === 1 || value === 5)
    .length;
  const balancedRatio = balancedChoices / values.length;
  let score = clampScore(Math.round(58 + answeredRatio * 12 + balancedRatio * 8));
  if (edgeChoices >= values.length - 1) {
    score = Math.min(score, 65);
  } else if (edgeChoices >= Math.ceil(values.length / 2)) {
    score = Math.min(score, 72);
  } else if (edgeChoices === 0 && balancedChoices === values.length) {
    score = Math.min(82, score + 2);
  }
  score = Math.min(score, 88);
  return {
    score,
    hits: [
      roleFamilyIncludes(context, "backend")
        ? "Çalışma tarzı servis güvenilirliği/debugging bağlamında yorumlandı."
        : "Çalışma tarzı senaryo ve teknik iletişim bağlamında yorumlandı.",
      "Çalışma tarzı iki makul tercih arasındaki eğilim olarak okundu; 5 otomatik olarak daha iyi sayılmadı.",
    ],
    misses:
      values.length < 6
        ? ["Çalışma tarzı cevapları eksik."]
        : edgeChoices >= values.length - 1
          ? ["Çalışma tarzı tercihleri uçlarda yoğun; görüşmede ekip uyumu açılabilir."]
          : [],
    breakdown: {
      answeredQuestions: values.length,
      balancedPreferenceCount: balancedChoices,
      edgePreferenceCount: edgeChoices,
      scaledScore: score,
    },
  };
}

function scoreCandidateSkillMatch(
  candidate: CandidateApplication,
  context: DynamicContext
): CandidateSkillMatchResult {
  const profile = candidate.candidateSkillProfile;
  const dataSelection = isDataAnalyticsContext(context)
    ? buildCandidateSkillSelectionOptions({
        scenarioPackageId: context.packageId,
        roleFamily: context.roleFamily,
        seniority: context.seniority,
        sector: context.sector,
        productType: context.productType,
        jobTitle: context.jobTitle,
        scenarioTitle: context.scenarioTitle,
        scenarioType: context.scenarioType,
        testedSkills: context.testedSkills,
        supportingSkills: context.supportingSkills,
      })
    : null;
  const allowedDataCoreIds = dataSelection
    ? new Set(dataSelection.coreOptions.map((option) => option.id))
    : null;
  const allowedDataSupportingIds = dataSelection
    ? new Set(dataSelection.supportingOptions.map((option) => option.id))
    : null;
  const selectedCoreSkillOptionIds = (
    profile?.selectedCoreSkillOptionIds ??
    profile?.selectedCandidateSkillOptionIds ??
    profile?.selectedSkillOptionIds ??
    []
  ).filter((id) => !allowedDataCoreIds || allowedDataCoreIds.has(id));
  const selectedSupportingSkillOptionIds = (
    profile?.selectedSupportingSkillOptionIds ?? []
  ).filter(
    (id) => !allowedDataSupportingIds || allowedDataSupportingIds.has(id)
  );
  const testedSkills = dataSelection
    ? context.testedSkills
    : profile?.testedSkills?.length
      ? profile.testedSkills
      : context.testedSkills;
  const mappedSkills = dataSelection
    ? testedSkills.filter((testedSkill) =>
        selectedCoreSkillOptionIds.some(
          (id) =>
            dataSelection.internalMapping.coreOptionToTestedSkill[id]
              ?.toLocaleLowerCase("tr-TR") ===
            testedSkill.toLocaleLowerCase("tr-TR")
        )
      )
    : profile?.selectedMappedTestedSkills?.length
      ? profile.selectedMappedTestedSkills
      : profile?.selectedTestedSkills ?? [];
  const selectedMappedTestedSkills = mappedSkills.filter((skill) =>
    testedSkills.some(
      (testedSkill) =>
        testedSkill.toLocaleLowerCase("tr-TR") ===
        skill.toLocaleLowerCase("tr-TR")
    )
  );
  const ratio = dataSelection
    ? testedSkills.length
      ? selectedMappedTestedSkills.length / testedSkills.length
      : null
    : typeof profile?.coreSkillMatchRatio === "number"
      ? profile.coreSkillMatchRatio
      : typeof profile?.testedSkillMatchRatio === "number"
        ? profile.testedSkillMatchRatio
        : profile?.coreSkillMatchRatio === null ||
            profile?.testedSkillMatchRatio === null
          ? null
          : testedSkills.length && selectedMappedTestedSkills.length
            ? selectedMappedTestedSkills.length / testedSkills.length
            : null;
  const scoreImpact =
    ratio === null
      ? 0
      : ratio >= 0.75
        ? 2
        : ratio >= 0.5
          ? 1
          : -1;
  const displayedCoreSkillOptions =
    dataSelection?.coreOptions.map((option) => ({
      id: option.id,
      label: option.label,
    })) ?? profile?.displayedCoreSkillOptions ?? [];
  const displayedSupportingSkillOptions =
    dataSelection?.supportingOptions.map((option) => ({
      id: option.id,
      label: option.label,
    })) ?? profile?.displayedSupportingSkillOptions ?? [];
  const displayedSkillOptions = dataSelection
    ? [...displayedCoreSkillOptions, ...displayedSupportingSkillOptions]
    : profile?.displayedSkillOptions;
  const selectedSkillOptionIds = [
    ...selectedCoreSkillOptionIds,
    ...selectedSupportingSkillOptionIds,
  ];
  return {
    displayedSkillOptions,
    displayedCoreSkillOptions,
    displayedSupportingSkillOptions,
    selectedSkillOptionIds:
      dataSelection ? selectedSkillOptionIds : profile?.selectedSkillOptionIds ?? [],
    selectedCandidateSkillOptionIds:
      dataSelection
        ? selectedSkillOptionIds
        : profile?.selectedCandidateSkillOptionIds ??
          profile?.selectedSkillOptionIds ??
          [],
    selectedCoreSkillOptionIds,
    selectedSupportingSkillOptionIds,
    testedSkills,
    selectedMappedTestedSkills,
    selectedTestedSkills: selectedMappedTestedSkills,
    coreSkillMatchRatio: ratio,
    coreSkillMatchScore:
      ratio === null ? null : Math.round(ratio * 100),
    coreSkillScoreImpact: scoreImpact,
    testedSkillMatchRatio: ratio,
    requiredSkillMatchScore:
      ratio === null ? null : Math.round(ratio * 100),
    scoreImpact,
    selectedSupportingSkills: dataSelection
      ? selectedSupportingSkillOptionIds
          .map((id) =>
            dataSelection.supportingOptions.find((option) => option.id === id)
          )
          .map((option) => option?.label)
          .filter((label): label is string => Boolean(label))
      : profile?.selectedSupportingSkills?.length
        ? profile.selectedSupportingSkills
        : profile?.supportingSkills ?? [],
    supportingSkills: dataSelection
      ? context.supportingSkills
      : profile?.selectedSupportingSkills?.length
        ? profile.selectedSupportingSkills
        : profile?.supportingSkills?.length
          ? profile.supportingSkills
          : context.supportingSkills,
    supportingSkillsScored: false,
    note:
      "Core skill match is a bounded profile-fit signal; max +2. It does not change technicalScenarioScore. Supporting skills are not scored.",
  };
}

function scoreDynamicOwnership(
  candidate: CandidateApplication,
  context: DynamicContext,
  technicalScore: number
): OwnershipResult {
  const answers = dynamicFollowUpAnswers(candidate);
  const nonAiAnswers = answers.filter(
    (answer) => !/ai|yapay/i.test(answer.question)
  );
  const evaluableNonAiAnswers = nonAiAnswers.filter(
    (answer) => classifyAnswerQuality(answer.answer).quality === "evaluable"
  );
  const answerText = nonAiAnswers.map((answer) => answer.answer).join("\n");
  const aiAnswer =
    answers.find((answer) => /ai|yapay/i.test(answer.question))?.answer ??
    candidate.technicalFollowUp.aiUsage;

  if (!evaluableNonAiAnswers.length) {
    return {
      score: null,
      status: "not_measured",
      confidence: "LOW",
      hits: [],
      misses: ["Follow-up/çözümü sahiplenme henüz ölçülmedi."],
      signals: [],
      risks: ["Follow-up cevapları henüz alınmadığı için çözümü sahiplenme ölçülmedi."],
      summary: "Follow-up cevapları henüz alınmadı; çözümü sahiplenme ölçülmedi.",
      aiUsageDeclared: parseAiUsageDeclaration(aiAnswer),
      aiUsageExplanation: aiAnswer,
    };
  }

  const roleSignals = roleSignalGroups(context);
  const decision = matchesAny(answerText, [
    "karar",
    "seçerdim",
    "neden",
    "çünkü",
    "trade-off",
    "alternatif",
  ])
    ? 25
    : 10;
  const testing = matchesAny(answerText, [
    "test",
    "reproduce",
    "log",
    "network",
    "request",
    "monitor",
    "unit",
    "integration",
  ])
    ? 22
    : 8;
  const production = matchesAny(answerText, [
    "production",
    "edge",
    "risk",
    "zayıf",
    "race",
    "cache",
    "retry",
    "idempotency",
    "tutarlılık",
    "consistency",
  ])
    ? 22
    : 8;
  const scenarioConsistency = matchesAny(answerText, [
    ...roleSignals.systems,
    ...roleSignals.solution,
  ])
    ? 21
    : 8;
  const specificity = answerText.length > 500 ? 10 : answerText.length > 220 ? 7 : 3;
  let score = clampScore(
    decision + testing + production + scenarioConsistency + specificity
  );
  if (isGenericText(answerText) && score > 45) score = 45;
  const aiUsageDeclared = parseAiUsageDeclaration(aiAnswer);
  const dataOwnershipIsBasic =
    isDataAnalyticsContext(context) &&
    !hasAdvancedDataOwnershipEvidence(answerText);
  if (dataOwnershipIsBasic && score > 74) score = 74;
  if (dataOwnershipIsBasic && aiUsageDeclared === true && score > 72) score = 72;
  const confidence: EvidenceConfidence =
    score >= 75 ? "HIGH" : score >= 46 ? "MEDIUM" : "LOW";
  const technicalMismatch =
    technicalScore < 60 && score >= 65
      ? "İlk teknik cevap sınırlı; follow-up cevapları daha güçlü sinyal veriyor."
      : "";
  return {
    score,
    status: "measured",
    confidence,
    hits: [
      decision >= 25 ? "teknik karar gerekçesi var" : "",
      testing >= 22 ? "test/reproduce yaklaşımı var" : "",
      production >= 22 ? "production risk farkındalığı var" : "",
      scenarioConsistency >= 21 ? "follow-up senaryo bağlamıyla ilişkili" : "",
    ].filter(Boolean),
    misses: [
      decision < 25 ? "teknik karar gerekçesi sınırlı" : "",
      testing < 22 ? "test/reproduce açıklaması sınırlı" : "",
      production < 22 ? "production risk açıklaması sınırlı" : "",
      dataOwnershipIsBasic
        ? "Data doğrulama sahiplenmesi temel düzeyde; detay görüşmede açılmalı"
        : "",
      technicalMismatch,
    ].filter(Boolean),
    signals: [
      score >= 75
        ? "Aday çözüm kararlarını kendi cümleleriyle açıklayabiliyor."
        : score >= 46
          ? "Follow-up cevapları kısmi sahiplenme sinyali veriyor."
          : "Follow-up cevapları çözümü sahiplenme tarafında zayıf.",
    ],
    risks: [
      score < 46
        ? "Adayın çözümü kendi cümleleriyle açıklama seviyesi netleşmeli."
        : "",
      technicalMismatch
        ? "İlk teknik cevap ile follow-up arasında derinlik farkı var; doğrulanmalı."
        : "",
    ].filter(Boolean),
    summary: ownershipSummary(score, technicalScore),
    aiUsageDeclared,
    aiUsageExplanation: aiAnswer,
  };
}

function determineOwnershipAlignment(
  technicalScore: number,
  ownership: OwnershipResult
): {
  value: OwnershipAlignment;
  reason: string;
  warning: string;
  inconsistencyDetected: boolean;
} {
  if (ownership.status === "not_measured" || ownership.score == null) {
    return {
      value: "not_measured",
      reason: "Follow-up/çözümü sahiplenme henüz ölçülmedi.",
      warning: "Follow-up cevapları henüz alınmadığı için kısa doğrulama önerilir.",
      inconsistencyDetected: false,
    };
  }
  if (technicalScore < 60 && ownership.score >= 65) {
    return {
      value: "mismatch",
      reason:
        "İlk teknik cevap sınırlı; follow-up cevapları daha güçlü teknik düşünme sinyali veriyor.",
      warning:
        "İlk teknik cevap ile follow-up arasında derinlik farkı var; doğrulanmalı.",
      inconsistencyDetected: true,
    };
  }
  if (technicalScore >= 85 && ownership.score < 40) {
    return {
      value: "mismatch",
      reason:
        "Teknik senaryo güçlü görünse de çözümü sahiplenme sinyali zayıf.",
      warning:
        "Teknik cevap güçlü görünse de çözümü kendi cümleleriyle açıklama seviyesi doğrulanmalıdır.",
      inconsistencyDetected: false,
    };
  }
  if (technicalScore >= 70 && ownership.score >= 70) {
    return {
      value: "aligned",
      reason: "Teknik cevap ve follow-up cevapları aynı yönde güçlü sinyal veriyor.",
      warning: "",
      inconsistencyDetected: false,
    };
  }
  return {
    value: "partial",
    reason: "Teknik cevap ile follow-up arasında kısmi uyum var; görüşmede netleştirilmeli.",
    warning: "Çözümü sahiplenme düzeyi kısa görüşmede netleştirilmeli.",
    inconsistencyDetected: false,
  };
}

function determineDynamicEvidenceConfidence({
  technical,
  skillConsistency,
  github,
  ownership,
  ownershipAlignment,
}: {
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  ownership: OwnershipResult;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
}) {
  if (technical.score < 55) {
    return {
      confidence: "LOW" as EvidenceConfidence,
      reason: "Teknik senaryo kanıtı zayıf olduğu için değerlendirme güveni düşük.",
    };
  }
  if (ownershipAlignment.inconsistencyDetected) {
    return {
      confidence: "LOW" as EvidenceConfidence,
      reason:
        "İlk teknik cevap ile follow-up arasında derinlik farkı olduğu için doğrulama gereklidir.",
    };
  }
  if (ownership.status === "measured" && (ownership.score ?? 0) < 40) {
    return {
      confidence: "MEDIUM" as EvidenceConfidence,
      reason:
        "Çözümü sahiplenme sinyali zayıf olduğu için sonuç teknik görüşmede doğrulanmalıdır.",
    };
  }
  if (ownership.status === "not_measured") {
    return {
      confidence: technical.score >= 75 ? ("MEDIUM" as EvidenceConfidence) : ("LOW" as EvidenceConfidence),
      reason:
        "Follow-up/çözümü sahiplenme henüz ölçülmediği için doğrulama önerilir.",
    };
  }
  if (
    technical.score >= 82 &&
    skillConsistency.score >= 75 &&
    github.score >= 70 &&
    ownership.score != null &&
    ownership.score >= 75 &&
    GITHUB_REPOSITORY_ANALYZED
  ) {
    return {
      confidence: "HIGH" as EvidenceConfidence,
      reason: "Teknik, yetenek ve sahiplenme kanıtları birlikte güçlü.",
    };
  }
  return {
    confidence: technical.score >= 70 ? ("MEDIUM" as EvidenceConfidence) : ("LOW" as EvidenceConfidence),
    reason:
      "Teknik kanıt okunabilir ancak GitHub otomatik analiz edilmediği veya doğrulama katmanı sınırlı olduğu için güven orta seviyede tutuldu.",
  };
}

function buildDynamicVerification({
  context,
  segment,
  overallFit,
  confidence,
  technical,
  github,
  ownership,
  ownershipAlignment,
  evaluatedRank,
}: {
  context: DynamicContext;
  segment: EvaluationSegment;
  overallFit: number;
  confidence: EvidenceConfidence;
  technical: ScoreResult;
  github: ScoreResult;
  ownership: OwnershipResult;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
  evaluatedRank?: number;
}): VerificationRecommendation {
  const insufficientTechnicalEvidence = hasInsufficientTechnicalEvidence(technical);
  const questions = insufficientTechnicalEvidence
    ? insufficientEvidenceVerificationQuestions(context)
    : verificationQuestions(context, ownershipAlignment);
  const triggeredRules: string[] = [];
  if (insufficientTechnicalEvidence) triggeredRules.push("technical_evidence_insufficient");
  if (evaluatedRank && evaluatedRank <= 30) triggeredRules.push("top_30_candidate_verification_pool");
  if (ownership.status === "not_measured") triggeredRules.push("ownership_followup_missing");
  if (ownership.status === "measured" && (ownership.score ?? 0) < 40) triggeredRules.push("ownership_followup_weak");
  if (ownershipAlignment.inconsistencyDetected) triggeredRules.push("technical_ownership_depth_mismatch");
  if (!GITHUB_REPOSITORY_ANALYZED) triggeredRules.push("github_not_analyzed");

  if (insufficientTechnicalEvidence) {
    return {
      required: true,
      priority: "HIGH",
      reason:
        "Adayın yazılı teknik yanıtları değerlendirilebilir kanıt içermiyor; görüşmede temel senaryo anlama ve ilk doğrulama adımları sorulmalı.",
      questions,
      triggeredRules,
      verificationType: "technical_evidence_missing",
      verificationLabel: "Temel doğrulama",
      verificationReasonCategory: "insufficient_technical_evidence",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }

  if (ownershipAlignment.inconsistencyDetected) {
    return {
      required: true,
      priority: "HIGH",
      reason:
        "İlk teknik cevap ile follow-up cevapları arasında derinlik farkı var; adayın problemi uçtan uca açıklaması önerilir.",
      questions,
      triggeredRules,
      verificationType: "technical_inconsistency",
      verificationLabel: "Doğrulama gerekli",
      verificationReasonCategory: "technical_ownership_mismatch",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }
  if (ownership.status === "measured" && (ownership.score ?? 0) < 40) {
    return {
      required: true,
      priority: "HIGH",
      reason:
        "Teknik cevap güçlü görünse bile çözümü kendi cümleleriyle açıklama seviyesi doğrulanmalıdır.",
      questions,
      triggeredRules,
      verificationType: "ownership_risk",
      verificationLabel: "Doğrulama gerekli",
      verificationReasonCategory: "ownership_weak",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }
  if (technical.score < 60) {
    return {
      required: true,
      priority: "MEDIUM",
      reason:
        "Teknik senaryo cevabı sınırlı kaldığı için adayın çözüm yaklaşımı kısa görüşmede netleştirilmeli.",
      questions,
      triggeredRules,
      verificationType: "technical_inconsistency",
      verificationLabel: "Doğrulama gerekli",
      verificationReasonCategory: "technical_evidence_weak",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }
  if (ownership.status === "not_measured") {
    return {
      required: true,
      priority: overallFit >= 75 ? "HIGH" : "MEDIUM",
      reason:
        "Follow-up/çözümü sahiplenme henüz ölçülmediği için kısa teknik teyit önerilir.",
      questions,
      triggeredRules,
      verificationType: "evidence_gap",
      verificationLabel: "Kısa teyit",
      verificationReasonCategory: "ownership_missing",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }
  if (segment === "A" || (evaluatedRank && evaluatedRank <= 30)) {
    return {
      required: true,
      priority: confidence === "HIGH" ? "MEDIUM" : "HIGH",
      reason:
        "İlk 30 aday havuzunda olduğu için kısa teknik doğrulama önerilir. Bu bir risk işareti değil; üst adaylar arasında daha sağlıklı karar vermek için önerilir.",
      questions,
      triggeredRules,
      verificationType: "standard_top_candidate_review",
      verificationLabel: "Gözden geçir",
      verificationReasonCategory: "standard_review",
      isStandardTopCandidateReview: true,
      isRiskBasedVerification: false,
    };
  }
  if (!GITHUB_REPOSITORY_ANALYZED && github.score >= 60) {
    return {
      required: true,
      priority: "MEDIUM",
      reason:
        "GitHub/proje katkısı otomatik doğrulanmadığı için teknik görüşmede kısa teyit önerilir.",
      questions,
      triggeredRules,
      verificationType: "evidence_gap",
      verificationLabel: "Kısa teyit",
      verificationReasonCategory: "github_or_project_evidence_gap",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }
  return {
    required: false,
    priority: "LOW",
    reason: "Bu aday için ek mini doğrulama önerisi üretilmedi.",
    questions,
    triggeredRules,
    verificationType: "not_required",
    verificationLabel: "Gözden geçir",
    verificationReasonCategory: "not_required",
    isStandardTopCandidateReview: false,
    isRiskBasedVerification: false,
  };
}

function buildDynamicSkillAreaScores({
  context,
  technical,
  skillConsistency,
  github,
  workStyle,
}: {
  context: DynamicContext;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  workStyle: ScoreResult;
}): Record<SkillArea, SkillAreaEvaluation> {
  const backend = roleFamilyIncludes(context, "backend");
  const frontend = roleFamilyIncludes(context, "frontend");
  const seniorMetricReporting = isSeniorFullStackMetricReportingContext(context);
  const dataAnalytics = isDataAnalyticsContext(context);
  const measured = context.measuredSkillAreas.join(" ").toLocaleLowerCase("tr-TR");
  const areaIsMeasured = (label: string) =>
    measured.includes(label.toLocaleLowerCase("tr-TR"));
  const notMeasured = (text: string): SkillAreaEvaluation => ({
    score: 0,
    confidence: "LOW",
    evidenceNote: `Ölçülmedi: ${text}`,
  });
  const note = (text: string) => text;
  if (seniorMetricReporting) {
    const technicalConfidence = confidenceForScore(technical.score);
    return {
      architecture_standardization: {
        score: clampScore(Math.max(technical.score - 2, skillConsistency.score - 4)),
        confidence: technicalConfidence,
        evidenceNote:
          "Mimari standardizasyon, ortak reporting/compute katmanı ve metric contract yaklaşımı yazılı cevaptan okundu.",
      },
      report_api_design: {
        score: clampScore(Math.max(technical.score - 4, skillConsistency.score - 2)),
        confidence: technicalConfidence,
        evidenceNote:
          "Dashboard query, backend report API ve veri sözleşmesi ilişkisi senaryo cevabından değerlendirildi.",
      },
      metric_governance: {
        score: clampScore(skillConsistency.score),
        confidence: confidenceForScore(skillConsistency.score),
        evidenceNote:
          "Metric dictionary, source of truth, versioning ve metrik tanımı standardı sinyalleri okundu.",
      },
      data_validation_architecture: {
        score: clampScore(Math.min(88, technical.score - 2 + (workStyle.score > 70 ? 2 : 0))),
        confidence: technical.score >= 70 ? "MEDIUM" : "LOW",
        evidenceNote:
          "Event/API/DB consistency, reconciliation, alerting ve validation mimarisi kanıtları değerlendirildi.",
      },
      production_readiness: {
        score: clampScore(technical.score - 4),
        confidence: technicalConfidence,
        evidenceNote:
          "Migration, backward compatibility, monitoring ve canlı sistem riski yazılı cevaptan okundu.",
      },
      fullstack_product: {
        score: clampScore((technical.score + skillConsistency.score) / 2),
        confidence: confidenceForScore((technical.score + skillConsistency.score) / 2),
        evidenceNote:
          "Full-stack ürün geliştirme; dashboard, backend API ve ürün/ekip etkisini birlikte ele alma üzerinden yorumlandı.",
      },
      technical_leadership: {
        score: clampScore(Math.max(technical.score - 5, workStyle.score)),
        confidence: confidenceForScore(Math.max(technical.score - 5, workStyle.score)),
        evidenceNote:
          "Team documentation, review standardı, mentorluk ve teknik karar iletişimi sinyalleri değerlendirildi.",
      },
      communication: {
        score: clampScore(Math.max(technical.score, workStyle.score) - 2),
        confidence: confidenceForScore(Math.max(technical.score, workStyle.score)),
        evidenceNote:
          "Teknik iletişim; metrik standardını ürün/ekip etkisiyle açıklama netliğiyle puanlandı.",
      },
    } as unknown as Record<SkillArea, SkillAreaEvaluation>;
  }
  if (dataAnalytics) {
    if (hasInsufficientTechnicalEvidence(technical)) {
      return {
        sql_querying: notMeasured("Yazılı cevap SQL/veri sorgulama için değerlendirilebilir kanıt içermiyor."),
        event_tracking: notMeasured("Yazılı cevap event tracking için değerlendirilebilir kanıt içermiyor."),
        metric_definition: notMeasured("Yazılı cevap metrik tanımı için değerlendirilebilir kanıt içermiyor."),
        data_validation: notMeasured("Yazılı cevap veri doğrulama yaklaşımı için değerlendirilebilir kanıt içermiyor."),
        funnel_retention: notMeasured("Yazılı cevap funnel/retention analizi için değerlendirilebilir kanıt içermiyor."),
        dashboard_consistency: notMeasured("Yazılı cevap dashboard/metrik tutarlılığı için değerlendirilebilir kanıt içermiyor."),
        segment_cohort: notMeasured("Yazılı cevap segment/cohort analizi için değerlendirilebilir kanıt içermiyor."),
        communication: notMeasured("Yazılı teknik iletişim değerlendirilebilir kanıt içermiyor."),
      } as unknown as Record<SkillArea, SkillAreaEvaluation>;
    }
    const technicalConfidence = confidenceForScore(technical.score);
    return {
      sql_querying: {
        score: clampScore(Math.max(technical.score - 3, skillConsistency.score - 6)),
        confidence: technicalConfidence,
        evidenceNote:
          "SQL sorgu, tablo ilişkisi ve ham event kaynağına temas yazılı cevaptan okundu.",
      },
      event_tracking: {
        score: clampScore(technical.score - (areaIsMeasured("event") ? 0 : 6)),
        confidence: technicalConfidence,
        evidenceNote:
          "Event adı, event parametresi, user_id veya event_timestamp farkındalığı senaryo cevabından yorumlandı.",
      },
      metric_definition: {
        score: clampScore(skillConsistency.score),
        confidence: confidenceForScore(skillConsistency.score),
        evidenceNote:
          "Metrik tanımı, zaman aralığı ve filtre kararları yazılı senaryo cevabından okundu.",
      },
      data_validation: {
        score: clampScore(Math.min(88, technical.score - 4 + (workStyle.score > 70 ? 4 : 0))),
        confidence: technical.score >= 70 ? "MEDIUM" : "LOW",
        evidenceNote:
          "Dashboard metriği ile ham event/tablo kaynağını karşılaştırma yaklaşımı değerlendirildi.",
      },
      funnel_retention: {
        score: clampScore(technical.score - (areaIsMeasured("funnel") ? 0 : 8)),
        confidence: technicalConfidence,
        evidenceNote:
          "Funnel adımı, segment kırılımı ve kullanıcı düşüşü yorumlama sinyali değerlendirildi.",
      },
      dashboard_consistency: {
        score: clampScore(Math.max(technical.score - 5, 50)),
        confidence: technicalConfidence,
        evidenceNote:
          "Dashboard sonucu ile kaynak event/SQL çıktısı arasındaki tutarlılık okundu.",
      },
      segment_cohort: {
        score: areaIsMeasured("segment") || areaIsMeasured("cohort")
          ? clampScore(technical.score - 4)
          : clampScore(Math.max(technical.score - 12, 45)),
        confidence: technical.score >= 75 ? "MEDIUM" : "LOW",
        evidenceNote:
          "Segment/cohort kırılımı ve duplicate user etkisi sınırlıysa görüşmede açılmalı.",
      },
      communication: {
        score: clampScore(Math.max(technical.score, workStyle.score) - 2),
        confidence: confidenceForScore(Math.max(technical.score, workStyle.score)),
        evidenceNote:
          "Teknik iletişim; veri bulgusunu ürün/growth kararıyla açıklama netliğiyle puanlandı.",
      },
    } as unknown as Record<SkillArea, SkillAreaEvaluation>;
  }
  return {
    ui_component: frontend
      ? {
          score: clampScore(technical.score - 5),
          confidence: confidenceForScore(technical.score),
          evidenceNote: note(
            "Framework/component ve ekran davranışı senaryo bağlamında yorumlandı."
          ),
        }
      : notMeasured("Bu backend/dinamik senaryo UI/component becerisini doğrudan ölçmez."),
    state_interaction: {
      score: frontend
        ? clampScore(technical.score)
        : backend
          ? clampScore(Math.max(technical.score - 8, 55))
          : clampScore(technical.score - 5),
      confidence: frontend || backend ? confidenceForScore(technical.score) : "MEDIUM",
      evidenceNote: frontend
        ? "State, async veri akışı ve ekran tutarlılığı cevaplardan okundu."
        : backend
          ? "Backend senaryoda state, servis/veri durumu ve tutarlılık ilişkisi olarak yorumlandı."
          : "State ve etkileşim sinyali senaryo bağlamına göre yorumlandı.",
    },
    api_data_flow: {
      score: clampScore(Math.max(technical.score, skillConsistency.score) - 2),
      confidence: confidenceForScore(technical.score),
      evidenceNote: backend
        ? "API, servisler arası veri akışı ve veri tutarlılığı ana kanıt alanı olarak değerlendirildi."
        : "API/request-response ve veri akışı cevaptaki ana teknik kanıt olarak değerlendirildi.",
    },
    error_debugging: {
      score: clampScore(technical.score + (areaIsMeasured("debugging") ? 4 : 0)),
      confidence: confidenceForScore(technical.score),
      evidenceNote: "Debugging yaklaşımı ve kanıt toplama sırası teknik senaryo cevabından üretildi.",
    },
    typescript_safety: {
      score: clampScore(skillConsistency.score - 8),
      confidence: confidenceForScore(skillConsistency.score),
      evidenceNote:
        "TypeScript/kod güvenliği yalnızca cevaplarda veri tipi, model, validasyon veya API kontratı kanıtı varsa yükseltilir.",
    },
    code_quality: {
      score: clampScore((technical.score + workStyle.score) / 2),
      confidence: confidenceForScore((technical.score + workStyle.score) / 2),
      evidenceNote: backend
        ? "Mimari düzen, servis sorumluluğu, kalıcı çözüm ve veri modeli dili üzerinden yorumlandı."
        : "Kod kalitesi, sürdürülebilir çözüm ve karar açıklama dili üzerinden yorumlandı.",
    },
    testing: {
      score: clampScore(Math.min(85, technical.score - 10 + (workStyle.score > 70 ? 6 : 0))),
      confidence: technical.score >= 70 ? "MEDIUM" : "LOW",
      evidenceNote:
        "Test ve kalite farkındalığı reproduce, doğrulama, log/request kontrolü ve risk dili üzerinden değerlendirildi.",
    },
    communication: {
      score: clampScore(Math.max(technical.score, workStyle.score) - 2),
      confidence: confidenceForScore(Math.max(technical.score, workStyle.score)),
      evidenceNote:
        "Teknik iletişim; problem, kanıt, karar ve trade-off açıklama netliğiyle puanlandı.",
    },
  };
}

function insufficientEvidenceVerificationQuestions(context: DynamicContext) {
  return [
    "Bu senaryoda yaşanan problemi kendi cümlelerinle açıklar mısın?",
    isDataAnalyticsContext(context)
      ? "Funnel'ın 2. adımında düşüş olup olmadığını hangi temel veriyle kontrol ederdin?"
      : `${context.scenarioTitle} için ilk hangi temel teknik kanıtı kontrol ederdin?`,
    isDataAnalyticsContext(context)
      ? "Dashboard'daki metrik ile ham event verisi farklı çıkarsa neyi kontrol ederdin?"
      : "Sistemde görünen sonuç ile kaynak veri farklı çıkarsa neyi kontrol ederdin?",
    isDataAnalyticsContext(context)
      ? "Daha önce yaptığın bir SQL, dashboard veya veri analizi çalışmasından somut bir örnek gösterebilir misin?"
      : "Daha önce yaptığın benzer bir teknik çalışmadan somut bir örnek gösterebilir misin?",
    "Bu başvuruda teknik cevabın kısa kaldı; görüşmede çözüm yaklaşımını adım adım anlatabilir misin?",
  ];
}

function buildDynamicStrengths({
  context,
  technical,
  skillConsistency,
  github,
  ownership,
}: {
  context: DynamicContext;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  ownership: OwnershipResult;
}) {
  if (hasInsufficientTechnicalEvidence(technical)) return [];

  const strengths = [
    technical.score >= 70
      ? roleFamilyIncludes(context, "backend")
        ? "Backend/API/veri tutarlılığı senaryosunda anlamlı teknik akıl yürütme sinyali veriyor."
        : roleFamilyIncludes(context, "frontend")
          ? "Frontend/dashboard/API-state senaryosunda anlamlı teknik akıl yürütme sinyali veriyor."
          : "Dinamik senaryo bağlamında anlamlı teknik akıl yürütme sinyali veriyor."
      : "",
    skillConsistency.score >= 70
      ? "Test edilen yetenekler cevaplarda kısmen veya güçlü biçimde destekleniyor."
      : "",
    github.score >= 60
      ? "GitHub/proje notu ek bağlam sağlıyor; içerik otomatik doğrulanmadı."
      : "",
    ownership.score != null && ownership.score >= 70
      ? "Follow-up cevapları çözümü sahiplenme tarafında güçlü sinyal veriyor."
      : "",
  ].filter(Boolean);
  return dedupeSignals(
    strengths.length
      ? strengths
      : ["Adayın kanıtları manuel inceleme için temel sinyal sağlıyor."]
  );
}

function buildDynamicRisks({
  context,
  technical,
  skillConsistency,
  github,
  ownership,
  ownershipAlignment,
}: {
  context: DynamicContext;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  ownership: OwnershipResult;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
}) {
  if (hasInsufficientTechnicalEvidence(technical)) {
    return [
      "Adayın yazılı teknik yanıtları değerlendirilebilir kanıt içermiyor.",
      "Teknik yaklaşım yazılı yanıtlardan doğrulanamadı.",
      "Görüşmede adaydan senaryoyu kendi cümleleriyle yeniden açıklaması istenmeli.",
    ];
  }

  const risks = [
    technical.score < 60
      ? "Teknik senaryo cevabı sınırlı; adayın problemi uçtan uca açıklaması teknik görüşmede doğrulanmalı."
      : "",
    skillConsistency.score < 65
      ? "Test edilen yeteneklerin tamamı cevaplarda güçlü kanıtla desteklenmiyor."
      : "",
    ...ownership.risks,
    ownershipAlignment.warning,
    github.misses.find((item) => item.includes("GitHub")) ?? "",
    context.supportingSkills.length
      ? "Destekleyici yetenekler aday beyanıdır; bu modülde doğrudan test edilmedi."
      : "",
  ].filter(Boolean);
  return dedupeSignals(risks);
}

function buildDynamicInterviewQuestions({
  context,
  technical,
  ownership,
  ownershipAlignment,
}: {
  context: DynamicContext;
  technical: ScoreResult;
  ownership: OwnershipResult;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
}) {
  if (hasInsufficientTechnicalEvidence(technical)) {
    return insufficientEvidenceVerificationQuestions(context);
  }

  return dedupeQuestions([
    ...verificationQuestions(context, ownershipAlignment),
    technical.score < 70
      ? `${context.scenarioTitle} senaryosunda önce hangi kanıtı toplardın ve neden?`
      : "",
    ownership.status === "not_measured"
      ? "Bu çözümde en kritik teknik kararın neydi ve neden?"
      : "",
  ].filter(Boolean));
}

function buildDynamicSummary({
  candidate,
  context,
  segment,
  overallFit,
  technical,
  ownership,
}: {
  candidate: CandidateApplication;
  context: DynamicContext;
  segment: EvaluationSegment;
  overallFit: number;
  technical: ScoreResult;
  ownership: OwnershipResult;
}) {
  if (hasInsufficientTechnicalEvidence(technical)) {
    return `${candidate.fullName} için yazılı teknik yanıtlar değerlendirilebilir kanıt içermiyor. Teknik skor ${technical.score}/100 ve Segment ${segment}. Bu başvuru mevcut haliyle teknik yeterlilik değerlendirmesi için uygun kanıt sağlamıyor.`;
  }

  return `${candidate.fullName} için ${context.scenarioTitle} senaryosuna dayalı dinamik taslak değerlendirme ${overallFit}/100 ve Segment ${segment} gösteriyor. Teknik senaryo skoru ${technical.score}/100. ${ownership.summary}`;
}

function buildDynamicShortComment({
  context,
  technical,
  ownership,
  ownershipAlignment,
  overallFit,
}: {
  context: DynamicContext;
  technical: ScoreResult;
  ownership: OwnershipResult;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
  overallFit: number;
}) {
  if (hasInsufficientTechnicalEvidence(technical)) {
    return "Adayın yazılı teknik yanıtları değerlendirilebilir kanıt içermiyor; aday senaryoyu anlamış veya çözüm yaklaşımı kurmuş gibi yorumlanmamalıdır.";
  }

  if (ownershipAlignment.inconsistencyDetected) {
    return "İlk senaryo cevabı sınırlı kaldı; follow-up cevapları daha güçlü düşünme sinyali verse de bu derinlik farkı teknik görüşmede doğrulanmalıdır.";
  }
  if (technical.score >= 78 && ownership.score != null && ownership.score < 40) {
    return "Teknik cevap güçlü görünüyor; ancak çözümü kendi cümleleriyle açıklama ve kararlarını gerekçelendirme tarafında sinyal sınırlıdır.";
  }
  if (technical.score >= 78) {
    return roleFamilyIncludes(context, "backend")
      ? "Aday backend/API veri tutarlılığı senaryosunda güçlü teknik sinyaller veriyor; servis ve veri modeli kararları kısa teyitte doğrulanmalı."
      : roleFamilyIncludes(context, "frontend")
        ? "Aday frontend/dashboard veri akışı senaryosunda güçlü teknik sinyaller veriyor; state/request kararları kısa teyitte doğrulanmalı."
        : "Aday dinamik senaryoda güçlü teknik sinyaller veriyor; kararlarını kısa teyitte açıklaması önerilir.";
  }
  if (overallFit >= 65) {
    return "Aday doğru teknik başlıklara temas ediyor; ancak çözümün üretim seviyesi ve sahiplenme tarafı görüşmede netleştirilmeli.";
  }
  return "Aday temel farkındalık gösteriyor; ancak teknik senaryo kanıtı sınırlı kaldığı için manuel inceleme önerilir.";
}

function buildDynamicDetailedComment({
  context,
  technical,
  skillConsistency,
  github,
  ownership,
  ownershipAlignment,
  evidenceConfidence,
  verification,
}: {
  context: DynamicContext;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  ownership: OwnershipResult;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
  evidenceConfidence: EvidenceConfidence;
  verification: VerificationRecommendation;
}) {
  if (hasInsufficientTechnicalEvidence(technical)) {
    return [
      "Adayın yazılı teknik yanıtları değerlendirilebilir kanıt içermiyor.",
      "Bu başvuru mevcut haliyle teknik yeterlilik değerlendirmesi için uygun kanıt sağlamıyor.",
      "Görüşme yapılacaksa önce adaydan senaryoyu kendi cümleleriyle açıklaması ve temel doğrulama adımlarını anlatması istenmelidir.",
      `${verification.verificationLabel}: ${verification.reason} Değerlendirme güveni düşük seviyede tutuldu.`,
    ].join("\n\n");
  }

  const roleSentence = roleFamilyIncludes(context, "backend")
    ? `Yanıt, ${context.sector || "firma"} bağlamında API tutarlılığı, servisler arası veri akışı, log inceleme ve veri modeli ilişkisini ölçen bir senaryodan üretildi.`
    : roleFamilyIncludes(context, "frontend")
      ? `Yanıt, ${context.sector || "firma"} bağlamında dashboard/state yönetimi, async API veri akışı ve kullanıcıya görünen veri tutarlılığını ölçen bir senaryodan üretildi.`
      : `Yanıt, ${context.sector || "firma"} bağlamında uçtan uca teknik akıl yürütmeyi ölçen bir senaryodan üretildi.`;

  const technicalSentence =
    technical.score >= 78
      ? "Aday senaryoyu yalnızca semptom olarak değil; kanıt toplama, olası kök neden ve kalıcı çözüm ilişkisiyle ele alıyor."
      : technical.score >= 55
        ? "Aday doğru teknik başlıklara temas ediyor; ancak bazı alanlarda kanıt toplama ve kalıcı çözüm derinliği sınırlı."
        : "İlk teknik senaryo cevabı yüzeysel kaldı ve üretim seviyesinde problem çözme derinliği henüz görünmüyor.";

  const ownershipSentence = ownershipAlignment.inconsistencyDetected
    ? "İlk teknik senaryo cevabı yüzeysel kaldı; follow-up cevapları daha güçlü teknik düşünme sinyali veriyor. Bu derinlik farkı teknik görüşmede doğrulanmalıdır."
    : ownership.status === "not_measured"
      ? "Follow-up cevapları henüz alınmadığı için çözümü sahiplenme ölçülmedi."
      : ownership.score != null && ownership.score >= 75
        ? "Follow-up cevapları güçlü; aday teknik kararlarını kendi cümleleriyle gerekçelendirebiliyor."
        : ownership.score != null && ownership.score < 40
          ? "Follow-up cevapları çözümü sahiplenme tarafında sınırlı kalıyor; adayın kararlarını kendi cümleleriyle açıklaması istenmelidir."
          : "Follow-up cevapları kısmi sahiplenme sinyali veriyor, ancak teknik görüşmede netleştirilmesi faydalı olur.";

  const evidenceSentence = `Test edilen yetenekler ${context.testedSkills.join(", ") || "senaryo paketi"} üzerinden okundu; destekleyici yetenekler profil bağlamıdır ve doğrudan test edilmiş kabul edilmedi. GitHub/proje katkısı otomatik analiz edilmediği için ayrıca doğrulanmalıdır.`;
  const actionSentence = `${verification.verificationLabel}: ${verification.reason} Değerlendirme güveni ${evidenceConfidence === "HIGH" ? "yüksek" : evidenceConfidence === "MEDIUM" ? "orta" : "düşük"} seviyede tutuldu.`;

  return [roleSentence, technicalSentence, ownershipSentence, evidenceSentence, actionSentence].join("\n\n");
}

function buildDynamicDebugJson({
  candidate,
  context,
  segment,
  overallFit,
  rawOverallFit,
  capsApplied,
  confidenceReason,
  technicalQuality,
  technical,
  skillConsistency,
  github,
  motivation,
  workStyle,
  ownership,
  ownershipAlignment,
  ownershipBoost,
  candidateSkillMatch,
  englishEvaluation,
  englishOverallWeight,
  verification,
  evidenceConfidence,
}: {
  candidate: CandidateApplication;
  context: DynamicContext;
  segment: EvaluationSegment;
  overallFit: number;
  rawOverallFit: number;
  capsApplied: string[];
  confidenceReason: string;
  technicalQuality: ReturnType<typeof dynamicScenarioEvidenceQuality>;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  motivation: ScoreResult;
  workStyle: ScoreResult;
  ownership: OwnershipResult;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
  ownershipBoost: number;
  candidateSkillMatch: CandidateSkillMatchResult;
  englishEvaluation: EnglishRoleFitEvaluation;
  englishOverallWeight: number;
  verification: VerificationRecommendation;
  evidenceConfidence: EvidenceConfidence;
}): RubricDebugJson & Record<string, unknown> {
  const weightedCalculation = {
    technicalScenario: {
      ...contribution(technical.score, WEIGHTS.technicalScenarioScore),
      note: "Primary signal for dynamic scenario fit.",
    },
    skillConsistency: {
      ...contribution(skillConsistency.score, WEIGHTS.skillConsistencyScore),
      note:
        "Package alignment and no-supporting-skill-boost are guardrail metadata; skill consistency contribution is bounded.",
    },
    githubEvidence: {
      ...contribution(github.score, WEIGHTS.githubEvidenceScore),
      note:
        "GitHub automatic analysis is not active in v1; this score affects evidence confidence and verification notes, not overallFit.",
    },
    motivation: {
      ...contribution(motivation.score, WEIGHTS.motivationScore),
      note:
        "Motivation supports role interest but should not compensate for limited technical evidence.",
    },
    workStyle: {
      ...contribution(workStyle.score, WEIGHTS.workStyleScore),
      note:
        "Work style is a low-weight profile signal and does not dominate technical evidence.",
    },
    ownership: {
      score: ownership.score,
      weight: 0,
      contribution: ownershipBoost,
      note:
        "Ownership is a confidence/verification layer in v1; optional boost max +2 and only when measured, aligned, and technicalScenario >= 80.",
    },
    candidateSkillMatch: {
      score: candidateSkillMatch.requiredSkillMatchScore,
      weight: 0,
      contribution: candidateSkillMatch.scoreImpact,
      note: candidateSkillMatch.note,
    },
    englishFit: {
      score: englishEvaluation.enabled ? englishEvaluation.score : null,
      weight: englishOverallWeight,
      contribution: englishEvaluation.weightedContribution,
      note:
        englishEvaluation.enabled && englishEvaluation.includedInOverall
          ? "English Role Fit is a separate bounded signal; it does not change technicalScenarioScore."
          : "English Role Fit is disabled or report-only; it does not affect overallFit.",
    },
    baseTotalBeforeBoost: Math.round(
      technical.score * WEIGHTS.technicalScenarioScore +
        skillConsistency.score * WEIGHTS.skillConsistencyScore +
        github.score * WEIGHTS.githubEvidenceScore +
        motivation.score * WEIGHTS.motivationScore +
        workStyle.score * WEIGHTS.workStyleScore
    ),
    rawTotal: rawOverallFit,
    total: overallFit,
  };
  const expectedStrongSignalsMatched =
    technical.expectedStrongSignalsMatched ??
    signalMatches(dynamicScenarioText(candidate), context.expectedStrongSignals);
  const weakSignalsDetected =
    technical.weakSignalsDetected ??
    signalMatches(dynamicScenarioText(candidate), context.weakSignals);
  const suppressedWeakSignals = technical.suppressedWeakSignals ?? [];
  const insufficientTechnicalEvidence =
    technicalQuality.missing || technicalQuality.invalid;
  const motivationInsufficient = motivation.caps?.includes(
    "motivation_insufficient_or_nonsense_evidence"
  );
  return {
    candidateId: candidate.id,
    evaluationSource: "RUBRIC_DRAFT",
    evaluationConfigVersion: CONFIG_VERSION,
    overallFit,
    segment,
    evidenceConfidence,
    scoreBreakdown: {
      technicalScenario: {
        score: technical.score,
        breakdown: technical.breakdown,
        maxBreakdown: technical.maxBreakdown,
        notes: dedupeSignals([...technical.hits, ...technical.misses]),
      },
      skillConsistency,
      githubEvidence: github,
      motivation,
      workStyle,
      ownership: {
        score: ownership.score,
        status: ownership.status,
        confidence: ownership.confidence,
        signals: ownership.signals,
        risks: ownership.risks,
      },
      englishFit: englishEvaluation.enabled ? englishEvaluation : undefined,
    },
    englishEvaluation: englishEvaluation.enabled ? englishEvaluation : undefined,
    capsApplied: dedupeSignals([
      ...capsApplied,
      ...(technical.caps ?? []),
      ...(skillConsistency.caps ?? []),
      ...(github.caps ?? []),
      ...(motivation.caps ?? []),
      ...(workStyle.caps ?? []),
    ]),
    weightedCalculation,
    evidenceConfidenceReason: confidenceReason,
    technicalScenarioMissing: technicalQuality.missing,
    technicalScenarioInvalid: technicalQuality.invalid,
    technicalScenarioInvalidReason: insufficientTechnicalEvidence
      ? "insufficient_or_nonsense_evidence"
      : undefined,
    technicalScenarioEvidenceLength: technicalQuality.length,
    missingEvidencePenaltyApplied: technicalQuality.missing || technicalQuality.invalid,
    ownershipFollowupPresent: ownership.status === "measured",
    ownershipScore: ownership.score,
    ownershipSignals: ownership.signals,
    ownershipRisks: ownership.risks,
    aiUsageDeclared: ownership.aiUsageDeclared,
    ownershipMissingPenaltyApplied: ownership.status === "not_measured",
    ownershipConfidence: ownership.confidence,
    ownershipConfidenceReason: ownership.summary,
    ownershipTechnicalAlignment: ownershipAlignment.value,
    ownershipTechnicalAlignmentReason: ownershipAlignment.reason,
    ownershipCanBoostOverall:
      ownership.status === "measured" &&
      technical.score >= 80 &&
      (ownership.score ?? 0) >= 75 &&
      !ownershipAlignment.inconsistencyDetected,
    ownershipBoostApplied: ownershipBoost,
    ownershipVerificationWarning: ownershipAlignment.warning,
    technicalOwnershipInconsistencyDetected: ownershipAlignment.inconsistencyDetected,
    skillContext: {
      testedSkills: context.testedSkills,
      selectedSkillOptionIds: candidateSkillMatch.selectedSkillOptionIds,
      selectedCandidateSkillOptionIds:
        candidateSkillMatch.selectedCandidateSkillOptionIds,
      selectedCoreSkillOptionIds:
        candidateSkillMatch.selectedCoreSkillOptionIds,
      selectedSupportingSkillOptionIds:
        candidateSkillMatch.selectedSupportingSkillOptionIds,
      selectedMappedTestedSkills:
        candidateSkillMatch.selectedMappedTestedSkills,
      selectedTestedSkills: candidateSkillMatch.selectedTestedSkills,
      coreSkillMatchRatio: candidateSkillMatch.coreSkillMatchRatio,
      coreSkillMatchScore: candidateSkillMatch.coreSkillMatchScore,
      coreSkillScoreImpact: candidateSkillMatch.coreSkillScoreImpact,
      testedSkillMatchRatio: candidateSkillMatch.testedSkillMatchRatio,
      requiredSkillMatchScore: candidateSkillMatch.requiredSkillMatchScore,
      scoreImpact: candidateSkillMatch.scoreImpact,
      selectedSupportingSkills: candidateSkillMatch.selectedSupportingSkills,
      supportingSkills: candidateSkillMatch.supportingSkills,
      supportingSkillsScored: false,
      note: "Dynamic skill consistency uses tested skills from the scenario package. Candidate tested-skill self-declaration is bounded profile-fit metadata. Supporting skills are profile context only.",
    },
    candidateSkillProfile: candidateSkillMatch,
    detectedSignals: {
      strongSignals: insufficientTechnicalEvidence
        ? []
        : dedupeSignals([
            ...technical.hits,
            ...expectedStrongSignalsMatched,
          ]),
      weakSignals: insufficientTechnicalEvidence
        ? [
            "Dinamik teknik senaryo cevabı değerlendirilebilir kanıt içermiyor.",
            "Yanıtlar boş, çok kısa veya anlamsız.",
          ]
        : dedupeSignals([...technical.misses, ...weakSignalsDetected]),
      missingSignals: insufficientTechnicalEvidence
        ? [
            "Teknik yaklaşım yazılı yanıtlardan doğrulanamadı.",
            "Görüşmede adaydan senaryoyu kendi cümleleriyle yeniden açıklaması istenmeli.",
            ...github.misses,
            ...(motivationInsufficient ? motivation.misses : []),
          ]
        : dedupeSignals([
            ...skillConsistency.misses,
            ...github.misses,
            ...(motivationInsufficient ? motivation.misses : []),
          ]),
    },
    miniVerification: {
      miniVerificationRequired: verification.required,
      miniVerificationPriority: verification.priority,
      miniVerificationReason: verification.reason,
      miniVerificationQuestions: dedupeQuestions(verification.questions),
      triggeredRules: verification.triggeredRules,
      verificationType: verification.verificationType,
      verificationLabel: verification.verificationLabel,
      verificationReasonCategory: verification.verificationReasonCategory,
      isStandardTopCandidateReview: verification.isStandardTopCandidateReview,
      isRiskBasedVerification: verification.isRiskBasedVerification,
    },
    applicationSource: candidate.applicationSource,
    scenarioPackageId: context.packageId,
    jobAnalysisId: context.jobAnalysisId,
    rubricProfile: context.rubricProfile,
    scenarioType: context.scenarioType,
    roleFamily: context.roleFamily,
    sector: context.sector,
    measuredSkillAreas: context.measuredSkillAreas,
    testedSkills: context.testedSkills,
    supportingSkills: context.supportingSkills,
    dynamicScenarioAnswersCoverage: dynamicScenarioAnswers(candidate).map((answer) => ({
      label: answer.label,
      length: answer.value.trim().length,
      present: answer.value.trim().length > 0,
    })),
    expectedStrongSignalsMatched: insufficientTechnicalEvidence
      ? []
      : expectedStrongSignalsMatched,
    weakSignalsDetected: insufficientTechnicalEvidence
      ? [
          "Dinamik teknik senaryo cevabı değerlendirilebilir kanıt içermiyor.",
          "Yanıtlar boş, çok kısa veya anlamsız.",
        ]
      : weakSignalsDetected,
    suppressedWeakSignals,
    signalConflictResolutionApplied: suppressedWeakSignals.length > 0,
    dynamicTechnicalScenarioScore: technical.score,
    answerQualityGate: technicalQuality,
    motivationQualityGate: classifyAnswerQuality(candidate.motivation ?? ""),
    verificationType: verification.verificationType,
    verificationLabel: verification.verificationLabel,
    skillAreaDisplayMode: "fixed_with_not_measured",
    dedupedVerificationQuestions: dedupeQuestions(verification.questions),
    roleAwareReportLanguage: true,
  };
}

function dynamicTechnicalMaxBreakdown() {
  return {
    scenarioUnderstanding: 25,
    investigationApproach: 20,
    solutionDesign: 25,
    scenarioSpecificSignalMatch: 15,
    technicalCommunication: 15,
  };
}

function dynamicScenarioAnswers(candidate: CandidateApplication) {
  const dynamic = candidate.dynamicScenarioAnswers ?? [];
  if (dynamic.length) return dynamic;
  return [
    { label: "Problem analizi", value: candidate.scenario.problemAnalysis },
    { label: "Debugging / inceleme yaklaşımı", value: candidate.scenario.debuggingApproach },
    { label: "Önerilen çözüm", value: candidate.scenario.proposedSolution },
    { label: "Opsiyonel kod / pseudo-code", value: candidate.scenario.codeSnippet ?? "" },
  ];
}

function dynamicFollowUpAnswers(candidate: CandidateApplication) {
  const dynamic = candidate.dynamicFollowUpAnswers ?? [];
  if (dynamic.length) return dynamic;
  return [
    {
      question: "Bu çözümde en kritik teknik karar neydi?",
      answer: candidate.technicalFollowUp.criticalDecision ?? "",
    },
    {
      question: "Bu çözümü hangi trade-off ile seçerdin?",
      answer: candidate.technicalFollowUp.tradeoffChoice ?? "",
    },
    {
      question: "Bu problemi gerçek projede nasıl test ederdin?",
      answer: candidate.technicalFollowUp.reproductionPlan ?? "",
    },
    {
      question: "Bu cevabı hazırlarken AI kullandın mı?",
      answer: candidate.technicalFollowUp.aiUsage ?? "",
    },
  ];
}

function dynamicScenarioText(candidate: CandidateApplication) {
  return dynamicScenarioAnswers(candidate)
    .map((answer) => `${answer.label}\n${answer.value}`)
    .join("\n\n");
}

type AnswerQuality = "empty" | "too_short" | "nonsense" | "low_information" | "evaluable";

function dynamicScenarioEvidenceQuality(candidate: CandidateApplication) {
  const answerQuality = dynamicScenarioAnswers(candidate).map((answer) => ({
    label: answer.label,
    length: answer.value.trim().length,
    ...classifyAnswerQuality(answer.value),
  }));
  const critical = answerQuality.filter(
    (answer) => !/kod|code|pseudo/i.test(answer.label)
  );
  const evaluated = critical.length ? critical : answerQuality;
  const evaluableCount = evaluated.filter(
    (answer) => answer.quality === "evaluable"
  ).length;
  const insufficientCount = evaluated.length - evaluableCount;
  const text = dynamicScenarioAnswers(candidate)
    .map((answer) => answer.value.trim())
    .filter(Boolean)
    .join(" ");
  const missing = evaluated.every((answer) => answer.quality === "empty");
  const invalid = !missing && evaluableCount === 0;
  return {
    missing,
    invalid,
    length: text.length,
    answerQuality,
    evaluableAnswerCount: evaluableCount,
    insufficientAnswerCount: insufficientCount,
    reasonCode: missing
      ? "missing_technical_evidence"
      : invalid
        ? "insufficient_or_nonsense_evidence"
        : undefined,
    reason: missing
      ? "Dinamik teknik senaryo cevabı boş veya çok kısa."
      : invalid
        ? "Dinamik teknik senaryo cevabı boş, çok kısa veya anlamsız olduğu için değerlendirilebilir kanıt içermiyor."
        : undefined,
  };
}

function classifyAnswerQuality(value: string): {
  quality: AnswerQuality;
  reason?: string;
} {
  const trimmed = value.trim();
  if (!trimmed) return { quality: "empty", reason: "empty" };

  const normalized = normalizeText(trimmed);
  const compact = normalized.replace(/\s+/g, "");
  const words = normalized
    .split(/\s+/)
    .filter((word) => /[a-zçğıöşü]/i.test(word));
  const meaningfulWords = words.filter((word) => isMeaningfulWord(word));
  const hasTechnicalTerm = hasTechnicalMeaning(trimmed);

  if (isNonsenseText(normalized, compact)) {
    return { quality: "nonsense", reason: "nonsense_pattern" };
  }
  if (trimmed.length < 12) {
    return { quality: "too_short", reason: "under_12_chars" };
  }
  if (trimmed.length < 30 && !hasTechnicalTerm) {
    return { quality: "too_short", reason: "under_30_chars_without_technical_term" };
  }
  if (meaningfulWords.length < 5 && !hasTechnicalTerm) {
    return { quality: "low_information", reason: "few_meaningful_words" };
  }
  if (meaningfulWords.length < 3 && hasTechnicalTerm && trimmed.length < 35) {
    return { quality: "low_information", reason: "technical_term_without_explanation" };
  }
  return { quality: "evaluable" };
}

function isNonsenseText(normalized: string, compact: string) {
  if (
    /^(?:as+d+)+a*$|^asdf\w*$|^qwerty\w*$|^123+123*$|^(?:test|deneme|bilmiyorum|bilmiyorum\.|yok|hayır|hayir|no|-|n\/?a)$/.test(
      normalized
    )
  ) {
    return true;
  }
  if (/^(.)\1{5,}$/.test(compact)) return true;
  if (/^(\w{2,5})\1{2,}$/.test(compact)) return true;
  if (/^\d+$/.test(compact)) return true;

  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length >= 3 && new Set(tokens).size <= 1) return true;
  const alpha = compact.replace(/[^a-zçğıöşü]/gi, "");
  if (alpha.length >= 8) {
    const vowelCount = (alpha.match(/[aeıioöuü]/gi) ?? []).length;
    if (vowelCount <= 1 && !hasTechnicalMeaning(normalized)) return true;
  }
  return false;
}

function isMeaningfulWord(word: string) {
  if (word.length < 3) return false;
  if (/^(asdf|asdasd|qwerty|test|deneme|yok|hayir|hayır|bilmiyorum)$/.test(word)) {
    return false;
  }
  if (/^\d+$/.test(word)) return false;
  return /[aeıioöuü]/i.test(word) || hasTechnicalMeaning(word);
}

function hasTechnicalMeaning(value: string) {
  return /sql|event|dashboard|funnel|metric|metrik|segment|cohort|api|db|database|veri|log|cache|state|request|response|test|debug|reproduce|user_id|timestamp|query|sorgu|tablo|filter|filtre|count|distinct|step|adım|adim|tracking|validation|doğrula|dogrula/i.test(
    value
  );
}

function hasInsufficientTechnicalEvidence(technical: ScoreResult) {
  return (technical.caps ?? []).includes("insufficient_or_nonsense_evidence");
}

function isDataAnalyticsContext(context: DynamicContext) {
  if (isSeniorFullStackMetricReportingContext(context)) return false;
  const tested = context.testedSkills.join(" ");
  const scenarioText = `${context.jobTitle} ${context.scenarioType} ${context.scenarioTitle}`;
  return (
    /(^|\W)data\s*\/?\s*analytics|analytics|analyst/i.test(context.roleFamily) ||
    /data\s*\/?\s*analytics|product data|data analyst|analyst/i.test(
      `${context.roleFamily} ${context.jobTitle}`
    ) ||
    (!roleFamilyIncludes(context, "full") &&
      /analytics|metric|metrik|dashboard|funnel/i.test(scenarioText)) ||
    /event tracking|data validation|funnel analysis|metric definition/i.test(tested)
  );
}

function isJuniorEngineeringContext(context: DynamicContext) {
  if (isDataAnalyticsContext(context) || isSeniorFullStackMetricReportingContext(context)) {
    return false;
  }
  const roleText = normalizeText(
    `${context.roleFamily} ${context.jobTitle} ${context.seniority} ${context.scenarioType} ${context.rubricProfile}`
  );
  return (
    /junior/.test(roleText) &&
    /(frontend|backend|full.?stack|fullstack)/.test(roleText)
  );
}

function isSeniorFullStackMetricReportingContext(context: DynamicContext) {
  const text = normalizeText(
    [
      context.roleFamily,
      context.seniority,
      context.sector,
      context.productType,
      context.jobTitle,
      context.scenarioTitle,
      context.scenarioType,
      context.rubricProfile,
      context.candidateTask,
      context.measuredSkillAreas.join(" "),
      context.testedSkills.join(" "),
    ]
      .filter(Boolean)
      .join(" ")
  );
  return (
    /full.?stack|fullstack/.test(text) &&
    /senior/.test(text) &&
    /metric|metrik|report|rapor|dashboard|reporting/.test(text) &&
    /architecture|mimari|standard|standart|governance|dictionary|contract|api|edtech|education|learning/.test(
      text
    )
  );
}

function juniorEngineeringEvidenceProfile(text: string, context: DynamicContext) {
  const normalized = normalizeText(text);
  const isFrontend = roleFamilyIncludes(context, "frontend");
  const isBackend = roleFamilyIncludes(context, "backend");
  const isFullstack = roleFamilyIncludes(context, "full");

  const hasServerClientStateDistinction =
    /(server|backend|api response|api yanıt|api yanit|api cevab).{0,80}(client|local state|state|ui state|ekran)|client.{0,80}(server|backend|api response|api yanıt|api yanit|api cevab)|server state.{0,80}client state/.test(
      normalized
    );
  const hasLoadingState = /loading|pending|bekleme|yüklen|yuklen/.test(normalized);
  const hasErrorState = /error state|hata state|hata durumu|error|hata mesaj|hata/.test(normalized);
  const hasDisabledUntilResolved =
    /(disabled|kapalı|kapali|kilitlen|aktif olmamal|açılmamal|acilmamal|kapat).{0,80}(api|response|cevap|veri|data|resolved|çözül|cozul|loading|pending)|(?:api|response|cevap|veri|data).{0,80}(disabled|kapalı|kapali|aktif olmamal|açılmamal|acilmamal)/.test(
      normalized
    );
  const hasDuplicateOrEarlySubmitPrevention =
    /duplicate click|duplicate submit|çift tık|cift tik|ikinci tık|ikinci tik|erken submit|early submit|tekrar tıklama|tekrar tiklama|pending state sırasında ikinci|buton kilitlen|retry-safe|idempotency-lite/.test(
      normalized
    );
  const hasStaleRaceAwareness =
    /stale|race condition|race|eski response|eski state|cache|request id|request yarış|request yaris/.test(
      normalized
    );
  const hasFrontendTest =
    /component test|unit test|integration test|frontend test|test/.test(normalized);
  const hasManualTestOnly =
    /manuel test|manual test/.test(normalized) &&
    !/component test|unit test|integration test|regression test|test senaryo|test case|e2e/.test(
      normalized
    );
  const hasBrowserNetworkResponse =
    /(browser network|network tab|network response|network çıkt|network cikt|devtools|api response|api yanıt|api yanit|api cevab|request response)/.test(
      normalized
    );
  const hasUiRenderStateLink =
    /(ui render|ekran çıkt|ekran cikt|render çıkt|render cikt|ekranda görünen|ekranda gorunen|liste state|ui state|component state).{0,120}(api|response|state|render|liste|veri)|(?:api|response|state|render|liste|veri).{0,120}(ui render|ekran çıkt|ekran cikt|render çıkt|render cikt|ekranda görünen|ekranda gorunen|component state)/.test(
      normalized
    );
  const hasRequestOrderingEvidence =
    /request ordering|request sırası|request sirasi|istek sırası|istek sirasi|timestamp|geç dönen|gec donen|geç gelen|gec gelen|eski request.{0,80}ez|eski response.{0,80}ez|yeni state.{0,80}ez/.test(
      normalized
    );
  const hasCachePreviousDataEvidence =
    /cache|previous data|old data|eski data|eski veri|stale data/.test(
      normalized
    );
  const frontendStateScenarioMentions = [
    hasLoadingState,
    hasErrorState,
    /success state|başarılı response|basarili response|successful response|empty state|boş state|bos state/.test(
      normalized
    ),
    hasStaleRaceAwareness || hasRequestOrderingEvidence,
    /remount|mount|unmount|component açıl|component acil/.test(normalized),
  ].filter(Boolean).length;
  const hasSpecificFrontendTest =
    /component test|unit test|integration test|regression test|e2e|test senaryo|test case/.test(
      normalized
    ) ||
    (/test/.test(normalized) &&
      frontendStateScenarioMentions >= 3 &&
      !hasManualTestOnly);
  const hasSustainableFrontendSolution =
    /abortcontroller|abort controller|request id|requestid|ignore flag|iscurrent|cancelled|cancel|take latest|takelatest|stale response discard|stale response'u discard|cache invalidation|query key|react query|state reset|guard/.test(
      normalized
    );
  const hasFrontendCausalExplanation =
    hasCauseEffectLanguage(normalized) &&
    /(api|response|request|state|render|loading|error|stale|cache|liste|component)/.test(
      normalized
    );
  const genericFrontendSignalCount = [
    /api çalış|api calis|api geliyor|api isteği|api istegi|api response/.test(normalized),
    /listeyi yenile|liste yenilen|liste güncellen|liste guncellen|tekrar fetch|refetch|yeniden fetch/.test(
      normalized
    ),
    hasLoadingState,
    hasErrorState,
    /tekrar dene|retry button|try again/.test(normalized),
    hasManualTestOnly,
    /component açılınca|component acilinca|component mount|sayfa açılınca|sayfa acilinca/.test(
      normalized
    ),
  ].filter(Boolean).length;
  const hasAccessibilityOrFeedback =
    /accessibility|erişilebilir|erisilebilir|focus|feedback|anlaşılır mesaj|anlasilir mesaj|kullanıcıya loading feedback|kullaniciya loading feedback/.test(
      normalized
    );

  const hasUiApiDbChain =
    /(ui state|uı state)/.test(normalized) &&
    /(api response|apı response|api yanıt|apı yanıt|api yanit|apı yanit|api cevab|apı cevab|api success|apı success|api başarılı|apı başarılı|api basarili|apı basarili)/.test(
      normalized
    ) &&
    /(db|database|veritaban|persistence|record|kayıt|kayit)/.test(normalized);
  const hasConfirmedSaveBeforeSuccess =
    /(success|submitted|başarı|basari|başarılı|basarili).{0,80}(confirmed save|db kaydı|db kaydi|db record|backend save|api success|apı success|doğrulan|dogrulan|kayıt oluş|kayit olus)|(?:confirmed save|db kaydı|db kaydi|db record|backend save|api success|apı success|doğrulan|dogrulan).{0,80}(success|submitted|başarı|basari|başarılı|basarili)/.test(
      normalized
    );
  const hasDbPersistenceCheck =
    /(db|database|veritaban|persistence|record|kayıt|kayit).{0,80}(oluş|olus|doğrulan|dogrulan|kontrol|incelen|var mı|var mi)|(?:db|database|veritaban|persistence).{0,80}(path|transaction)/.test(
      normalized
    );
  const hasBackendValidation = /backend validation|validation sonucu|backend'de validation|transaction|persistence path/.test(
    normalized
  );
  const hasIntegrationOrE2eTest = /integration test|entegrasyon testi|e2e test|uçtan uca|uctan uca/.test(
    normalized
  );

  const hasRetryOrIdempotencyIssue = /retry|timeout|idempotency|idempotent|duplicate/.test(
    normalized
  );
  const hasIdempotencyOrDeterministicKey =
    /idempotency key|idempotent|deterministic|unique key|sertifika key|certificate key/.test(
      normalized
    );
  const hasTransactionOrUniqueConstraint =
    /transaction|unique constraint|constraint|tekil constraint|benzersiz constraint/.test(
      normalized
    );
  const hasExistingRecordCheck =
    /existing|already exists|mevcut sertifika|mevcut kayıt|mevcut kayit|create öncesi|create oncesi/.test(
      normalized
    );
  const hasTimeoutRetrySafeHandling =
    /timeout.{0,80}(retry|tekrar|mevcut|safe|güvenli|guvenli)|retry-safe|client tekrar denese|tekrar denese/.test(
      normalized
    );
  const hasConcurrentRequestAwareness = /concurrent|aynı anda|ayni anda|race|parallel/.test(normalized);
  const hasBackendTest = /backend test|repeated request|concurrent call|test/.test(normalized);
  const hasBackendMonitoring = /monitoring|monitor|log|duplicate attempt|alert|alarm/.test(normalized);

  return {
    isFrontend,
    isBackend,
    isFullstack,
    hasServerClientStateDistinction,
    hasLoadingState,
    hasErrorState,
    hasDisabledUntilResolved,
    hasDuplicateOrEarlySubmitPrevention,
    hasStaleRaceAwareness,
    hasFrontendTest,
    hasManualTestOnly,
    hasBrowserNetworkResponse,
    hasUiRenderStateLink,
    hasRequestOrderingEvidence,
    hasCachePreviousDataEvidence,
    hasSpecificFrontendTest,
    hasSustainableFrontendSolution,
    hasFrontendCausalExplanation,
    genericFrontendSignalCount,
    hasAccessibilityOrFeedback,
    hasUiApiDbChain,
    hasConfirmedSaveBeforeSuccess,
    hasDbPersistenceCheck,
    hasBackendValidation,
    hasIntegrationOrE2eTest,
    hasRetryOrIdempotencyIssue,
    hasIdempotencyOrDeterministicKey,
    hasTransactionOrUniqueConstraint,
    hasExistingRecordCheck,
    hasTimeoutRetrySafeHandling,
    hasConcurrentRequestAwareness,
    hasBackendTest,
    hasBackendMonitoring,
  };
}

function juniorFrontendCriticalSignalCount(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  return [
    evidence.hasServerClientStateDistinction,
    evidence.hasLoadingState && evidence.hasErrorState,
    evidence.hasDisabledUntilResolved,
    evidence.hasDuplicateOrEarlySubmitPrevention,
    evidence.hasStaleRaceAwareness,
    evidence.hasFrontendTest,
    evidence.hasAccessibilityOrFeedback,
  ].filter(Boolean).length;
}

function hasStrongJuniorFrontendEvidence(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  return (
    evidence.isFrontend &&
    evidence.hasServerClientStateDistinction &&
    evidence.hasLoadingState &&
    evidence.hasErrorState &&
    evidence.hasDuplicateOrEarlySubmitPrevention &&
    juniorFrontendCriticalSignalCount(evidence) >= 4
  );
}

function isJuniorFrontendApiStateContext(context: DynamicContext) {
  if (!isJuniorEngineeringContext(context) || !roleFamilyIncludes(context, "frontend")) {
    return false;
  }
  const text = normalizeText(
    [
      context.scenarioTitle,
      context.scenarioType,
      context.rubricProfile,
      context.candidateTask,
      context.testedSkills.join(" "),
      context.measuredSkillAreas.join(" "),
    ].join(" ")
  );
  return /(api|response|loading|error|state|component|react|liste|list|form|request)/.test(
    text
  );
}

function juniorFrontendDeepSignalCount(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  return [
    evidence.hasServerClientStateDistinction,
    hasJuniorFrontendEvidenceOrdering(evidence),
    evidence.hasRequestOrderingEvidence || evidence.hasStaleRaceAwareness,
    evidence.hasCachePreviousDataEvidence,
    evidence.hasSpecificFrontendTest,
    evidence.hasSustainableFrontendSolution,
    evidence.hasFrontendCausalExplanation,
  ].filter(Boolean).length;
}

function hasJuniorFrontendEvidenceOrdering(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  return (
    evidence.hasBrowserNetworkResponse &&
    evidence.hasUiRenderStateLink &&
    (evidence.hasRequestOrderingEvidence ||
      evidence.hasCachePreviousDataEvidence ||
      evidence.hasStaleRaceAwareness)
  );
}

function isShallowJuniorFrontendAnswer(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  if (!evidence.isFrontend) return false;
  if (hasStrongJuniorFrontendEvidence(evidence)) return false;
  return (
    evidence.genericFrontendSignalCount >= 3 &&
    juniorFrontendDeepSignalCount(evidence) <= 1 &&
    !evidence.hasSustainableFrontendSolution &&
    !evidence.hasSpecificFrontendTest
  );
}

function juniorFrontendTestedSkillEvidenceLevel(
  skill: string,
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>,
  text: string
) {
  const normalizedSkill = normalizeSkillLabel(skill);
  const normalizedText = normalizeText(text);
  if (/react|component|ui/.test(normalizedSkill)) {
    if (
      evidence.hasUiRenderStateLink ||
      evidence.hasServerClientStateDistinction ||
      /(component state|props|render|remount|mount|useeffect|hook)/.test(normalizedText)
    ) {
      return evidence.hasUiRenderStateLink || evidence.hasServerClientStateDistinction ? 2 : 1;
    }
    return 0;
  }
  if (/api|response|request|rest/.test(normalizedSkill)) {
    if (hasJuniorFrontendEvidenceOrdering(evidence)) return 2;
    if (evidence.hasBrowserNetworkResponse || /api|request|response|fetch|endpoint/.test(normalizedText)) {
      return 1;
    }
    return 0;
  }
  if (/state|cache|stale/.test(normalizedSkill)) {
    if (
      evidence.hasServerClientStateDistinction ||
      evidence.hasCachePreviousDataEvidence ||
      evidence.hasRequestOrderingEvidence ||
      evidence.hasSustainableFrontendSolution
    ) {
      return evidence.hasCachePreviousDataEvidence ||
        evidence.hasRequestOrderingEvidence ||
        evidence.hasSustainableFrontendSolution
        ? 2
        : 1;
    }
    if (/state|loading|error/.test(normalizedText)) return 1;
    return 0;
  }
  if (/loading|error|hata/.test(normalizedSkill)) {
    if (
      evidence.hasLoadingState &&
      evidence.hasErrorState &&
      (evidence.hasSpecificFrontendTest ||
        evidence.hasSustainableFrontendSolution ||
        evidence.hasFrontendCausalExplanation)
    ) {
      return 2;
    }
    if (evidence.hasLoadingState || evidence.hasErrorState) return 1;
    return 0;
  }
  if (/test|quality|kalite/.test(normalizedSkill)) {
    if (evidence.hasSpecificFrontendTest) return 2;
    if (evidence.hasFrontendTest) return 1;
    return 0;
  }
  if (/form|submit|refresh|liste|list/.test(normalizedSkill)) {
    if (evidence.hasDuplicateOrEarlySubmitPrevention || evidence.hasSustainableFrontendSolution) {
      return 2;
    }
    if (/form|submit|liste|list|refresh|yenile/.test(normalizedText)) return 1;
    return 0;
  }
  if (/communication|iletişim|iletisim|problem|debug|technical/.test(normalizedSkill)) {
    if (evidence.hasFrontendCausalExplanation && juniorFrontendDeepSignalCount(evidence) >= 2) {
      return 2;
    }
    if (evidence.hasFrontendCausalExplanation || evidence.genericFrontendSignalCount >= 2) {
      return 1;
    }
    return 0;
  }
  return 0;
}

function scoreJuniorFrontendRoleCriticalEvidence(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  return (
    (evidence.hasBrowserNetworkResponse ? 2 : 0) +
    (evidence.hasUiRenderStateLink ? 2 : 0) +
    (evidence.hasRequestOrderingEvidence || evidence.hasStaleRaceAwareness ? 3 : 0) +
    (evidence.hasSpecificFrontendTest ? 3 : 0) +
    (evidence.hasSustainableFrontendSolution ? 3 : 0) +
    (evidence.hasFrontendCausalExplanation ? 2 : 0)
  );
}

function juniorBackendCriticalSignalCount(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  return [
    evidence.hasRetryOrIdempotencyIssue,
    evidence.hasIdempotencyOrDeterministicKey,
    evidence.hasTransactionOrUniqueConstraint,
    evidence.hasExistingRecordCheck,
    evidence.hasTimeoutRetrySafeHandling,
    evidence.hasConcurrentRequestAwareness,
    evidence.hasBackendTest,
    evidence.hasBackendMonitoring,
  ].filter(Boolean).length;
}

function hasStrongJuniorBackendEvidence(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  return (
    evidence.isBackend &&
    evidence.hasRetryOrIdempotencyIssue &&
    evidence.hasIdempotencyOrDeterministicKey &&
    evidence.hasTransactionOrUniqueConstraint &&
    juniorBackendCriticalSignalCount(evidence) >= 5
  );
}

function juniorFullstackCriticalSignalCount(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  return [
    evidence.hasUiApiDbChain,
    evidence.hasConfirmedSaveBeforeSuccess,
    evidence.hasLoadingState || evidence.hasErrorState,
    evidence.hasDuplicateOrEarlySubmitPrevention ||
      evidence.hasRetryOrIdempotencyIssue,
    evidence.hasDbPersistenceCheck,
    evidence.hasBackendValidation,
    evidence.hasIntegrationOrE2eTest,
  ].filter(Boolean).length;
}

function hasStrongJuniorFullstackEvidence(
  evidence: ReturnType<typeof juniorEngineeringEvidenceProfile>
) {
  return (
    evidence.isFullstack &&
    evidence.hasUiApiDbChain &&
    evidence.hasConfirmedSaveBeforeSuccess &&
    (evidence.hasDuplicateOrEarlySubmitPrevention ||
      evidence.hasRetryOrIdempotencyIssue) &&
    evidence.hasIntegrationOrE2eTest &&
    juniorFullstackCriticalSignalCount(evidence) >= 5
  );
}

function dataAnalyticsEvidenceProfile(text: string) {
  const normalized = normalizeText(text);
  const hasSql = /\bsql\b|query|sorgu|select\s/.test(normalized);
  const hasCountStar = /count\s*\(\s*\*\s*\)|count\(\*\)|count \*/.test(normalized);
  const hasCountDistinct = /count\s*\(\s*d[ıi]st[ıi]nct|count d[ıi]st[ıi]nct|tekil kullanıcı|tekil kullanici|unique user/.test(normalized);
  const hasUserId = /user_id|userid|kullanıcı id|kullanici id/.test(normalized);
  const hasEventName = /event_name|event adı|event adi|onboarding_step|event isim/.test(normalized);
  const hasEventDate = /event_date|tarih aralığı|tarih araligi|date range|zaman aralığı|zaman araligi/.test(normalized);
  const hasTimestamp = /event_timestamp|timestamp|session|oturum|sıralama|siralam/.test(normalized);
  const hasDashboard = /dashboard|panel|metrik ekran/.test(normalized);
  const hasRawEvent = /ham event|event tablo|event tablosu|events table|kaynak event/.test(normalized);
  const hasMetricDefinition = /metric definition|metrik tanımı|metrik tanimi|metrik tanım|metrik tanim/.test(normalized);
  const hasFormulaDetail =
    /numerator|denominator|payda|pay\b|formül|formula|hesaplan|unique user|event count|kullanıcı sayısı|kullanici sayisi|sayım|sayim/.test(
      normalized
    );
  const hasFilter = /filter|filtre|segment/.test(normalized);
  const hasFunnel = /funnel|step|adım|adim|onboarding_step/.test(normalized);
  const hasTransition =
    /drop-?off|conversion|dönüşüm|donusum|non-?converter|devam etmeyen|left join|join|window|lag\(|lead\(/.test(
      normalized
    );
  const hasSegment = /segment|cohort|kırılım|kirilim/.test(normalized);
  const hasBasicSegmentSplit =
    /yeni kullanıcı|yeni kullanici|eski kullanıcı|eski kullanici|platform|app_version|version|versiyon|plan tipi|cohort|kırılım|kirilim|sadece bir segment|segmentte/.test(
      normalized
    );
  const hasStrongSegmentLogic =
    /duplicate user|mükerrer|mukerrer|overlap|çakış|cakış|cohort|segment üyeliği|segment uyeligi/.test(
      normalized
    );
  const hasDurableDataQualityPlan =
    /monitor|alarm|alert|reconciliation|mutabakat|data quality|veri kalite|kalıcı kontrol|kalici kontrol|tekrar eden kontrol|otomatik kontrol|test senaryosu/.test(
      normalized
    );
  const hasEventParameterDepth =
    /event parametre|event parameter|schema|şema|sema|version|versiyon|deploy/.test(
      normalized
    );
  const hasUserLevelReasoning =
    hasCountDistinct ||
    (hasUserId && /unique|tekil|distinct|kullanıcı sayısı|kullanici sayisi/.test(normalized));
  const hasDashboardRawReconciliation =
    hasDashboard && (hasRawEvent || (hasSql && /karşılaştır|karsilastir|farklı|farkli|aynı mı|ayni mi/.test(normalized)));
  const hasTrackingVsBehavior =
    /(tracking|event|ölçüm|olcum).{0,40}(hata|eksik|yanlış|yanlis|doğru|dogru)|gerçek kullanıcı davranışı|gercek kullanici davranisi|kullanıcı davranışı mı|kullanici davranisi mi/.test(
      normalized
    );
  const hasDashboardCountReliance =
    hasDashboard &&
    (hasCountStar || /step[_\s-]*1|step[_\s-]*2|1\. adım|2\. adım|event say/.test(normalized)) &&
    !hasUserLevelReasoning;
  const hasProductExplanation =
    /teknik olmayan|ürün ekib|urun ekib|growth|karar etkisi|ürün karar|urun karar|açıklardım|aciklardim|anlatırdım|anlatirdim/.test(
      normalized
    );
  const hasStrongProductExplanation =
    /ürün\/growth|urun\/growth|growth|ürün karar|urun karar|karar etkisi|onboarding karar|metriğin ürün|metrigin urun/.test(
      normalized
    );
  const hasStrongMetricDefinition =
    hasMetricDefinition &&
    (hasFormulaDetail ||
      (/zaman aralığ|zaman aralig|time window|tarih aral/.test(normalized) &&
        hasFilter &&
        /include|exclude|dahil|hariç|haric/.test(normalized)));
  const hasStrongDataValidation =
    hasDashboard &&
    hasRawEvent &&
    hasSql &&
    (hasDurableDataQualityPlan || hasStrongSegmentLogic || hasFormulaDetail);
  const hasAdvancedFunnelLogic = hasFunnel && hasTransition && (hasUserId || hasCountDistinct);
  const hasBasicSqlOnly =
    hasSql &&
    hasCountDistinct &&
    hasEventName &&
    !hasAdvancedFunnelLogic &&
    !hasDurableDataQualityPlan;

  return {
    hasSql,
    hasCountDistinct,
    hasUserId,
    hasEventName,
    hasEventDate,
    hasTimestamp,
    hasCountStar,
    hasDashboard,
    hasRawEvent,
    hasMetricDefinition,
    hasFilter,
    hasFunnel,
    hasSegment,
    hasBasicSegmentSplit,
    hasEventParameterDepth,
    hasStrongMetricDefinition,
    hasStrongDataValidation,
    hasAdvancedFunnelLogic,
    hasStrongSegmentLogic,
    hasDurableDataQualityPlan,
    hasBasicSqlOnly,
    hasUserLevelReasoning,
    hasDashboardRawReconciliation,
    hasTrackingVsBehavior,
    hasDashboardCountReliance,
    hasProductExplanation,
    hasStrongProductExplanation,
  };
}

function seniorMetricReportingEvidenceProfile(text: string) {
  const normalized = normalizeText(text);
  const hasMetricGovernance =
    /metric dictionary|metric contract|metrik sözlük|metrik sozluk|metrik kontrat|metrik tanım standard|metrik tanimi standard|metrik standard|tanım standard|tanim standard/.test(
      normalized
    );
  const hasSourceOfTruth =
    /source of truth|tek kaynak|doğru kaynak|dogru kaynak|canonical|ana kaynak|karar verici kaynak/.test(
      normalized
    );
  const hasDashboardReportApiComparison =
    /dashboard|panel|rapor ekran|report/.test(normalized) &&
    /report api|backend report|backend api|api çıkt|api cikt|api response|query|sorgu/.test(
      normalized
    ) &&
    /karşılaştır|karsilastir|fark|tutarsız|tutarsiz|aynı|ayni|uyuş|uyus/.test(
      normalized
    );
  const hasSharedReportingStandard =
    /shared compute|ortak hesap|ortak compute|ortak katman|reporting layer|raporlama katmanı|raporlama katmani|standardize|standardizasyon|tek hesaplama|compute standard/.test(
      normalized
    );
  const hasValidationArchitecture =
    /(event|api|db|database|veritaban|report api|dashboard).{0,50}(validation|doğrul|dogrul|consistency|tutarl|kontrol)|required field|zorunlu alan|duplicate|missing event|eksik event/.test(
      normalized
    );
  const hasReconciliationOrAlert =
    /reconciliation|mutabakat|diff alert|alarm|alert|monitor|monitoring|karşılaştırma job|karsilastirma job|kontrol job|otomatik kontrol/.test(
      normalized
    );
  const hasVersioningMigration =
    /versioning|versiyon|migration|migrasyon|backward compatibility|geriye uyum|schema version|şema versiyon|sema versiyon|eski rapor|kırılma|kirilma/.test(
      normalized
    );
  const hasTeamStandard =
    /dokümantasyon|dokumantasyon|documentation|review checklist|code review|review|ekip standard|team standard|junior|mid|mentorluk|metric ownership|sahiplik/.test(
      normalized
    );
  const hasProductEducationImpact =
    /ürün|urun|product|education|edtech|öğrenci|ogrenci|kariyer|career|işe yerleş|ise yerles|operasyon|ekip etkisi|karar etkisi/.test(
      normalized
    );
  const hasAvoidsOneOffFix =
    /tek seferlik|one-off|manuel düzelt|manuel duzelt|geçici fix|gecici fix|kalıcı|kalici|sürdürülebilir|surdurulebilir/.test(
      normalized
    );
  const criticalSignalCount = [
    hasMetricGovernance,
    hasSourceOfTruth,
    hasDashboardReportApiComparison,
    hasSharedReportingStandard,
    hasValidationArchitecture,
    hasReconciliationOrAlert,
    hasVersioningMigration,
    hasTeamStandard,
    hasProductEducationImpact,
    hasAvoidsOneOffFix,
  ].filter(Boolean).length;

  return {
    hasMetricGovernance,
    hasSourceOfTruth,
    hasDashboardReportApiComparison,
    hasSharedReportingStandard,
    hasValidationArchitecture,
    hasReconciliationOrAlert,
    hasVersioningMigration,
    hasTeamStandard,
    hasProductEducationImpact,
    hasAvoidsOneOffFix,
    criticalSignalCount,
  };
}

function hasStrongSeniorMetricReportingEvidence(
  evidence: ReturnType<typeof seniorMetricReportingEvidenceProfile>
) {
  return (
    (evidence.hasMetricGovernance || evidence.hasSharedReportingStandard) &&
    evidence.hasDashboardReportApiComparison &&
    evidence.hasValidationArchitecture &&
    (evidence.hasReconciliationOrAlert || evidence.hasVersioningMigration) &&
    evidence.hasTeamStandard &&
    evidence.criticalSignalCount >= 6
  );
}

function hasCompleteSeniorMetricReportingEvidence(
  evidence: ReturnType<typeof seniorMetricReportingEvidenceProfile>
) {
  return (
    hasStrongSeniorMetricReportingEvidence(evidence) &&
    evidence.hasSourceOfTruth &&
    evidence.hasReconciliationOrAlert &&
    evidence.hasVersioningMigration &&
    evidence.hasProductEducationImpact &&
    evidence.hasAvoidsOneOffFix
  );
}

function dataAnalyticsCriticalSignalCount(
  evidence: ReturnType<typeof dataAnalyticsEvidenceProfile>
) {
  return [
    evidence.hasUserLevelReasoning,
    evidence.hasDashboardRawReconciliation,
    evidence.hasMetricDefinition,
    evidence.hasTrackingVsBehavior,
    evidence.hasEventName || evidence.hasEventParameterDepth,
    evidence.hasEventDate || evidence.hasTimestamp,
    evidence.hasBasicSegmentSplit || evidence.hasSegment,
    evidence.hasProductExplanation,
    evidence.hasDurableDataQualityPlan,
  ].filter(Boolean).length;
}

function hasStrongJuniorDataAnalyticsEvidence(
  evidence: ReturnType<typeof dataAnalyticsEvidenceProfile>
) {
  return (
    evidence.hasUserLevelReasoning &&
    evidence.hasDashboardRawReconciliation &&
    evidence.hasMetricDefinition &&
    evidence.hasTrackingVsBehavior &&
    (evidence.hasBasicSegmentSplit || evidence.hasStrongProductExplanation) &&
    dataAnalyticsCriticalSignalCount(evidence) >= 6
  );
}

function isStrongJuniorDataBoundaryEligible({
  candidate,
  context,
  technical,
  overallFit,
  ownershipAlignment,
  technicalQuality,
}: {
  candidate: CandidateApplication;
  context: DynamicContext;
  technical: ScoreResult;
  overallFit: number;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
  technicalQuality: ReturnType<typeof dynamicScenarioEvidenceQuality>;
}) {
  if (!isDataAnalyticsContext(context)) return false;
  if (technicalQuality.missing || technicalQuality.invalid) return false;
  if (ownershipAlignment.inconsistencyDetected) return false;
  if (technical.score < 78 || technical.score > 85) return false;
  if (overallFit < 72 || overallFit > 80) return false;
  const evidence = dataAnalyticsEvidenceProfile(dynamicScenarioText(candidate));
  const scenarioSpecificSignalMatch =
    typeof technical.breakdown?.scenarioSpecificSignalMatch === "number"
      ? technical.breakdown.scenarioSpecificSignalMatch
      : 0;
  return (
    hasStrongJuniorDataAnalyticsEvidence(evidence) &&
    scenarioSpecificSignalMatch >= 9 &&
    !technical.caps?.includes("insufficient_or_nonsense_evidence")
  );
}

function isSeniorMetricReportingBoundaryEligible({
  candidate,
  context,
  technical,
  overallFit,
  ownershipAlignment,
  technicalQuality,
}: {
  candidate: CandidateApplication;
  context: DynamicContext;
  technical: ScoreResult;
  overallFit: number;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
  technicalQuality: ReturnType<typeof dynamicScenarioEvidenceQuality>;
}) {
  if (!isSeniorFullStackMetricReportingContext(context)) return false;
  if (technicalQuality.missing || technicalQuality.invalid) return false;
  if (ownershipAlignment.inconsistencyDetected) return false;
  if (technical.score < 78 || technical.score > 88) return false;
  if (overallFit < 74 || overallFit > 86) return false;
  const evidence = seniorMetricReportingEvidenceProfile(dynamicScenarioText(candidate));
  const scenarioSpecificSignalMatch =
    typeof technical.breakdown?.scenarioSpecificSignalMatch === "number"
      ? technical.breakdown.scenarioSpecificSignalMatch
      : 0;
  return (
    hasStrongSeniorMetricReportingEvidence(evidence) &&
    scenarioSpecificSignalMatch >= 9 &&
    !technical.caps?.includes("insufficient_or_nonsense_evidence")
  );
}

function isStrongJuniorEngineeringBoundaryEligible({
  candidate,
  context,
  technical,
  overallFit,
  ownershipAlignment,
  technicalQuality,
}: {
  candidate: CandidateApplication;
  context: DynamicContext;
  technical: ScoreResult;
  overallFit: number;
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>;
  technicalQuality: ReturnType<typeof dynamicScenarioEvidenceQuality>;
}) {
  if (!isJuniorEngineeringContext(context)) return false;
  if (technicalQuality.missing || technicalQuality.invalid) return false;
  if (ownershipAlignment.inconsistencyDetected) return false;
  if (technical.score < 80 || technical.score > 88) return false;
  if (overallFit < 72 || overallFit > 82) return false;
  const evidence = juniorEngineeringEvidenceProfile(dynamicScenarioText(candidate), context);
  const scenarioSpecificSignalMatch =
    typeof technical.breakdown?.scenarioSpecificSignalMatch === "number"
      ? technical.breakdown.scenarioSpecificSignalMatch
      : 0;
  return (
    (hasStrongJuniorFrontendEvidence(evidence) ||
      hasStrongJuniorBackendEvidence(evidence) ||
      hasStrongJuniorFullstackEvidence(evidence)) &&
    scenarioSpecificSignalMatch >= 12 &&
    !technical.caps?.includes("insufficient_or_nonsense_evidence")
  );
}

function hasMeaningfulJuniorDataAnalyticsEvidence(
  evidence: ReturnType<typeof dataAnalyticsEvidenceProfile>
) {
  return (
    evidence.hasUserLevelReasoning &&
    evidence.hasDashboardRawReconciliation &&
    evidence.hasTrackingVsBehavior &&
    (evidence.hasMetricDefinition || evidence.hasEventDate || evidence.hasFilter)
  );
}

function dataAnalyticsTestedSkillEvidenceLevel(skill: string, text: string) {
  const normalizedSkill = normalizeSkillLabel(skill);
  const evidence = dataAnalyticsEvidenceProfile(text);
  if (/sql|veri sorgu|data model/.test(normalizedSkill)) {
    if (evidence.hasSql && evidence.hasCountDistinct && evidence.hasUserId) return 2;
    if (evidence.hasSql || evidence.hasCountDistinct) return 1;
    return 0;
  }
  if (/event tracking|event/.test(normalizedSkill)) {
    if (
      evidence.hasEventName &&
      evidence.hasTimestamp &&
      evidence.hasEventParameterDepth
    ) {
      return 2;
    }
    if (evidence.hasEventName || evidence.hasRawEvent || evidence.hasEventDate) return 1;
    return 0;
  }
  if (/data validation|validation|doğrul|dogrul|quality/.test(normalizedSkill)) {
    if (evidence.hasStrongDataValidation) return 2;
    if (evidence.hasDashboard && (evidence.hasRawEvent || evidence.hasSql)) return 1;
    return 0;
  }
  if (/funnel/.test(normalizedSkill)) {
    if (evidence.hasAdvancedFunnelLogic) return 2;
    if (evidence.hasFunnel && (evidence.hasEventName || evidence.hasCountDistinct)) return 1;
    return 0;
  }
  if (/metric|metrik/.test(normalizedSkill)) {
    if (evidence.hasStrongMetricDefinition) return 2;
    if (evidence.hasMetricDefinition || evidence.hasFilter || evidence.hasEventDate) return 1;
    return 0;
  }
  if (/dashboard/.test(normalizedSkill)) {
    if (evidence.hasDashboard && evidence.hasRawEvent && evidence.hasSql) return 2;
    if (evidence.hasDashboard) return 1;
    return 0;
  }
  if (/segment|cohort/.test(normalizedSkill)) {
    if (evidence.hasStrongSegmentLogic) return 2;
    if (evidence.hasSegment) return 1;
    return 0;
  }
  return 0;
}

function scoreDataAnalyticsRoleCriticalEvidence(text: string) {
  const evidence = dataAnalyticsEvidenceProfile(text);
  return (
    (evidence.hasSql && evidence.hasDashboard ? 4 : evidence.hasSql ? 3 : 0) +
    (evidence.hasEventName || evidence.hasRawEvent ? 3 : 0) +
    (evidence.hasFunnel ? 2 : 0) +
    (evidence.hasMetricDefinition ? 2 : 0) +
    (evidence.hasStrongDataValidation || evidence.hasDurableDataQualityPlan ? 4 : 0)
  );
}

function hasAdvancedDataOwnershipEvidence(text: string) {
  const evidence = dataAnalyticsEvidenceProfile(text);
  return (
    evidence.hasStrongDataValidation ||
    evidence.hasDurableDataQualityPlan ||
    (evidence.hasTimestamp && evidence.hasUserId && evidence.hasEventName)
  );
}

function roleSignalGroups(context: DynamicContext) {
  const seniorMetricReporting = isSeniorFullStackMetricReportingContext(context);
  const data = isDataAnalyticsContext(context);
  const backend = roleFamilyIncludes(context, "backend");
  const frontend = roleFamilyIncludes(context, "frontend");
  const fullstack = roleFamilyIncludes(context, "full");
  if (seniorMetricReporting) {
    return {
      context: [
        "metric",
        "metrik",
        "report",
        "rapor",
        "dashboard",
        "edtech",
        "source of truth",
        "metric dictionary",
      ],
      systems: [
        "dashboard",
        "report api",
        "backend api",
        "api",
        "db",
        "database",
        "event",
        "data model",
        "veri modeli",
        "metric dictionary",
        "metric contract",
      ],
      investigation: [
        "dashboard query",
        "report api",
        "backend api",
        "db",
        "event",
        "validation",
        "reconciliation",
        "source of truth",
        "metric definition",
        "metrik tanımı",
      ],
      solution: [
        "metric dictionary",
        "metric contract",
        "source of truth",
        "shared compute",
        "reporting layer",
        "standardizasyon",
        "versioning",
        "migration",
        "documentation",
        "review checklist",
      ],
      github: [
        "full-stack",
        "api",
        "dashboard",
        "report",
        "metric",
        "validation",
        "architecture",
      ],
    };
  }
  if (data) {
    return {
      context: [
        "dashboard",
        "metric",
        "metrik",
        "funnel",
        "event",
        "segment",
        "cohort",
        "aktif kullanıcı",
      ],
      systems: [
        "sql",
        "query",
        "event",
        "event_name",
        "event_timestamp",
        "user_id",
        "dashboard",
        "metric",
        "metrik",
        "funnel",
        "segment",
        "cohort",
        "filter",
        "filtre",
      ],
      investigation: [
        "sql",
        "query",
        "event",
        "dashboard",
        "segment",
        "cohort",
        "timestamp",
        "zaman aralığı",
        "count distinct",
        "user_id",
      ],
      solution: [
        "metric definition",
        "metrik tanımı",
        "data validation",
        "veri doğrulama",
        "tracking",
        "duplicate user",
        "segment overlap",
        "dashboard tutarlılığı",
      ],
      github: ["sql", "dashboard", "analytics", "event", "funnel", "query"],
    };
  }
  if (backend) {
    return {
      context: [
        "abonelik",
        "paket",
        "crm",
        "mobil uygulama",
        "servis",
        "ödeme",
        "subscription",
        "package",
      ],
      systems: [
        "api",
        "endpoint",
        "service",
        "servis",
        "database",
        "veritabanı",
        "postgres",
        "sql",
        "log",
        "queue",
        "event",
        "crm",
      ],
      investigation: [
        "log",
        "request",
        "response",
        "api",
        "database",
        "query",
        "event",
        "queue",
        "monitoring",
        "trace",
        "audit",
      ],
      solution: [
        "idempotency",
        "retry",
        "transaction",
        "validation",
        "data model",
        "veri modeli",
        "event ordering",
        "eventual consistency",
        "tutarlılık",
        "cache",
        "contract",
      ],
      github: [
        "api",
        "backend",
        "database",
        "postgres",
        "service",
        "log",
        "integration",
      ],
    };
  }
  if (frontend) {
    return {
      context: [
        "dashboard",
        "panel",
        "filtre",
        "oyuncu",
        "metric",
        "crash",
        "matchmaking",
        "kullanıcı",
      ],
      systems: [
        "react",
        "state",
        "component",
        "api",
        "request",
        "response",
        "cache",
        "query",
        "loading",
        "error",
        "dashboard",
      ],
      investigation: [
        "network",
        "request",
        "response",
        "state",
        "devtools",
        "console",
        "reproduce",
        "query key",
        "cache",
      ],
      solution: [
        "abortcontroller",
        "react query",
        "request id",
        "stale",
        "loading",
        "error state",
        "query key",
        "dependency",
        "cache",
        "state model",
      ],
      github: ["frontend", "react", "ui", "component", "state", "api", "dashboard"],
    };
  }
  return {
    context: fullstack
      ? ["permission", "yetki", "dashboard", "api", "frontend", "backend"]
      : ["api", "veri", "state", "debug", "problem"],
    systems: [
      "frontend",
      "backend",
      "api",
      "database",
      "state",
      "permission",
      "auth",
      "service",
      "component",
    ],
    investigation: ["request", "response", "log", "state", "database", "debug", "network"],
    solution: ["contract", "validation", "cache", "authorization", "data flow", "mimari", "tutarlılık"],
    github: ["api", "frontend", "backend", "full-stack", "database", "ui"],
  };
}

function hasSkillEvidence(skill: string, text: string, context: DynamicContext) {
  const normalized = normalizeSkillLabel(skill);
  if (isSeniorFullStackMetricReportingContext(context)) {
    return matchesAny(text, seniorMetricReportingSkillPatterns(normalized));
  }
  const groups: Record<string, string[]> = {
    react: ["react", "component", "hook", "useeffect", "state"],
    typescript: ["typescript", "type", "interface", "schema", "dto", "model", "validation"],
    "rest api": ["api", "rest", "endpoint", "request", "response", "http", "status"],
    api: ["api", "endpoint", "request", "response"],
    state: ["state", "cache", "query", "service state", "veri durumu"],
    debugging: ["debug", "log", "reproduce", "trace", "network", "monitoring"],
    postgresql: ["postgres", "sql", "database", "veritabanı", "query", "transaction"],
    database: ["database", "veritabanı", "sql", "table", "schema", "model"],
    sql: ["sql", "query", "sorgu", "table", "tablo"],
    "event tracking": ["event", "event_name", "event_timestamp", "tracking"],
    "data validation": ["validation", "doğrulama", "dogrulama", "dashboard", "raw event", "ham event"],
    "metric definition": ["metric", "metrik", "definition", "tanım", "tanim", "filter", "filtre", "zaman aralığı"],
    "funnel analysis": ["funnel", "conversion", "drop", "düşüş", "dusus", "step", "adım"],
    javascript: ["javascript", "js", "async", "promise"],
    "node.js": ["node", "backend", "service", "api"],
  };
  const patterns =
    groups[normalized] ??
    normalized
      .split(/\s+|\/|-/)
      .filter((part) => part.length > 2);
  if (isDataAnalyticsContext(context)) return matchesAny(text, patterns);
  return matchesAny(text, patterns) || matchesAny(text, roleSignalGroups(context).systems);
}

function seniorMetricReportingSkillPatterns(normalizedSkill: string) {
  if (/api|endpoint|report api|tasar/.test(normalizedSkill)) {
    return ["api", "report api", "backend api", "contract", "response", "endpoint"];
  }
  if (/mimari|architecture|standard|standart/.test(normalizedSkill)) {
    return ["mimari", "architecture", "standard", "standardizasyon", "shared compute", "ortak katman"];
  }
  if (/metrik|metric|report|rapor|dashboard/.test(normalizedSkill)) {
    return ["metric", "metrik", "dashboard", "report", "rapor", "metric dictionary", "metrik tanım"];
  }
  if (/validation|doğrul|dogrul|entegrasyon|integration|data/.test(normalizedSkill)) {
    return ["validation", "doğrul", "dogrul", "event", "api", "db", "reconciliation", "tutarl"];
  }
  if (/liderlik|iletişim|iletisim|team|ekip|review|mentorluk/.test(normalizedSkill)) {
    return ["dokümantasyon", "dokumantasyon", "review", "ekip", "team", "checklist", "junior", "mid"];
  }
  if (/full.?stack|product|ürün|urun/.test(normalizedSkill)) {
    return ["frontend", "backend", "api", "dashboard", "ürün", "urun", "product"];
  }
  if (/test|quality|kalite|production|operasyon|reliability/.test(normalizedSkill)) {
    return ["test", "monitoring", "alert", "migration", "versioning", "production", "reconciliation"];
  }
  return normalizedSkill
    .split(/\s+|\/|-/)
    .filter((part) => part.length > 2);
}

function scoreRoleCriticalEvidence(text: string, context: DynamicContext) {
  const roleSignals = roleSignalGroups(context);
  const systems = matchesAny(text, roleSignals.systems) ? 7 : 0;
  const investigation = matchesAny(text, roleSignals.investigation) ? 4 : 0;
  const solution = matchesAny(text, roleSignals.solution) ? 4 : 0;
  return systems + investigation + solution;
}

function verificationQuestions(
  context: DynamicContext,
  ownershipAlignment: ReturnType<typeof determineOwnershipAlignment>
) {
  const base = context.followUpQuestions.slice(0, 3);
  const roleSpecific = isSeniorFullStackMetricReportingContext(context)
    ? [
        "Dashboard query'si ile backend report API farklı sonuç verdiğinde hangi kaynağı geçici olarak esas alır, kalıcı çözüm için hangi standardı kurarsın?",
        "Metrik source of truth, metric dictionary ve versioning kararını nasıl tasarlarsın?",
        "Event/API/DB tutarlılığını hangi test, reconciliation veya alert kontrolüyle doğrularsın?",
      ]
    : isDataAnalyticsContext(context)
    ? [
        "Dashboard metriği ile ham event verisini hangi SQL kontrolüyle karşılaştırırsın?",
        "Metric definition, segment filtresi ve zaman aralığı kararını nasıl netleştirirsin?",
        "Duplicate user veya segment overlap ihtimalini hangi query çıktısıyla kontrol edersin?",
      ]
    : roleFamilyIncludes(context, "backend")
    ? [
        "Bu problemi hangi log, request/response veya veri kayıtlarıyla kanıtlardın?",
        "Veri modeli veya servis state tarafında hangi alan kritik olurdu?",
      ]
    : roleFamilyIncludes(context, "frontend")
      ? [
          "Eski response yeni sonucu ezmesin diye hangi yaklaşımı seçerdin?",
          "Loading/error ve cache kararlarını kullanıcı deneyimi açısından nasıl verirdin?",
        ]
      : [
          "Bu problemi frontend/backend veri akışı üzerinden nasıl ayrıştırırdın?",
          "Kalıcı çözüm için hangi teknik kararı önce doğrulardın?",
        ];
  const mismatch = ownershipAlignment.inconsistencyDetected
    ? ["İlk cevap ile follow-up arasındaki derinlik farkını kendi cümlelerinle açıklar mısın?"]
    : [];
  return dedupeQuestions([...base, ...roleSpecific, ...mismatch]).slice(0, 5);
}

type SignalTopic =
  | "simple_ui_render_only"
  | "stale_response_cache_request_race"
  | "loading_error_metric_freshness"
  | "old_data_vs_loading_tradeoff"
  | "react_query_abort_request_guard"
  | "dashboard_state_api_flow"
  | "user_operation_impact"
  | "service_state_data_model"
  | "api_response_log_debugging"
  | "payment_subscription_consistency"
  | "event_retry_idempotency"
  | "audit_log_correlation_id"
  | "source_of_truth_consistency";

function resolveSignalConflicts({
  expectedStrongSignalsMatched,
  weakSignalsDetected,
  answerText,
  context,
}: {
  expectedStrongSignalsMatched: string[];
  weakSignalsDetected: string[];
  answerText: string;
  context: DynamicContext;
}) {
  const strongSignals = dedupeSignals(expectedStrongSignalsMatched);
  const weakSignals = dedupeSignals(weakSignalsDetected);
  const evidencedTopics = new Set<SignalTopic>();

  for (const signal of strongSignals) {
    for (const topic of signalTopics(signal)) evidencedTopics.add(topic);
  }
  if (!isDataAnalyticsContext(context)) {
    for (const topic of answerEvidenceTopics(answerText, context)) {
      evidencedTopics.add(topic);
    }
  }
  const suppressSimpleUiRenderWeakSignal = hasSystemicFrontendEvidence({
    evidencedTopics,
    strongSignals,
    answerText,
    context,
  });
  const dataEvidence = isDataAnalyticsContext(context)
    ? dataAnalyticsEvidenceProfile(answerText)
    : null;
  const seniorMetricEvidence = isSeniorFullStackMetricReportingContext(context)
    ? seniorMetricReportingEvidenceProfile(answerText)
    : null;
  const engineeringJuniorEvidence = isJuniorEngineeringContext(context)
    ? juniorEngineeringEvidenceProfile(answerText, context)
    : null;

  const suppressedWeakSignals: string[] = [];
  const keptWeakSignals = weakSignals.filter((signal) => {
    const normalizedSignal = normalizeText(signal);
    if (engineeringJuniorEvidence) {
      if (
        hasStrongJuniorFrontendEvidence(engineeringJuniorEvidence) &&
        /sadece|yalnızca|yalnizca/.test(normalizedSignal) &&
        /görsel|gorsel|buton|ui/.test(normalizedSignal)
      ) {
        suppressedWeakSignals.push(signal);
        return false;
      }
      if (
        hasStrongJuniorFullstackEvidence(engineeringJuniorEvidence) &&
        /sadece|yalnızca|yalnizca|genel/.test(normalizedSignal) &&
        /frontend|backend|kontrol/.test(normalizedSignal)
      ) {
        suppressedWeakSignals.push(signal);
        return false;
      }
      if (
        hasStrongJuniorBackendEvidence(engineeringJuniorEvidence) &&
        /api|endpoint|log|generic|genel|idempotency|retry|transaction|unique|constraint/.test(
          normalizedSignal
        ) &&
        /sadece|yalnızca|yalnizca|önermez|onermez|düşünmez|dusunmez|yok|eksik|netleştirmez|netlestirmez/.test(
          normalizedSignal
        )
      ) {
        suppressedWeakSignals.push(signal);
        return false;
      }
    }
    if (seniorMetricEvidence) {
      if (
        (seniorMetricEvidence.hasMetricGovernance ||
          seniorMetricEvidence.hasSharedReportingStandard ||
          seniorMetricEvidence.hasSourceOfTruth) &&
        /metric|metrik|dictionary|sözlük|sozluk|standard|standart|source of truth|doğru kaynak|dogru kaynak/.test(
          normalizedSignal
        ) &&
        /sunmaz|önermez|onermez|yok|eksik|net değil|net degil|kurmaz/.test(
          normalizedSignal
        )
      ) {
        suppressedWeakSignals.push(signal);
        return false;
      }
      if (
        (seniorMetricEvidence.hasValidationArchitecture ||
          seniorMetricEvidence.hasReconciliationOrAlert) &&
        /event|api|db|validation|doğrul|dogrul|reconciliation|alert|monitor/.test(
          normalizedSignal
        ) &&
        /önermez|onermez|kontrol etmez|yok|eksik|sunmaz|doğrulamaz|dogrulamaz/.test(
          normalizedSignal
        )
      ) {
        suppressedWeakSignals.push(signal);
        return false;
      }
      if (
        !/funnel|drop|düşüş|dusus/.test(
          normalizeText(`${context.scenarioTitle} ${context.scenarioType} ${context.candidateTask}`)
        ) &&
        /funnel|unique user|user_id|segment|cohort|kullanıcı davranış|kullanici davranis/.test(
          normalizedSignal
        )
      ) {
        suppressedWeakSignals.push(signal);
        return false;
      }
    }
    if (
      dataEvidence?.hasTrackingVsBehavior &&
      /tracking|ölçüm|olcum|event|kullanıcı davranış|kullanici davranis/.test(
        normalizedSignal
      ) &&
      /ayırmaz|ayirmaz|ayırm|ayirm|kontrol etmez|ilişkilendirmez|iliskilendirmez/.test(
        normalizedSignal
      )
    ) {
      suppressedWeakSignals.push(signal);
      return false;
    }
    if (
      dataEvidence?.hasDashboardRawReconciliation &&
      /dashboard|ham event|event tablo|sql/.test(normalizedSignal) &&
      /doğrulamaz|dogrulamaz|kontrol etmez|karşılaştırmaz|karsilastirmaz/.test(
        normalizedSignal
      )
    ) {
      suppressedWeakSignals.push(signal);
      return false;
    }
    if (
      dataEvidence?.hasMetricDefinition &&
      /metrik tanım|metrik tanim|metric definition/.test(normalizedSignal) &&
      /belirtmeden|kontrol etmez|net değil|net degil|eksik/.test(normalizedSignal)
    ) {
      suppressedWeakSignals.push(signal);
      return false;
    }
    const topics = signalTopics(signal);
    const conflicts =
      topics.some((topic) => evidencedTopics.has(topic)) ||
      (topics.includes("simple_ui_render_only") &&
        suppressSimpleUiRenderWeakSignal);
    if (conflicts) suppressedWeakSignals.push(signal);
    return !conflicts;
  });

  return {
    expectedStrongSignalsMatched: strongSignals,
    weakSignalsDetected: keptWeakSignals,
    suppressedWeakSignals: dedupeSignals(suppressedWeakSignals),
  };
}

function answerEvidenceTopics(
  answerText: string,
  context: DynamicContext
): SignalTopic[] {
  const topics: SignalTopic[] = [];
  const text = normalizeText(answerText);
  const has = (patterns: string[]) => matchesAny(text, patterns);

  if (has(["stale", "cache", "race", "eski response", "request yarış", "request id"])) {
    topics.push("stale_response_cache_request_race");
  }
  if (has(["loading", "error", "freshness", "metric freshness", "boş state", "hata state"])) {
    topics.push("loading_error_metric_freshness");
  }
  if (has(["eski veri", "loading göstermek", "old data", "trade-off", "tradeoff"])) {
    topics.push("old_data_vs_loading_tradeoff");
  }
  if (has(["react query", "abortcontroller", "abort controller", "request id", "query key"])) {
    topics.push("react_query_abort_request_guard");
  }
  if (has(["dashboard", "state", "api", "request", "response", "filtre", "panel"])) {
    topics.push("dashboard_state_api_flow");
  }
  if (has(["kullanıcı", "operasyon", "oyuncu", "müşteri", "product", "ürün etkisi"])) {
    topics.push("user_operation_impact");
  }

  if (has(["servis state", "service state", "veri modeli", "data model", "subscription state", "aktif pasif", "durum alanı"])) {
    topics.push("service_state_data_model");
  }
  if (has(["log", "request", "response", "trace", "audit", "debug", "endpoint"])) {
    topics.push("api_response_log_debugging");
  }
  if (has(["payment", "ödeme", "abonelik", "subscription", "paket", "package"])) {
    topics.push("payment_subscription_consistency");
  }
  if (has(["event", "retry", "idempotency", "idempotent", "duplicate", "eventual consistency", "queue"])) {
    topics.push("event_retry_idempotency");
  }
  if (has(["audit", "correlation", "transaction id", "event id", "trace id", "log id"])) {
    topics.push("audit_log_correlation_id");
  }
  if (has(["source of truth", "tek kaynak", "truth", "canonical", "tutarlılık", "consistency"])) {
    topics.push("source_of_truth_consistency");
  }

  if (roleFamilyIncludes(context, "backend") && has(["veri", "servis", "model"])) {
    topics.push("service_state_data_model");
  }
  return unique(topics);
}

function signalTopics(signal: string): SignalTopic[] {
  const text = normalizeText(signal);
  const topics: SignalTopic[] = [];
  const has = (patterns: string[]) => patterns.some((pattern) => text.includes(pattern));

  if (has(["basit bir ui render", "ui render hatası", "render hatası", "simple ui render"])) {
    topics.push("simple_ui_render_only");
  }
  if (has(["stale", "cache", "request yarış", "eski response", "race"])) {
    topics.push("stale_response_cache_request_race");
  }
  if (has(["loading", "error", "freshness", "metric freshness"])) {
    topics.push("loading_error_metric_freshness");
  }
  if (has(["old data", "eski veri", "loading göstermek", "trade-off", "tradeoff"])) {
    topics.push("old_data_vs_loading_tradeoff");
  }
  if (has(["react query", "abortcontroller", "request id", "request strategy", "request strateji"])) {
    topics.push("react_query_abort_request_guard");
  }
  if (has(["dashboard", "state", "api", "veri akışı", "filtre", "panel"])) {
    topics.push("dashboard_state_api_flow");
  }
  if (has(["kullanıcı", "operasyon", "oyuncu", "müşteri", "ürün"])) {
    topics.push("user_operation_impact");
  }
  if (has(["servis state", "service state", "veri modeli", "data model", "subscription state"])) {
    topics.push("service_state_data_model");
  }
  if (has(["log", "request/response", "request", "response", "debug", "endpoint"])) {
    topics.push("api_response_log_debugging");
  }
  if (has(["payment", "ödeme", "abonelik", "subscription", "paket"])) {
    topics.push("payment_subscription_consistency");
  }
  if (has(["event", "retry", "idempotency", "duplicate", "eventual consistency"])) {
    topics.push("event_retry_idempotency");
  }
  if (has(["audit", "correlation", "transaction id", "event id", "trace"])) {
    topics.push("audit_log_correlation_id");
  }
  if (has(["source of truth", "tek kaynak", "tutarlılık", "consistency"])) {
    topics.push("source_of_truth_consistency");
  }
  return unique(topics);
}

function hasSystemicFrontendEvidence({
  evidencedTopics,
  strongSignals,
  answerText,
  context,
}: {
  evidencedTopics: Set<SignalTopic>;
  strongSignals: string[];
  answerText: string;
  context: DynamicContext;
}) {
  if (!roleFamilyIncludes(context, "frontend")) return false;

  const systemicTopics: SignalTopic[] = [
    "stale_response_cache_request_race",
    "loading_error_metric_freshness",
    "old_data_vs_loading_tradeoff",
    "react_query_abort_request_guard",
    "dashboard_state_api_flow",
    "user_operation_impact",
  ];
  const evidencedSystemicTopicCount = systemicTopics.filter((topic) =>
    evidencedTopics.has(topic)
  ).length;
  if (evidencedSystemicTopicCount >= 2) return true;

  const systemicStrongSignalCount = strongSignals.filter(
    (signal) => signalTopics(signal).some((topic) => systemicTopics.includes(topic))
  ).length;
  if (systemicStrongSignalCount >= 2) return true;

  const normalized = normalizeText(answerText);
  const systemicTerms = [
    "stale",
    "cache",
    "request",
    "response",
    "query key",
    "react query",
    "abortcontroller",
    "abort controller",
    "request id",
    "loading",
    "error",
    "freshness",
    "dashboard state",
    "async api",
    "async",
    "metric",
    "trade-off",
    "tradeoff",
    "production monitoring",
    "monitoring",
  ];
  const matchedTerms = systemicTerms.filter((term) => normalized.includes(term));
  return matchedTerms.length >= 4;
}

function dedupeQuestions(questions: string[]) {
  const seenExact = new Set<string>();
  const seenTopics = new Set<string>();
  const result: string[] = [];
  for (const question of questions.filter(Boolean)) {
    const normalized = normalizeComparable(question);
    if (!normalized || seenExact.has(normalized)) continue;
    const topic = questionTopic(question);
    if (topic && seenTopics.has(topic)) continue;
    seenExact.add(normalized);
    if (topic) seenTopics.add(topic);
    result.push(question);
  }
  return result;
}

function questionTopic(question: string) {
  const text = normalizeText(question);
  if (/(log|request|response|kanıt|dogrula|doğrula|kayıt|kayit)/.test(text)) {
    return "log_request_response_validation";
  }
  if (/(veri modeli|data model|hangi alan|kritik alan|field)/.test(text)) {
    return "data_model_critical_fields";
  }
  if (/(payment|ödeme|abonelik|subscription|paket)/.test(text)) {
    return "payment_subscription_flow";
  }
  if (/(event|retry|idempotency|duplicate|geç|iki kez)/.test(text)) {
    return "event_retry_idempotency";
  }
  if (/(servis state|service state|crm|mobil uygulama|tutarlılık)/.test(text)) {
    return "service_state_consistency";
  }
  if (/(stale|eski response|yeni filtre|ezmesin|request yarış)/.test(text)) {
    return "stale_response_prevention";
  }
  if (/(react query|abortcontroller|request id|query key)/.test(text)) {
    return "react_query_abort_request_guard";
  }
  if (/(eski veri|loading|old data)/.test(text)) {
    return "old_data_vs_loading";
  }
  if (/(freshness|metric|crash|matchmaking|gecikirse)/.test(text)) {
    return "metric_freshness_signal";
  }
  if (/(cache|segment|freshness)/.test(text)) {
    return "cache_segment_freshness";
  }
  return "";
}

function signalMatches(text: string, signals: string[]) {
  const normalized = normalizeText(text);
  return signals.filter((signal) => {
    if (!requiredSignalTokensSatisfied(normalized, signal)) return false;
    const words = normalizeText(signal)
      .split(/\s+/)
      .filter((word) => word.length >= 5 && !STOP_WORDS.has(word));
    if (words.length === 0) return false;
    const matches = words.filter((word) => normalized.includes(word)).length;
    return matches >= Math.min(2, words.length);
  });
}

function requiredSignalTokensSatisfied(answerText: string, signal: string) {
  const normalizedSignal = normalizeText(signal);
  const requiredGroups = [
    ["event_timestamp", "event timestamp"],
    ["event_name", "event name"],
    ["user_id", "user id"],
    ["count distinct", "count dıstınct", "distinct user", "dıstınct user"],
    ["duplicate user", "duplicate kullanıcı", "duplicate kullanici"],
    ["segment overlap", "segment çakış", "segment cakış", "segment cakisma"],
    ["event parametre", "event parameter", "event param"],
    ["metric definition", "metrik tanımı", "metrik tanimi"],
  ];
  for (const group of requiredGroups) {
    if (!group.some((term) => normalizedSignal.includes(term))) continue;
    if (!group.some((term) => answerText.includes(term))) return false;
  }
  if (
    /event_timestamp|timestamp|event timestamp/.test(normalizedSignal) &&
    /event_date|event date/.test(answerText) &&
    !/event_timestamp|timestamp|event timestamp/.test(answerText)
  ) {
    return false;
  }
  if (
    /dashboard/.test(normalizedSignal) &&
    /event tablos|ham event|raw event|event table/.test(normalizedSignal) &&
    !(/dashboard/.test(answerText) && /event tablos|ham event|raw event|event table|sql/.test(answerText))
  ) {
    return false;
  }
  if (
    /ürün karar|urun karar|karar etkisi|growth/.test(normalizedSignal) &&
    !/ürün|urun|growth|teknik olmayan|karar etkisi|açıklar|aciklar|anlat/.test(answerText)
  ) {
    return false;
  }
  return true;
}

function keywordOverlapCount(text: string, source: string) {
  const normalized = normalizeText(text);
  const words = unique(
    normalizeText(source)
      .split(/\s+/)
      .filter((word) => word.length >= 5 && !STOP_WORDS.has(word))
  );
  return words.filter((word) => normalized.includes(word)).length;
}

function inferRoleFamily(input: string) {
  if (/backend/i.test(input)) return "Backend";
  if (/full/i.test(input)) return "Full-stack";
  if (/frontend|gameops/i.test(input)) return "Frontend";
  return "Other";
}

function roleFamilyIncludes(context: DynamicContext, value: string) {
  return [context.roleFamily, context.rubricProfile, context.scenarioType]
    .join(" ")
    .toLocaleLowerCase("tr-TR")
    .includes(value.toLocaleLowerCase("tr-TR"));
}

function hasBusinessImpact(text: string, context: DynamicContext) {
  return matchesAny(text, [
    "kullanıcı",
    "müşteri",
    "oyuncu",
    "operasyon",
    "iş",
    "ürün",
    "deneyim",
    "güven",
    "tutarlılık",
    context.sector,
    context.productType,
  ]);
}

function hasRootCauseLanguage(text: string) {
  return matchesAny(text, [
    "kök neden",
    "root cause",
    "sebep",
    "neden",
    "ihtimal",
    "kaynaklan",
    "semptom",
  ]);
}

function hasSequenceLanguage(text: string) {
  return matchesAny(text, [
    "önce",
    "sonra",
    "ardından",
    "ilk",
    "sırasıyla",
    "adım",
    "step",
  ]);
}

function hasEvidenceBeforeFix(text: string) {
  return matchesAny(text, [
    "kontrol",
    "doğrula",
    "kanıt",
    "log",
    "request",
    "response",
    "network",
    "reproduce",
    "incele",
  ]);
}

function hasReproductionOrVerification(text: string) {
  return matchesAny(text, ["reproduce", "tekrar", "test", "doğrula", "simulate", "senaryo"]);
}

function hasDurableSolution(text: string) {
  return matchesAny(text, [
    "kalıcı",
    "sürdürülebilir",
    "durable",
    "maintainable",
    "mimari",
    "tasarım",
    "standardize",
    "merkezi",
  ]);
}

function hasReliabilityOrConsistency(text: string, context: DynamicContext) {
  return matchesAny(text, [
    "tutarlılık",
    "consistency",
    "reliability",
    "güvenilir",
    "race",
    "stale",
    "cache",
    "retry",
    "idempotency",
    "event",
    "transaction",
    "servis",
    ...roleSignalGroups(context).solution,
  ]);
}

function hasTradeoffOrAlternative(text: string) {
  return matchesAny(text, [
    "trade-off",
    "tradeoff",
    "alternatif",
    "karşılaştır",
    "seçerdim",
    "neden",
    "avantaj",
    "dezavantaj",
  ]);
}

function hasClearStructure(values: string[]) {
  const nonEmpty = values.filter((value) => value.trim().length >= 40);
  return nonEmpty.length >= 2 || values.join("\n").length >= 450;
}

function hasCauseEffectLanguage(text: string) {
  return matchesAny(text, [
    "çünkü",
    "bu yüzden",
    "nedenle",
    "sonuç",
    "etki",
    "dolayı",
    "therefore",
    "because",
  ]);
}

function hasDecisionExplanation(text: string) {
  return matchesAny(text, ["karar", "seçerdim", "neden", "gerekçe", "tercih", "trade"]);
}

function isGenericText(text: string) {
  const normalized = normalizeText(text);
  if (normalized.length < 60) return true;
  const genericPatterns = [
    /çok iyi yaparım/,
    /test ederim hata varsa bakarım/,
    /sorun olmaz/,
    /genel olarak/,
    /chatgpt çözer/,
    /bilmiyorum/,
  ];
  return genericPatterns.some((pattern) => pattern.test(normalized));
}

function matchesAny(text: string | undefined, patterns: string[]) {
  const normalized = normalizeText(text ?? "");
  return patterns
    .filter(Boolean)
    .some((pattern) =>
      normalized.includes(pattern.toLocaleLowerCase("tr-TR"))
    );
}

function normalizeSkillLabel(label: string) {
  const value = normalizeText(label).replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if (["rest", "api", "rest api"].includes(value)) return "rest api";
  if (value.includes("postgres")) return "postgresql";
  if (value.includes("debug")) return "debugging";
  return value.trim();
}

function normalizeText(text: string) {
  return text.toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function confidenceForScore(score: number): EvidenceConfidence {
  if (score >= 78) return "HIGH";
  if (score >= 55) return "MEDIUM";
  return "LOW";
}

function segmentForScore(score: number): EvaluationSegment {
  return segmentForDynamicScore(score);
}

export function segmentForDynamicScore(score: number): EvaluationSegment {
  if (score >= 90) return "A";
  if (score >= 78) return "B";
  if (score >= 60) return "C";
  return "D";
}

function estimateDynamicCandidateLevel(
  technicalScore: number,
  skillScore: number,
  ownershipScore: number | null
) {
  if (technicalScore >= 84 && skillScore >= 78 && (ownershipScore ?? 70) >= 70) {
    return "Junior+ / Mid başlangıç";
  }
  if (technicalScore >= 65) return "Junior / Junior+";
  return "Junior";
}

function levelFitFor(estimatedLevel: string, overallFit: number): LevelFit {
  if (overallFit < 45) return "UNDERQUALIFIED_RISK";
  if (/Mid/.test(estimatedLevel) && overallFit >= 80) return "MATCH";
  if (overallFit >= 65) return "PARTIAL_MATCH";
  return "NEEDS_VERIFICATION";
}

function ownershipSummary(score: number, technicalScore: number) {
  if (technicalScore < 60 && score >= 65) {
    return "İlk cevap sınırlı, follow-up daha güçlü; teknik derinlik doğrulanmalı.";
  }
  if (score >= 75) {
    return "Çözümü sahiplenme güçlü; aday teknik kararlarını kendi cümleleriyle gerekçelendirebiliyor.";
  }
  if (score >= 46) return "Çözümü sahiplenme orta düzeyde; kısa doğrulama faydalı olur.";
  return "Çözümü sahiplenme sinyali zayıf; teknik görüşmede netleştirilmeli.";
}

function contribution(score: number, weight: number) {
  return {
    score,
    weight,
    contribution: Math.round(score * weight * 100) / 100,
  };
}

function dedupeSignals(signals: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const signal of signals.filter(Boolean)) {
    const cleaned = cleanSignal(signal);
    const key = normalizeComparable(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

function cleanSignal(signal: string) {
  return signal
    .replace(/^Beklenen sinyal yakalandı:\s*/i, "")
    .replace(/^Beklenen sinyal:\s*/i, "")
    .replace(/^Zayıf cevap sinyali görüldü:\s*/i, "")
    .replace(/^Zayıf sinyal:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeComparable(value: string) {
  return normalizeText(cleanSignal(value))
    .replace(/[.,;:!?'"“”‘’()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function unique<T>(items: T[]): T[] {
  return Array.from(new Set(items.filter(Boolean)));
}

const STOP_WORDS = new Set([
  "aday",
  "cevap",
  "senaryo",
  "olarak",
  "için",
  "icin",
  "hangi",
  "nasıl",
  "nasil",
  "neden",
  "sonra",
  "önce",
  "once",
  "veya",
  "gibi",
  "olan",
  "olduğu",
  "oldugu",
  "problem",
]);

function logDynamicDraftDebug(debugJson: RubricDebugJson) {
  if (process.env.NODE_ENV !== "development") return;
  console.info("[neda:dynamic-draft-engine]", {
    candidateId: debugJson.candidateId,
    overallFit: debugJson.overallFit,
    segment: debugJson.segment,
    evidenceConfidence: debugJson.evidenceConfidence,
    scoreBreakdown: debugJson.scoreBreakdown,
    miniVerification: debugJson.miniVerification,
  });
}
