import { SKILL_AREAS } from "@/data/mock/skill-areas";
import {
  createDynamicDraftEvaluationWithDebug,
  isDynamicScenarioApplication,
} from "@/lib/evaluation/dynamic-draft-engine";
import { EvaluatorExecutionBoundaryError } from "@/lib/evaluator-execution-boundary";
import {
  parseAiUsageDeclaration,
  summarizeAiUsageDeclaration,
} from "@/lib/evaluation/ai-usage";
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

const CONFIG_VERSION = "product-frontend-rubric-v1";

const WEIGHTS = {
  technicalScenarioScore: 0.4,
  skillConsistencyScore: 0.15,
  githubEvidenceScore: 0.2,
  motivationScore: 0.1,
  workStyleScore: 0.15,
} as const;

const GITHUB_REPOSITORY_ANALYZED = false;

type KeywordPattern = string | RegExp;

type Signal = {
  label: string;
  patterns: KeywordPattern[];
  points: number;
};

type ScoreResult = {
  score: number;
  hits: string[];
  misses: string[];
  breakdown?: Record<string, number>;
  maxBreakdown?: Record<string, number>;
  caps?: string[];
};

type TechnicalScenarioEvidenceQuality = {
  missing: boolean;
  invalid: boolean;
  length: number;
  reason?: string;
};

type OwnershipScoreResult = Omit<ScoreResult, "score"> & {
  score: number | null;
  confidence: EvidenceConfidence;
  status: "measured" | "not_measured";
  summary: string;
  aiUsageDeclared?: string;
  aiUsageExplanation?: string;
};

type MiniVerificationRecommendation = {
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
    | "senior_review_validation"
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
    | "senior_signal_validation"
    | "not_required";
  isStandardTopCandidateReview: boolean;
  isRiskBasedVerification: boolean;
};

type OwnershipTechnicalAlignment =
  | "aligned"
  | "partial"
  | "mismatch"
  | "not_measured";

export type RubricDebugJson = {
  candidateId: string;
  evaluationSource: "RUBRIC_DRAFT";
  evaluationConfigVersion: string;
  overallFit: number;
  segment: EvaluationSegment;
  evidenceConfidence: EvidenceConfidence;
  scoreBreakdown: Record<string, unknown>;
  capsApplied: string[];
  weightedCalculation: Record<string, unknown>;
  evidenceConfidenceReason: string;
  technicalScenarioMissing: boolean;
  technicalScenarioInvalid: boolean;
  technicalScenarioEvidenceLength: number;
  missingEvidencePenaltyApplied: boolean;
  ownershipFollowupPresent: boolean;
  ownershipScore: number | null;
  ownershipSignals: string[];
  ownershipRisks: string[];
  aiUsageDeclared: boolean | "unknown";
  ownershipMissingPenaltyApplied: boolean;
  ownershipConfidence: EvidenceConfidence;
  ownershipConfidenceReason: string;
  ownershipTechnicalAlignment: OwnershipTechnicalAlignment;
  ownershipTechnicalAlignmentReason: string;
  ownershipCanBoostOverall: boolean;
  ownershipBoostApplied: number;
  ownershipVerificationWarning: string;
  technicalOwnershipInconsistencyDetected: boolean;
  skillContext?: {
    testedSkills: string[];
    displayedCoreSkillOptions?: Array<{ id: string; label: string }>;
    displayedSupportingSkillOptions?: Array<{ id: string; label: string }>;
    selectedSkillOptionIds?: string[];
    selectedCandidateSkillOptionIds?: string[];
    selectedCoreSkillOptionIds?: string[];
    selectedSupportingSkillOptionIds?: string[];
    selectedMappedTestedSkills?: string[];
    selectedTestedSkills?: string[];
    coreSkillMatchRatio?: number | null;
    coreSkillMatchScore?: number | null;
    coreSkillScoreImpact?: number;
    testedSkillMatchRatio?: number | null;
    requiredSkillMatchScore?: number | null;
    scoreImpact?: number;
    selectedSupportingSkills?: string[];
    supportingSkills: string[];
    supportingSkillsScored?: false;
    note: string;
  };
  detectedSignals: {
    strongSignals: string[];
    weakSignals: string[];
    missingSignals: string[];
  };
  miniVerification?: {
    miniVerificationRequired: boolean;
    miniVerificationPriority: MiniVerificationPriority;
    miniVerificationReason: string;
    miniVerificationQuestions: string[];
    triggeredRules: string[];
    verificationType: MiniVerificationRecommendation["verificationType"];
    verificationLabel: string;
    verificationReasonCategory: MiniVerificationRecommendation["verificationReasonCategory"];
    isStandardTopCandidateReview: boolean;
    isRiskBasedVerification: boolean;
  };
};

export type DraftEvaluationResult = {
  evaluation: Evaluation;
  debugJson: RubricDebugJson;
};

export type DraftEvaluationOptions = {
  evaluatedRank?: number;
  /** Explicit calibration-only escape hatch; never use for production scoring. */
  allowLegacyGenericEvaluationForTest?: boolean;
};

// Deterministic rubric draft v1. This is local scoring logic, not final AI evaluation.
export function createDraftEvaluation(
  candidate: CandidateApplication,
  options: DraftEvaluationOptions = {}
): Evaluation {
  return createDraftEvaluationWithDebug(candidate, options).evaluation;
}

export function createDraftEvaluationWithDebug(
  candidate: CandidateApplication,
  options: DraftEvaluationOptions = {}
): DraftEvaluationResult {
  if (isDynamicScenarioApplication(candidate)) {
    if (options.allowLegacyGenericEvaluationForTest !== true) {
      throw new EvaluatorExecutionBoundaryError(
        "EVALUATOR_CONTRACT_UNAVAILABLE"
      );
    }
    return createDynamicDraftEvaluationWithDebug(candidate, options);
  }

  const technicalEvidenceQuality = technicalScenarioEvidenceQuality(candidate);
  const technical = scoreTechnicalScenario(candidate);
  const skillConsistency = scoreSkillConsistency(candidate);
  const github = scoreGithubEvidence(candidate);
  const motivation = scoreMotivation(candidate);
  const workStyle = scoreWorkStyle(candidate);
  const ownership = scoreOwnership(candidate);

  const rawOverallFit = clampScore(
    Math.round(
      technical.score * WEIGHTS.technicalScenarioScore +
        skillConsistency.score * WEIGHTS.skillConsistencyScore +
        github.score * WEIGHTS.githubEvidenceScore +
        motivation.score * WEIGHTS.motivationScore +
        workStyle.score * WEIGHTS.workStyleScore
    )
  );
  const overallCaps: string[] = [];
  const overallFit = applyEvidenceCaps(rawOverallFit, overallCaps);

  const segment = segmentForScore(overallFit);
  const confidenceResult = determineEvidenceConfidence({
    technicalScore: technical.score,
    skillConsistencyScore: skillConsistency.score,
    githubEvidenceScore: github.score,
    ownership,
    candidate,
  });
  const evidenceConfidence = confidenceResult.confidence;
  const skillAreaScores = buildSkillAreaScores({
    candidate,
    technical,
    skillConsistency,
    github,
    motivation,
    workStyle,
  });
  const estimatedCandidateLevel = estimateCandidateLevel({
    technicalScore: technical.score,
    skillConsistencyScore: skillConsistency.score,
    githubEvidenceScore: github.score,
    workStyleScore: workStyle.score,
  });
  const levelFit = levelFitFor(estimatedCandidateLevel, overallFit);
  const strengths = buildStrengths({
    candidate,
    technical,
    skillConsistency,
    github,
    motivation,
    workStyle,
  });
  const risks = buildRisks({
    technical,
    skillConsistency,
    github,
    motivation,
    workStyle,
    skillAreaScores,
    ownership,
  });
  const interviewQuestions = buildInterviewQuestions({
    technical,
    skillConsistency,
    github,
    workStyle,
    ownership,
  });
  const miniVerification = buildMiniVerificationRecommendation({
    segment,
    overallFit,
    evidenceConfidence,
    technical,
    skillConsistency,
    github,
    ownership,
    evaluatedRank: options.evaluatedRank,
  });

  const debugJson = buildRubricDebugJson({
    candidateId: candidate.id,
    evaluationSource: "RUBRIC_DRAFT",
    evaluationConfigVersion: CONFIG_VERSION,
    overallFit,
    segment,
    evidenceConfidence,
    technical,
    skillConsistency,
    github,
    motivation,
    workStyle,
    ownership,
    miniVerification,
    rawOverallFit,
    overallCaps,
    evidenceConfidenceReason: confidenceResult.reason,
    technicalEvidenceQuality,
    skillContext: {
      testedSkills: candidate.selectedSkills,
      supportingSkills: candidate.supportingSkills ?? [],
      note: "Skill consistency scoring uses testedSkills only. Supporting skills are profile context and do not boost scores.",
    },
  });

  logDraftDebug(debugJson);

  const evaluation: Evaluation = {
    segment,
    overallFit,
    evidenceConfidence,
    summary: buildSummary(candidate, segment, overallFit, {
      technical,
      skillConsistency,
      github,
      motivation,
      workStyle,
      ownership,
    }),
    strengths,
    risks,
    interviewQuestions,
    nedaCandidateCommentShort: buildShortNedaComment({
      candidate,
      overallFit,
      technical,
      skillConsistency,
      github,
      motivation,
      workStyle,
      evidenceConfidence,
      ownership,
    }),
    nedaCandidateCommentDetailed: buildDetailedNedaComment({
      candidate,
      technical,
      skillConsistency,
      github,
      motivation,
      workStyle,
      ownership,
      estimatedCandidateLevel,
      overallFit,
      segment,
      evidenceConfidence,
      risks,
      interviewQuestions,
    }),
    targetRoleLevel: "Junior",
    estimatedCandidateLevel,
    levelFit,
    seniorityExplanation: buildSeniorityExplanation(
      estimatedCandidateLevel,
      levelFit,
      technical,
      github
    ),
    seniorityInterviewCheckpoints: [
      "Benzer bir frontend problemi uçtan uca ne kadar bağımsız çözdüğünü örnekle anlatması istenmeli.",
      "State, API isteği ve loading/error kararlarını hangi trade-off'larla aldığı doğrulanmalı.",
      "GitHub reposundaki kendi katkı kapsamı ve üretim benzeri deneyimi netleştirilmeli.",
    ],
    scoreBreakdown: {
      technicalScenarioScore: technical.score,
      skillConsistencyScore: skillConsistency.score,
      githubEvidenceScore: github.score,
      motivationScore: motivation.score,
      workStyleScore: workStyle.score,
      ownershipScore: ownership.score,
    },
    ownershipConfidence: ownership.confidence,
    aiUsageDeclared: ownership.aiUsageDeclared,
    aiUsageExplanation: ownership.aiUsageExplanation,
    ownershipSummary: ownershipSummaryForReport(ownership, technical.score),
    showAiUsageToCompany: false,
    miniVerificationRequired: miniVerification.required,
    miniVerificationPriority: miniVerification.priority,
    miniVerificationReason: miniVerification.reason,
    miniVerificationQuestions: miniVerification.questions,
    miniVerificationStatus: "NOT_INVITED",
    miniVerificationResult: "NOT_ASSESSED",
    miniVerificationNote: undefined,
    evaluationSource: "RUBRIC_DRAFT",
    evaluationConfigVersion: CONFIG_VERSION,
    assessmentPromptVersion: undefined,
    reportPromptVersion: undefined,
    modelName: undefined,
    skillAreaScores,
  };

  return { evaluation, debugJson };
}

function scoreTechnicalScenario(candidate: CandidateApplication): ScoreResult {
  const problemText = candidate.scenario.problemAnalysis;
  const debugText = candidate.scenario.debuggingApproach;
  const solutionText = candidate.scenario.proposedSolution;
  const codeText = candidate.scenario.codeSnippet ?? "";
  const allText = [problemText, debugText, solutionText, codeText].join("\n");
  const evidenceQuality = technicalScenarioEvidenceQuality(candidate);
  const caps: string[] = [];
  const hits: string[] = [];
  const misses: string[] = [];

  if (evidenceQuality.missing || evidenceQuality.invalid) {
    const score = evidenceQuality.missing ? 5 : 12;
    const reason =
      evidenceQuality.reason ??
      "Teknik senaryo cevabı yetersiz veya değerlendirilebilir kanıt içermiyor.";

    return {
      score,
      hits: [],
      misses: [
        "Teknik senaryo cevabı yetersiz veya değerlendirilebilir kanıt içermiyor.",
        reason,
      ],
      caps: [
        evidenceQuality.missing
          ? "technical_scenario_missing_penalty_score_5"
          : "technical_scenario_invalid_penalty_score_12",
        "missing_evidence_penalty_applied",
      ],
      breakdown: {
        problemAnalysis: 0,
        debuggingApproach: 0,
        proposedSolution: 0,
        codeSnippet: 0,
        technicalCommunication: 0,
      },
      maxBreakdown: {
        problemAnalysis: 25,
        debuggingApproach: 20,
        proposedSolution: 25,
        codeSnippet: 15,
        technicalCommunication: 15,
      },
    };
  }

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

  const problemAnalysis =
    add(
      understandsReportedIssue(problemText),
      5,
      "raporlanan filtre/liste/loading problemini anlıyor",
      "raporlanan problemi yüzeysel ele alıyor"
    ) +
    add(
      hasStateFilterRelationship(problemText),
      5,
      "state/filter ilişkisini kuruyor",
      "state/filter ilişkisini net kurmuyor"
    ) +
    add(
      hasApiRequestResponse(problemText),
      5,
      "API request/response ihtimalini analiz ediyor",
      "API request/response ihtimalini sınırlı ele alıyor"
    ) +
    add(
      hasDeepAsyncReasoning(problemText),
      7,
      "async/race/stale request ihtimalini görüyor",
      "async/race/stale request ihtimalini görmüyor"
    ) +
    add(
      hasTypeScriptDataShapeEvidence(problemText),
      3,
      "TypeScript/data shape riskinden bahsediyor",
      "TypeScript/data shape riski yok"
    );

  let debuggingApproach =
    add(
      hasSystematicReproduction(debugText),
      4,
      "problemi sistematik reproduce etmeyi anlatıyor",
      "reproduce süreci sistematik değil"
    ) +
    add(
      hasNetworkApiDebug(debugText),
      4,
      "Network/API request-response kontrolü var",
      "Network/API request-response kontrolü yok"
    ) +
    add(
      hasStateDebug(debugText),
      4,
      "state/component state kontrolü var",
      "state/component state kontrolü zayıf"
    ) +
    add(
      hasDeepAsyncReasoning(debugText),
      4,
      "request timing/race/stale response kontrolü var",
      "request timing/race/stale response kontrolü yok"
    ) +
    add(
      hasRootCauseProcess(debugText),
      4,
      "kök neden odaklı debug süreci var",
      "debug süreci trial/error seviyesinde"
    );

  if (isBasicConsoleDebug(debugText) && debuggingApproach > 10) {
    debuggingApproach = 10;
    caps.push("debugging_basic_console_cap_10");
  }

  let proposedSolution =
    add(
      hasQueryStateModel(solutionText),
      5,
      "filter/search/page/query state modeli öneriyor",
      "query state modeli net değil"
    ) +
    add(
      hasStateTiedRequest(solutionText),
      5,
      "API request state değişimlerine/dependency/query key'e bağlı",
      "API request state değişimlerine net bağlanmıyor"
    ) +
    add(
      hasLoadingErrorHandling(solutionText),
      4,
      "loading/error state çözümü var",
      "loading/error state çözümü sınırlı"
    ) +
    add(
      hasConcreteStalePrevention(solutionText) ||
        codePreventsStaleRequest(codeText),
      6,
      "stale request/race condition önleme öneriyor",
      "stale request/race condition önleme yok"
    ) +
    add(
      hasTypeScriptDataShapeEvidence(solutionText),
      3,
      "TypeScript response/data tipleri öneriyor",
      "TypeScript response/data tipleri yok"
    ) +
    add(
      hasMaintainableSolution(solutionText),
      2,
      "sürdürülebilir çözüm dili var",
      "sürdürülebilirlik sinyali sınırlı"
    );

  if (
    !hasConcreteStalePrevention(solutionText) &&
    !codePreventsStaleRequest(codeText) &&
    proposedSolution > 21
  ) {
    proposedSolution = 21;
    caps.push("proposed_solution_missing_concrete_stale_prevention_cap_21");
  }

  let codeSnippet =
    add(
      codeHasFilterParams(codeText),
      3,
      "kod request'e filter/search/category parametresi ekliyor",
      "kodda filter/search/category parametresi yok"
    ) +
    add(
      codeHasFilterDependencies(codeText),
      3,
      "dependency array/query key filtrelere bağlı",
      "dependency array/query key filtrelere bağlı değil"
    ) +
    add(
      codeHandlesLoadingError(codeText),
      2,
      "kod loading/error yönetiyor",
      "kod loading/error yönetimi sınırlı"
    ) +
    add(
      codePreventsStaleRequest(codeText),
      3,
      "kod stale request/race condition önlüyor",
      "kod stale request/race condition önlemiyor"
    ) +
    add(
      hasTypeScriptDataShapeEvidence(codeText),
      2,
      "kod TypeScript type/interface kullanıyor",
      "kodda TypeScript type/interface yok"
    ) +
    add(
      hasReadableCode(codeText),
      2,
      "kod okunabilir ve yapılandırılmış",
      "kod örneği sınırlı veya çok yüzeysel"
    );

  if (hasEmptyUseEffectWithoutFilters(codeText)) {
    codeSnippet = Math.min(codeSnippet, 5);
    caps.push("empty_useEffect_without_filter_params_code_cap_5");
  }

  let technicalCommunication =
    add(
      hasClearExplanation(problemText, debugText, solutionText),
      4,
      "açık anlatım var",
      "anlatım kısa veya belirsiz"
    ) +
    add(
      hasCorrectTechnicalTerminology(allText),
      4,
      "teknik terminoloji doğru kullanılıyor",
      "teknik terminoloji sınırlı"
    ) +
    add(
      hasCauseEffectReasoning(allText),
      5,
      "neden-sonuç akıl yürütmesi var",
      "neden-sonuç akıl yürütmesi zayıf"
    ) +
    add(
      avoidsShallowKeywordStuffing(allText),
      2,
      "cevap keyword listesi gibi değil",
      "cevap yüzeysel keyword listesine yakın"
    );

  if (
    technicalCommunication > 13 &&
    !hasExceptionalTechnicalCommunication(allText)
  ) {
    technicalCommunication = 13;
    caps.push("technical_communication_not_exceptional_cap_13");
  }

  let score = clampScore(
    problemAnalysis +
      debuggingApproach +
      proposedSolution +
      codeSnippet +
      technicalCommunication
  );

  if (!hasDeepAsyncReasoning(allText)) {
    score = Math.min(score, 70);
    caps.push("no_deep_async_reasoning_technical_cap_70");
  }

  if (hasEmptyUseEffectWithoutFilters(codeText)) {
    score = Math.min(score, 65);
    caps.push("empty_useEffect_without_filter_params_technical_cap_65");
  }

  if (hasBasicFrontendAwareness(allText)) {
    const awarenessFloor = hasEmptyUseEffectWithoutFilters(codeText) ? 50 : 42;
    if (score < awarenessFloor) {
      score = awarenessFloor;
      caps.push(`basic_frontend_awareness_floor_${awarenessFloor}`);
    }
  }

  return {
    score,
    hits: unique(hits),
    misses: unique(misses),
    caps: unique(caps),
    breakdown: {
      problemAnalysis,
      debuggingApproach,
      proposedSolution,
      codeSnippet,
      technicalCommunication,
    },
    maxBreakdown: {
      problemAnalysis: 25,
      debuggingApproach: 20,
      proposedSolution: 25,
      codeSnippet: 15,
      technicalCommunication: 15,
    },
  };
}

function scoreSkillConsistency(candidate: CandidateApplication): ScoreResult {
  const text = scenarioEvidenceText(candidate);
  const selected = candidate.selectedSkills.map(normalizeSkillLabel);
  const critical = ["react", "typescript", "rest api", "state"] as const;
  const selectedCritical = critical.filter((skill) =>
    selected.includes(skill)
  );
  const answerEvidence = {
    react: hasMeaningfulReactEvidence(text),
    typescript: hasTypeScriptDataShapeEvidence(text),
    "rest api": hasApiRequestResponse(text) && hasStateTiedRequest(text),
    state: hasStateFilterRelationship(text) || hasQueryStateModel(text),
  } satisfies Record<(typeof critical)[number], boolean>;
  const provenCritical = critical.filter(
    (skill) =>
      selected.includes(skill) &&
      answerEvidence[skill]
  );
  const missingCritical = critical.filter(
    (skill) => !selected.includes(skill)
  );
  const provenMissingCritical = missingCritical.filter(
    (skill) => answerEvidence[skill]
  );
  const unrelatedSelected = selected.filter(
    (skill) =>
      ![
        "react",
        "typescript",
        "rest api",
        "state",
        "javascript",
        "html",
        "css",
        "api",
        "debug",
      ].some((related) => skill.includes(related))
  );

  const selectedSkillsAlign = clampScore(
    (selectedCritical.length / critical.length) * 25
  );
  const selectedSkillsSupported = clampScore(
    (provenCritical.length / Math.max(selectedCritical.length, 1)) * 25 +
      Math.min(provenMissingCritical.length * 4, 10)
  );
  const roleCriticalNotMissing = clampScore(
    ((critical.length - missingCritical.length) / critical.length) * 25
  );
  const noOverclaim = clampScore(
    15 -
      unrelatedSelected.length * 5 -
      missingCritical.length * 1.5 -
      Math.max(0, selectedCritical.length - provenCritical.length) * 3
  );

  const score = clampScore(
    selectedSkillsAlign +
      selectedSkillsSupported +
      roleCriticalNotMissing +
      noOverclaim
  );
  const hits = [
    ...provenCritical.map((skill) => `${skillLabel(skill)} seçimi cevaplarla destekleniyor`),
    ...provenMissingCritical.map((skill) => `${skillLabel(skill)} seçilmemiş olsa da cevaplarda kısmi kanıt var`),
  ];
  const misses = [
    ...missingCritical.map((skill) => `${skillLabel(skill)} rol-kritik ama seçilmemiş`),
    ...selectedCritical
      .filter((skill) => !provenCritical.includes(skill))
      .map((skill) => `${skillLabel(skill)} seçilmiş ancak anlamlı kanıt sınırlı`),
  ];

  return {
    score,
    hits,
    misses,
    breakdown: {
      roleSkillAlignment: selectedSkillsAlign,
      evidenceSupport: selectedSkillsSupported,
      roleCriticalSkillsPresent: roleCriticalNotMissing,
      noOverclaim,
    },
    maxBreakdown: {
      roleSkillAlignment: 25,
      evidenceSupport: 35,
      roleCriticalSkillsPresent: 25,
      noOverclaim: 15,
    },
  };
}

function scoreGithubEvidence(candidate: CandidateApplication): ScoreResult {
  const repoUrl = candidate.githubProject.repoUrl ?? "";
  const note = candidate.githubProject.note ?? "";
  const text = `${repoUrl}\n${note}`;
  const caps: string[] = [];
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
  const basicProject = isBasicGithubProject(text);
  const projectIsRoleRelevant = Math.min(
    25,
    (matchesAny(text, ["frontend", "react", "ui", "component"]) ? 12 : 0) +
      (matchesAny(text, ["typescript", "api", "state", "panel", "product", "ürün"]) ? 8 : 0) +
      (basicProject ? 3 : 5)
  );
  const contributionClear = Math.min(
    20,
    (matchesAny(text, ["ben", "geliştirdim", "oluşturdum", "implement", "sorumlu"]) ? 10 : 0) +
      (matchesAny(text, ["katkı", "özellik", "feature", "tasarladım", "yaptım"]) ? 6 : 0) +
      (note.trim().length >= 120 ? 4 : 0)
  );
  let technicalDepth = Math.min(
    25,
    (matchesAny(text, ["react", "component", "hook"]) ? 5 : 0) +
      (matchesAny(text, ["typescript", "type", "interface"]) ? 5 : 0) +
      (matchesAny(text, ["api", "state", "async", "form", "validation"]) ? 7 : 0) +
      (matchesAny(text, ["architecture", "mimari", "test", "routing", "auth"]) ? 5 : 0) +
      (basicProject ? 0 : 3)
  );
  if (!GITHUB_REPOSITORY_ANALYZED) {
    const unverifiedTechnicalDepthCap = basicProject ? 10 : 16;
    if (technicalDepth > unverifiedTechnicalDepthCap) {
      technicalDepth = unverifiedTechnicalDepthCap;
      caps.push(`github_not_analyzed_technical_depth_cap_${unverifiedTechnicalDepthCap}`);
    }
  }
  const readmeExplanationQuality = Math.min(
    10,
    (note.trim().length >= 80 ? 4 : 0) +
      (note.trim().length >= 180 ? 3 : 0) +
      (matchesAny(text, ["neden", "kapsam", "karar", "problem", "öğrendim"]) ? 3 : 0)
  );
  const testQualitySignal = GITHUB_REPOSITORY_ANALYZED
    ? matchesAny(text, ["test", "jest", "cypress", "unit"]) ||
      matchesAny(text, ["quality", "kalite"])
      ? 5
      : 0
    : matchesAny(text, ["test", "jest", "cypress", "unit"])
      ? 2
      : 0;

  let score = clampScore(
    validRepoLink +
      projectIsRoleRelevant +
      contributionClear +
      technicalDepth +
      readmeExplanationQuality +
      testQualitySignal
  );

  if (!GITHUB_REPOSITORY_ANALYZED && basicProject) {
    score = Math.max(score, matchesAny(text, ["react", "frontend", "ui"]) ? 50 : 45);
    score = Math.min(score, 55);
    caps.push("github_not_analyzed_basic_project_cap_55");
  } else if (!GITHUB_REPOSITORY_ANALYZED && note.trim().length < 140) {
    score = Math.min(score, 65);
    caps.push("github_not_analyzed_weak_note_cap_65");
  } else if (!GITHUB_REPOSITORY_ANALYZED) {
    score = Math.min(score, 75);
    caps.push("github_not_analyzed_cap_75");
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
      projectIsRoleRelevant >= 15
        ? "Proje notu rol ile kısmen ilişkili; katkı görüşmede doğrulanmalı."
        : "",
      contributionClear >= 12
        ? "Proje notu aday katkısına dair ek bağlam sağlar; gerçek katkı teknik görüşmede doğrulanmalıdır."
        : "",
      technicalDepth >= 15 ? "teknik derinlik sinyali var" : "",
    ].filter(Boolean),
    misses: [
      basicProject ? "proje basit/todo/öğrenme projesi gibi görünüyor" : "",
      !validRepoLink && !hasProjectNote
        ? "GitHub/proje kanıtı sunulmadı; görüşmede örnek çalışma veya somut çıktı istenmelidir."
        : "",
      !GITHUB_REPOSITORY_ANALYZED
        ? "Repo/proje içeriği otomatik analiz edilmedi."
        : "",
      testQualitySignal === 0 ? "proje notunda test/kalite sinyali yok" : "",
    ].filter(Boolean),
    caps,
    breakdown: {
      validRepoLink,
      roleRelevance: projectIsRoleRelevant,
      candidateContributionClarity: contributionClear,
      technicalDepth,
      readmeOrProjectExplanation: readmeExplanationQuality,
      testQualitySignal,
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

function scoreMotivation(candidate: CandidateApplication): ScoreResult {
  const text = candidate.motivation;
  if (isInsufficientMotivationEvidence(text)) {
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
        productFrontendConnection: 0,
        professionalClarity: 0,
      },
      maxBreakdown: {
        roleSpecificMotivation: 30,
        concreteExperience: 25,
        productFrontendConnection: 25,
        professionalClarity: 20,
      },
    };
  }
  const roleSpecificMotivation = Math.min(
    30,
    (matchesAny(text, ["frontend", "react", "arayüz", "component"]) ? 14 : 0) +
      (matchesAny(text, ["typescript", "api", "state"]) ? 8 : 0) +
      (matchesAny(text, ["rol", "pozisyon", "product frontend"]) ? 8 : 0)
  );
  const concreteExperience = Math.min(
    25,
    (matchesAny(text, ["proje", "deneyim", "geliştirdim", "çalıştım"]) ? 12 : 0) +
      (matchesAny(text, ["örnek", "şu projede", "repo", "uygulama"]) ? 8 : 0) +
      (text.trim().length >= 220 ? 5 : 0)
  );
  const productFrontendConnection = Math.min(
    25,
    (matchesAny(text, ["ürün", "product", "kullanıcı", "user"]) ? 12 : 0) +
      (matchesAny(text, ["problem", "deneyim", "akış", "ihtiyaç"]) ? 8 : 0) +
      (matchesAny(text, ["kalite", "sürdürülebilir", "performans"]) ? 5 : 0)
  );
  const professionalClarity = Math.min(
    20,
    (text.trim().length >= 120 ? 8 : 4) +
      (text.trim().length >= 220 ? 4 : 0) +
      (isGenericGrowthMotivation(text) ? 0 : 5) +
      (hasClearSentenceStructure(text) ? 3 : 0)
  );

  let score = clampScore(
    roleSpecificMotivation +
      concreteExperience +
      productFrontendConnection +
      professionalClarity
  );
  if (isGenericGrowthMotivation(text)) score = Math.max(Math.min(score, 65), 52);

  return {
    score,
    hits: [
      roleSpecificMotivation >= 15 ? "rol odaklı motivasyon var" : "",
      concreteExperience >= 12 ? "somut deneyim/proje sinyali var" : "",
      productFrontendConnection >= 12 ? "ürün/kullanıcı problemi bağlantısı var" : "",
    ].filter(Boolean),
    misses: [
      roleSpecificMotivation < 15 ? "motivasyon rol-spesifik değil" : "",
      concreteExperience < 12 ? "somut örnek sınırlı" : "",
      productFrontendConnection < 12 ? "ürün/kullanıcı problemi bağlantısı sınırlı" : "",
    ].filter(Boolean),
    breakdown: {
      roleSpecificMotivation,
      concreteExperience,
      productFrontendConnection,
      professionalClarity,
    },
    maxBreakdown: {
      roleSpecificMotivation: 30,
      concreteExperience: 25,
      productFrontendConnection: 25,
      professionalClarity: 20,
    },
  };
}

function scoreWorkStyle(candidate: CandidateApplication): ScoreResult {
  const answers = candidate.workStyleAnswers;
  const values = Object.values(answers);
  if (!values.length) {
    return {
      score: 35,
      hits: [],
      misses: ["Çalışma tarzı cevapları eksik."],
      breakdown: {
        answeredQuestions: 0,
        balancedPreferenceCount: 0,
        edgePreferenceCount: 0,
      },
      maxBreakdown: {
        answeredQuestions: 6,
        balancedPreferenceCount: 6,
        edgePreferenceCount: 6,
      },
    };
  }
  const answeredRatio = Math.min(1, values.length / 6);
  const balancedPreferenceCount = values.filter((value) => value >= 2 && value <= 4)
    .length;
  const edgePreferenceCount = values.filter((value) => value === 1 || value === 5)
    .length;
  const score = clampScore(
    Math.round(62 + answeredRatio * 18 + (balancedPreferenceCount / values.length) * 10)
  );
  const hits = [
    "Çalışma tarzı iki makul tercih arasındaki eğilim olarak okundu; 5 otomatik olarak daha iyi sayılmadı.",
    values.length >= 6 ? "Çalışma tarzı soruları tamamlandı." : "",
  ].filter(Boolean);
  const misses =
    values.length < 6
      ? ["Çalışma tarzı cevapları eksik."]
      : edgePreferenceCount >= values.length - 1
        ? ["Çalışma tarzı tercihleri uçlarda yoğun; görüşmede ekip uyumu açılabilir."]
        : [];

  return {
    score,
    hits,
    misses,
    breakdown: {
      answeredQuestions: values.length,
      balancedPreferenceCount,
      edgePreferenceCount,
    },
    maxBreakdown: {
      answeredQuestions: 6,
      balancedPreferenceCount: 6,
      edgePreferenceCount: 6,
    },
  };
}

function scoreOwnership(candidate: CandidateApplication): OwnershipScoreResult {
  const followUp = candidate.technicalFollowUp;
  const ownershipAnswers = [
    followUp.criticalDecision,
    followUp.tradeoffChoice,
    followUp.reproductionPlan,
  ].filter((answer): answer is string => Boolean(answer?.trim()));
  const text = ownershipAnswers.join("\n");
  const hits: string[] = [];
  const misses: string[] = [];

  if (!ownershipAnswers.length) {
    return {
      score: null,
      confidence: "LOW",
      status: "not_measured",
      summary: "Follow-up cevapları henüz ölçülmedi.",
      aiUsageDeclared: summarizeAiUsage(followUp.aiUsage),
      aiUsageExplanation: followUp.aiUsage?.trim() || undefined,
      hits,
      misses: ["follow-up cevapları bulunmuyor"],
      breakdown: {
        criticalDecision: 0,
        productionRiskAwareness: 0,
        reproductionPlan: 0,
        ownershipClarity: 0,
      },
      maxBreakdown: {
        criticalDecision: 25,
        productionRiskAwareness: 30,
        reproductionPlan: 25,
        ownershipClarity: 20,
      },
    };
  }

  const criticalDecision = scoreFollowUpPart({
    text: followUp.criticalDecision ?? "",
    max: 25,
    concretePatterns: [
      "state",
      "filter",
      "query",
      "dependency",
      "loading",
      "error",
      "param",
    ],
    hit: "kritik teknik kararını somut frontend akışıyla ilişkilendiriyor",
    miss: "kritik teknik karar gerekçesi sınırlı",
    hits,
    misses,
  });
  const productionRiskAwareness = scoreFollowUpPart({
    text: followUp.tradeoffChoice ?? "",
    max: 30,
    concretePatterns: [
      "production",
      "prod",
      "zayıf",
      "zayif",
      "edge case",
      "yavaş",
      "slow",
      "network",
      "cache",
      "stale",
      "race",
      "timeout",
      "yük",
      "load",
      "ölçek",
      "scale",
      "error",
    ],
    hit: "production ortamındaki zayıf noktaları ve edge case risklerini görebiliyor",
    miss: "production zayıflığı veya edge case farkındalığı sınırlı",
    hits,
    misses,
  });
  const reproductionPlan = scoreFollowUpPart({
    text: followUp.reproductionPlan ?? "",
    max: 25,
    concretePatterns: [
      "reproduce",
      "tekrar",
      "network",
      "devtools",
      "hızlı",
      "kategori",
      "arama",
      "response",
      "log",
    ],
    hit: "problemi gerçek projede reproduce etme planı kuruyor",
    miss: "reproduce planı yeterince sistematik değil",
    hits,
    misses,
  });
  const ownershipClarity = scoreFollowUpPart({
    text,
    max: 20,
    concretePatterns: [
      "çünkü",
      "neden",
      "trade-off",
      "avantaj",
      "dezavantaj",
      "ben",
      "seçerdim",
      "ölçerdim",
    ],
    hit: "cevaplarda kendi karar gerekçesini sahiplenen bir anlatım var",
    miss: "sahiplenme anlatımı daha çok genel ifade düzeyinde",
    hits,
    misses,
  });

  const rawScore =
    criticalDecision +
    productionRiskAwareness +
    reproductionPlan +
    ownershipClarity;
  const strongOwnershipBonus =
    (followUp.criticalDecision?.trim().length ?? 0) >= 80 &&
    (followUp.tradeoffChoice?.trim().length ?? 0) >= 80 &&
    (followUp.reproductionPlan?.trim().length ?? 0) >= 80 &&
    hits.length >= 3
      ? 8
      : 0;
  const score = clampScore(rawScore + strongOwnershipBonus);
  const confidence: EvidenceConfidence =
    score >= 75 && ownershipAnswers.every((answer) => answer.trim().length >= 80)
      ? "MEDIUM"
      : score >= 45
      ? "MEDIUM"
      : "LOW";
  const summary =
    score >= 71
      ? "Aday çözümünü kendi cümleleriyle açıklayabiliyor; teknik kararını, test yaklaşımını ve production riskini gerekçelendirmiş. Yine de gerçek proje katkısı teknik görüşmede örnek üzerinden doğrulanmalı."
    : score >= 45
      ? "Follow-up cevapları çözümü sahiplenme konusunda orta düzeyde sinyal veriyor; ancak production riski ve gerçek proje uygulaması görüşmede netleştirilmeli."
      : "Follow-up cevapları sınırlı sahiplenme sinyali veriyor. Adayın kararı neden seçtiği ve problemi gerçek projede nasıl doğrulayacağı teknik görüşmede özellikle açılmalı.";

  return {
    score,
    confidence,
    status: "measured",
    summary,
    aiUsageDeclared: summarizeAiUsage(followUp.aiUsage),
    aiUsageExplanation: followUp.aiUsage?.trim() || undefined,
    hits,
    misses,
    breakdown: {
      criticalDecision,
      productionRiskAwareness,
      reproductionPlan,
      ownershipClarity,
    },
    maxBreakdown: {
      criticalDecision: 25,
      productionRiskAwareness: 30,
      reproductionPlan: 25,
      ownershipClarity: 20,
    },
  };
}

function scoreFollowUpPart({
  text,
  max,
  concretePatterns,
  hit,
  miss,
  hits,
  misses,
}: {
  text: string;
  max: number;
  concretePatterns: KeywordPattern[];
  hit: string;
  miss: string;
  hits: string[];
  misses: string[];
}) {
  const trimmed = text.trim();
  if (!trimmed) {
    misses.push(miss);
    return 0;
  }

  const lengthPoints = Math.min(max * 0.35, Math.floor(trimmed.length / 28));
  const signalCount = concretePatterns.filter((pattern) =>
    matchesAny(trimmed, [pattern])
  ).length;
  const signalPoints = Math.min(max * 0.5, signalCount * (max / 8));
  const reasoningPoints = hasCauseEffectReasoning(trimmed) ? max * 0.15 : 0;
  const score = Math.round(lengthPoints + signalPoints + reasoningPoints);

  if (signalCount >= 2 || (signalCount >= 1 && hasCauseEffectReasoning(trimmed))) {
    hits.push(hit);
  } else {
    misses.push(miss);
  }

  return Math.min(max, score);
}

function summarizeAiUsage(value: string | undefined) {
  return summarizeAiUsageDeclaration(value);
}

function aiUsageDebugFlag(value: string | undefined): boolean | "unknown" {
  return parseAiUsageDeclaration(value);
}

function buildSkillAreaScores({
  candidate,
  technical,
  skillConsistency,
  github,
  motivation,
  workStyle,
}: {
  candidate: CandidateApplication;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  motivation: ScoreResult;
  workStyle: ScoreResult;
}): Record<SkillArea, SkillAreaEvaluation> {
  const text = scenarioEvidenceText(candidate);
  const technicalEvidenceQuality = technicalScenarioEvidenceQuality(candidate);
  const hasInsufficientTechnicalEvidence =
    technicalEvidenceQuality.missing || technicalEvidenceQuality.invalid;
  const hasAdvancedTypeScript = hasAdvancedTypeScriptEvidence(text);
  const technicalBreakdown = technical.breakdown ?? {};
  const problemAnalysis = technicalBreakdown.problemAnalysis ?? technical.score;
  const debuggingApproach = technicalBreakdown.debuggingApproach ?? technical.score;
  const proposedSolution = technicalBreakdown.proposedSolution ?? technical.score;
  const codeSnippet = technicalBreakdown.codeSnippet ?? 0;
  const communication = technicalBreakdown.technicalCommunication ?? technical.score;
  const area = (
    key: SkillArea,
    score: number,
    confidence: EvidenceConfidence,
    evidenceNote: string
  ) =>
    [
      key,
      {
        score: clampScore(Math.min(Math.round(score), 94)),
        confidence,
        evidenceNote,
      },
    ] as const;

  const scores = Object.fromEntries([
    area(
      "ui_component",
      blend([skillConsistency.score, codeSnippet * (100 / 15), github.score], [0.45, 0.25, 0.3]) +
        (matchesAny(text, ["component", "ui", "ekran", "liste"]) ? 4 : -4),
      confidenceFromScore(skillConsistency.score),
      "React/component ve ürün ekranı sinyalleri; test edilen yetenekler, senaryo cevabı ve GitHub notu birlikte değerlendirildi."
    ),
    area(
      "state_interaction",
      blend(
        [
          problemAnalysis * (100 / 25),
          proposedSolution * (100 / 25),
          codeSnippet * (100 / 15),
        ],
        [0.35, 0.45, 0.2]
      ),
      confidenceFromScore(proposedSolution * (100 / 25)),
      "State, filtre, loading/error ve kullanıcı etkileşimi sinyalleri senaryo cevabından okundu."
    ),
    area(
      "api_data_flow",
      blend(
        [
          problemAnalysis * (100 / 25),
          debuggingApproach * (100 / 20),
          proposedSolution * (100 / 25),
          github.score,
        ],
        [0.25, 0.25, 0.35, 0.15]
      ),
      confidenceFromScore(proposedSolution * (100 / 25)),
      "REST/API isteği, parametre, response ve network debugging sinyalleri temel alındı."
    ),
    area(
      "error_debugging",
      blend(
        [debuggingApproach * (100 / 20), problemAnalysis * (100 / 25), workStyle.score],
        [0.55, 0.25, 0.2]
      ),
      confidenceFromScore(debuggingApproach * (100 / 20)),
      "Debugging yaklaşımı, hata/loading state anlatımı ve çalışma tarzı cevabı birlikte değerlendirildi."
    ),
    area(
      "typescript_safety",
      hasAdvancedTypeScript
        ? Math.min(92, technical.score)
        : hasTypeScriptDataShapeEvidence(text)
        ? Math.min(82, 58 + codeSnippet * 2)
        : 35,
      hasAdvancedTypeScript
        ? "HIGH"
        : matchesAny(text, ["typescript", "type ", "interface"])
        ? "MEDIUM"
        : "LOW",
      hasAdvancedTypeScript
        ? "Gelişmiş TypeScript/API tip modelleme sinyalleri görüldü; yine de gerçek repo kodu ayrıca doğrulanmalı."
        : "TypeScript kanıtı temel type/interface/response tipi düzeyinde görünüyor; gelişmiş tip modelleme teknik görüşmede doğrulanmalı."
    ),
    area(
      "code_quality",
      blend(
        [proposedSolution * (100 / 25), codeSnippet * (100 / 15), github.score, workStyle.score],
        [0.4, 0.25, 0.2, 0.15]
      ),
      confidenceFromScore(blend([proposedSolution * (100 / 25), github.score], [0.65, 0.35])),
      "Kalıcı çözüm önerisi, repo açıklaması, okunabilirlik ve sürdürülebilirlik sinyalleri dikkate alındı."
    ),
    area(
      "testing",
      38 +
        (matchesAny(text, ["test", "jest", "cypress", "unit", "integration"]) ? 28 : 0) +
        (workStyle.score >= 70 ? 7 : 0),
      matchesAny(text, ["test", "jest", "cypress"]) ? "MEDIUM" : "LOW",
      "Test kanıtı doğrudan sınırlıysa düşük güvenle notlandı; kalite farkındalığı çalışma tarzından desteklendi."
    ),
    area(
      "communication",
      blend([motivation.score, communication * (100 / 15), skillConsistency.score], [0.35, 0.45, 0.2]),
      confidenceFromScore(blend([motivation.score, communication * (100 / 15)], [0.35, 0.65])),
      "Problem analizi, çözüm anlatımı, motivasyon ve rol mantığı açıklığı birlikte değerlendirildi."
    ),
  ]) as Record<SkillArea, SkillAreaEvaluation>;

  for (const areaDef of SKILL_AREAS) {
    scores[areaDef.key] = scores[areaDef.key] ?? {
      score: 0,
      confidence: "LOW",
      evidenceNote: "Bu alan için kanıt bulunamadı.",
    };
  }

  if (hasInsufficientTechnicalEvidence) {
    const lowEvidenceNote =
      "Teknik senaryo kanıtı yetersiz olduğu için bu alan düşük güvenle ve düşük skorla işaretlendi.";
    for (const key of [
      "ui_component",
      "state_interaction",
      "api_data_flow",
      "error_debugging",
      "typescript_safety",
      "code_quality",
      "testing",
      "communication",
    ] satisfies SkillArea[]) {
      scores[key] = {
        ...scores[key],
        score: Math.min(scores[key].score, key === "communication" ? 35 : 25),
        confidence: "LOW",
        evidenceNote: lowEvidenceNote,
      };
    }
  }

  return scores;
}

function buildStrengths({
  candidate,
  technical,
  skillConsistency,
  github,
  motivation,
  workStyle,
}: {
  candidate: CandidateApplication;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  motivation: ScoreResult;
  workStyle: ScoreResult;
}) {
  const strengths: string[] = [];

  if (hasInsufficientTechnicalEvidence(technical)) {
    strengths.push("Başvuru tamamlanmış olsa da teknik senaryo kanıtı değerlendirme için yetersiz.");
  }

  if (technical.score >= 70) {
    strengths.push(
      `Teknik senaryo cevabı güçlü sinyaller içeriyor: ${technical.hits.slice(0, 2).join(", ")}.`
    );
  } else if (technical.hits.length) {
    strengths.push(`Teknik cevapta görülen olumlu sinyal: ${technical.hits[0]}.`);
  }

  if (skillConsistency.score >= 70) {
    strengths.push(
      `Test edilen yetenekler adayın cevaplarıyla destekleniyor: ${candidate.selectedSkills.join(", ")}.`
    );
  }

  if (github.score >= 65) {
    strengths.push("GitHub kanıtı ve proje notu rol ile ilişkili somut bağlam sağlıyor.");
  }

  if (motivation.score >= 70) {
    strengths.push("Motivasyon cevabı ürün/frontend odağı ve profesyonel ifade içeriyor.");
  }

  if (workStyle.score >= 70) {
    strengths.push("Çalışma tarzı cevapları sistemli debugging ve sürdürülebilir çözüm eğilimini destekliyor.");
  }

  const fallback = hasInsufficientTechnicalEvidence(technical)
    ? [
        "Başvuru tamamlanmış; teknik değerlendirme için ek doğrulama gerekiyor.",
      ]
    : [
    "Başvuru tamamlanmış ve aday temel kanıtları paylaşmış.",
    "Teknik senaryo, GitHub ve motivasyon cevapları manuel değerlendirme için yeterli başlangıç verisi sağlıyor.",
      ];

  return nonEmptyOrFallback(strengths, fallback).slice(0, 5);
}

function buildRisks({
  technical,
  skillConsistency,
  github,
  motivation,
  workStyle,
  skillAreaScores,
  ownership,
}: {
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  motivation: ScoreResult;
  workStyle: ScoreResult;
  skillAreaScores: Record<SkillArea, SkillAreaEvaluation>;
  ownership: OwnershipScoreResult;
}) {
  const risks: string[] = [];

  if (hasInsufficientTechnicalEvidence(technical)) {
    risks.push("Teknik senaryo cevabı yetersiz veya değerlendirilebilir kanıt içermiyor.");
  }

  if (skillAreaScores.testing.score < 65) {
    risks.push("Test ve kalite kanıtı sınırlı; adayın test yaklaşımı ve kalite güvence alışkanlığı teknik görüşmede açılmalı.");
  }

  if (!GITHUB_REPOSITORY_ANALYZED) {
    risks.push("GitHub reposu otomatik analiz edilmediği için adayın gerçek katkısı teknik görüşmede doğrulanmalı.");
  }

  if (ownership.status === "not_measured") {
    risks.push("Çözümü sahiplenme ve follow-up cevapları henüz ölçülmedi; adayın kararları ne kadar bağımsız aldığı doğrulanmalı.");
  } else if (hasTechnicalOwnershipInconsistency(technical.score, ownership)) {
    risks.push("İlk teknik cevap ile follow-up cevapları arasında derinlik farkı var; adayın problemi uçtan uca açıklaması teknik görüşmede doğrulanmalı.");
  } else if ((ownership.score ?? 0) < 55) {
    risks.push("Follow-up cevapları çözüm sahiplenme derinliği açısından sınırlı; adayın teknik karar gerekçeleri mülakatta açılmalı.");
  }

  risks.push("Üretim ölçeğinde bağımsız uygulama seviyesi teknik görüşmede doğrulanmalı.");

  if (technical.score < 65) {
    risks.push("Teknik senaryo cevabında kalıcı çözüm, async veri akışı veya debugging derinliği mülakatta netleştirilmeli.");
  }
  if (skillConsistency.score < 65) {
    risks.push("Test edilen yeteneklerin bir kısmı cevaplarda yeterince açık sinyalle desteklenmiyor.");
  }
  if (motivation.score < 60) {
    risks.push("Motivasyon cevabındaki rol/ürün odağı sınırlı olabilir; görüşmede açılmalı.");
  }
  if (workStyle.score < 60) {
    risks.push("Çalışma tarzı cevapları hız/kalite veya debugging sahiplenmesi açısından ek doğrulama gerektiriyor.");
  }

  return unique(risks).slice(0, 6);
}

function buildInterviewQuestions({
  technical,
  skillConsistency,
  github,
  workStyle,
  ownership,
}: {
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  workStyle: ScoreResult;
  ownership: OwnershipScoreResult;
}) {
  const questions = [
    "Senaryodaki eski veri/loading sorununu gerçek projede nasıl reproduce edip hangi sinyallerle kök nedeni ayırırdın?",
    "Filtre, arama ve API isteği birlikte değişirken state modelini ve query parametrelerini nasıl tasarlardın?",
    "GitHub reposunda bu rolle en ilişkili katkın neydi ve hangi kararları bizzat sen aldın?",
  ];

  if (technical.score >= 75) {
    questions.push("AbortController, React Query veya query key yaklaşımından hangisini seçerdin; neden?");
  }
  if (skillConsistency.score < 70) {
    questions.push("Seçtiğin dört yeteneğin her biri için somut bir proje örneği paylaşır mısın?");
  }
  if (github.score < 70) {
    questions.push("Repo içinde aday katkısını doğrulamak için hangi dosya/commit veya özellik incelenmeli?");
  }
  if (workStyle.score < 65) {
    questions.push("Deadline baskısı altında kalıcı çözüm ile hızlı fix arasında nasıl karar verirsin?");
  }
  if (ownership.status === "measured" && (ownership.score ?? 0) < 65) {
    questions.push("Follow-up cevabında seçtiğin yaklaşımı gerçek kodda hangi edge case'lerle doğrulardın?");
  }

  return questions.slice(0, 6);
}

function buildSummary(
  candidate: CandidateApplication,
  segment: EvaluationSegment,
  overallFit: number,
  scores: {
    technical: ScoreResult;
    skillConsistency: ScoreResult;
    github: ScoreResult;
    motivation: ScoreResult;
    workStyle: ScoreResult;
    ownership: OwnershipScoreResult;
  }
) {
  const ownershipText =
    scores.ownership.status === "measured"
      ? `Follow-up sahiplenme skoru ${scores.ownership.score}/100 olarak okundu.`
      : "Follow-up sahiplenme sinyali henüz ölçülmedi.";
  return `${candidate.fullName} için görüşme öncesi kanıt değerlendirmesi ${overallFit}/100 overall fit ve Segment ${segment} gösteriyor. En güçlü sinyaller teknik senaryo (${scores.technical.score}/100), yetenek tutarlılığı (${scores.skillConsistency.score}/100) ve motivasyon/çalışma tarzı cevaplarından geliyor. ${ownershipText} GitHub katkısı ve bağımsız uygulama seviyesi teknik görüşmede netleştirilmelidir.`;
}

function buildShortNedaComment({
  candidate,
  overallFit,
  technical,
  skillConsistency,
  github,
  motivation,
  workStyle,
  evidenceConfidence,
  ownership,
}: {
  candidate: CandidateApplication;
  overallFit: number;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  motivation: ScoreResult;
  workStyle: ScoreResult;
  evidenceConfidence: EvidenceConfidence;
  ownership: OwnershipScoreResult;
}) {
  if (hasInsufficientTechnicalEvidence(technical)) {
    return `${candidate.fullName} için teknik senaryo kanıtı yetersiz görünüyor; bu aşamada adayın frontend problem çözme derinliği güvenilir biçimde değerlendirilemez. Teknik ekip önce adayın problemi kendi cümleleriyle açıklayıp açıklayamadığını doğrulamalı.`;
  }

  const mode = narrativeMode(overallFit, technical.score);
  const profile = narrativeProfile({
    technical,
    skillConsistency,
    github,
    motivation,
    workStyle,
  });

  if (mode === "strong") {
    return `${candidate.fullName}, teknik problemi ekran hatasından daha geniş okuyup ${profile.thinkingFocus} ilişkisi üzerinden yapılandırıyor. Görüşmeye değer güçlü bir teknik sinyal var; ${ownershipShortNoteForTechnicalScore(ownership, technical.score)} ${verificationPriority(profile, github, evidenceConfidence)}`;
  }

  if (mode === "medium") {
    return `${candidate.fullName} rol için anlamlı bir temel gösteriyor; ${profile.thinkingFocus} tarafında doğru başlıklara temas ediyor. ${ownershipShortNoteForTechnicalScore(ownership, technical.score)} ${profile.primaryGap} netleşmeden sonuç fazla ileri yorumlanmamalı.`;
  }

  if (hasTechnicalOwnershipInconsistency(technical.score, ownership)) {
    return `${candidate.fullName} için ilk teknik senaryo cevabı yüzeysel kaldı; follow-up cevapları daha güçlü teknik düşünme sinyali veriyor. Bu derinlik farkı teknik görüşmede doğrulanmalı; overall değerlendirme teknik cevabın sınırlılığı nedeniyle temkinli okunmalı.`;
  }

  return `${candidate.fullName} temel frontend farkındalığı gösteriyor; fakat cevaplar daha çok kontrol listesi düzeyinde kalıyor. Teknik ekip önce ${profile.primaryGap} ve bağımsız çözüm sahiplenmesini doğrulamalı.`;
}

function ownershipShortNoteForTechnicalScore(
  ownership: OwnershipScoreResult,
  technicalScore?: number
) {
  if (ownership.status === "not_measured") {
    return "Follow-up cevapları henüz alınmadığı için çözümü sahiplenme kısa görüşmede doğrulanmalı.";
  }
  if (
    typeof technicalScore === "number" &&
    hasTechnicalOwnershipInconsistency(technicalScore, ownership)
  ) {
    return "İlk teknik cevap sınırlı kalırken follow-up cevapları daha güçlü sinyal veriyor; bu derinlik farkı teknik görüşmede doğrulanmalı.";
  }
  if ((ownership.score ?? 0) >= 71) {
    return "Follow-up cevapları, adayın teknik kararlarını kendi cümleleriyle gerekçelendirebildiğini gösteriyor.";
  }
  if ((ownership.score ?? 0) >= 46) {
    return "Follow-up cevapları sahiplenme konusunda orta düzeyde sinyal veriyor; teknik görüşmede örnek üzerinden açılmalı.";
  }
  return "Follow-up cevapları sınırlı; adayın çözümü kendi cümleleriyle açıklama seviyesi teknik görüşmede doğrulanmalı.";
}

function ownershipNarrativeForTechnicalStrength(
  ownership: OwnershipScoreResult,
  technicalScore: number
) {
  if (ownership.status === "not_measured") {
    return technicalScore >= 80
      ? "Teknik cevap güçlü; ancak çözümü sahiplenme henüz ölçülmediği için adayın cevabı kendi cümleleriyle açıklaması kısa doğrulamada kontrol edilmeli."
      : "Follow-up cevapları henüz alınmadığı için çözümü sahiplenme ölçülmedi.";
  }
  if (hasTechnicalOwnershipInconsistency(technicalScore, ownership)) {
    return "İlk teknik senaryo cevabı yüzeysel kaldı; follow-up cevapları daha güçlü teknik düşünme sinyali veriyor. Bu derinlik farkı teknik görüşmede doğrulanmalıdır.";
  }
  if ((ownership.score ?? 0) >= 71) {
    return "Follow-up cevapları güçlü; aday teknik kararlarını kendi cümleleriyle gerekçelendirebiliyor ve production/test risklerini açıklayabiliyor.";
  }
  if ((ownership.score ?? 0) >= 46) {
    return technicalScore >= 80
      ? "Teknik cevap güçlü; follow-up cevapları ise çözümü sahiplenme konusunda orta düzeyde sinyal veriyor. Karar gerekçeleri teknik görüşmede örnek üzerinden açılmalı."
      : ownership.summary;
  }
  return technicalScore >= 80
    ? "Aday başarılı bir teknik senaryo cevabı vermiştir; ancak çözümünü kendi cümleleriyle açıklama ve kararlarını gerekçelendirme tarafında sinyal sınırlıdır. Gerçek mülakatta bu cevap özellikle doğrulanmalıdır."
    : ownership.summary;
}

function buildDetailedNedaComment({
  candidate,
  technical,
  skillConsistency,
  github,
  motivation,
  workStyle,
  ownership,
  estimatedCandidateLevel,
  overallFit,
  segment,
  evidenceConfidence,
  risks,
  interviewQuestions,
}: {
  candidate: CandidateApplication;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  motivation: ScoreResult;
  workStyle: ScoreResult;
  ownership: OwnershipScoreResult;
  estimatedCandidateLevel: string;
  overallFit: number;
  segment: EvaluationSegment;
  evidenceConfidence: EvidenceConfidence;
  risks: string[];
  interviewQuestions: string[];
}) {
  if (hasInsufficientTechnicalEvidence(technical)) {
    const supportingSkillNote = candidate.supportingSkills?.length
      ? `Destekleyici yetenekler (${candidate.supportingSkills.join(", ")}) adayın profilini tamamlıyor; bu modülde doğrudan test edilmedi.`
      : "";

    return [
      "Teknik senaryo cevabı boş, çok kısa veya değerlendirilebilir teknik kanıt içermeyecek kadar sınırlı görünüyor. Bu nedenle adayın problem analizi, debugging yaklaşımı ve kalıcı çözüm tasarımı hakkında güçlü bir çıkarım yapılmamalı.",
      "Bu başvuruda değerlendirme yalnızca adayın paylaştığı mevcut kanıtlarla sınırlı tutuldu; sistem eksik teknik cevabı tamamlamadı veya aday adına çözüm üretmedi. Şirket tarafı bu profili ele alacaksa ilk adım kısa ve pratik bir teknik doğrulama olmalı.",
      supportingSkillNote,
      "Teknik ekip adaydan senaryodaki filtreleme, API isteği ve loading/eski veri problemini kendi cümleleriyle açıklamasını istemeli; ardından gerçek projede bu problemi nasıl reproduce edeceğini ve hangi kalıcı çözümü kuracağını netleştirmeli.",
    ].filter(Boolean).join("\n\n");
  }

  const mode = narrativeMode(overallFit, technical.score);
  const profile = narrativeProfile({
    technical,
    skillConsistency,
    github,
    motivation,
    workStyle,
  });
  const githubNote = githubNarrative(github);
  const ownershipNote =
    ownershipNarrativeForTechnicalStrength(ownership, technical.score);
  const nextQuestion =
    interviewQuestions[0] ??
    "Teknik görüşmede adaydan aynı problemi uçtan uca nasıl çözeceğini anlatması istenmeli.";
  const supportingSkillNote = candidate.supportingSkills?.length
    ? `Destekleyici yetenekler (${candidate.supportingSkills.join(", ")}) adayın profilini tamamlıyor; bu modülde doğrudan test edilmedi.`
    : "";

  if (mode === "strong") {
    return [
      `Aday problemi yalnızca bir ekran güncelleme hatası olarak değil; ${profile.thinkingFocus} ilişkisiyle birlikte ele alıyor. Bu, frontend tarafında neden-sonuç ilişkisi kurabilen, state değişimi ile kullanıcı deneyimi arasındaki bağı görebilen bir düşünme biçimine işaret ediyor.`,
      `Sinyaller özellikle teknik senaryo cevabı, test edilen yeteneklerin cevaplarla uyumu ve çalışma tarzı üzerinden güçleniyor. ${profile.productSignal} ${profile.structureSignal} Bu profil Segment ${segment} içinde görüşmeye alınabilecek güçlü bir aday sinyali veriyor; yine de değerlendirme ${confidenceText(evidenceConfidence)} seviyesinde tutulmalı.`,
      supportingSkillNote,
      `${githubNote} ${ownershipNote}`,
      `Teknik ekip görüşmede önce şunu doğrulamalı: ${nextQuestion}`,
    ].filter(Boolean).join("\n\n");
  }

  if (mode === "medium") {
    return [
      `Aday doğru teknik başlıklara temas ediyor ve rol için anlamlı bir temel gösteriyor. ${capitalizeSentence(profile.thinkingFocus)} tarafında iyi başlangıç sinyalleri var; ancak çözümün üretim seviyesi tarafında bazı kritik noktalar hâlâ netleşmiyor.`,
      `Test edilen yetenekler başvuru sinyalleriyle genel olarak uyumlu görünüyor. ${profile.productSignal} Buna karşılık ${profile.primaryGap} adayın görüşmede özellikle açılması gereken alanı oluşturuyor.`,
      supportingSkillNote,
      `${githubNote} ${ownershipNote}`,
      `Bu aday için yaklaşım “doğrudan elemek” değil, hedefli bir teknik görüşmeyle derinliği ölçmek olmalı. İlk doğrulama sorusu olarak şuna odaklanılabilir: ${nextQuestion}`,
    ].filter(Boolean).join("\n\n");
  }

  return [
    `Aday temel frontend farkındalığı gösteriyor; ancak cevaplar daha çok kontrol listesi seviyesinde kalıyor. Problemi state, API ve loading başlıklarıyla ilişkilendirse de kalıcı çözüm tasarımı ve üretim koşullarında hata önleme yaklaşımı yeterince görünür değil.`,
    `Bu profilde en belirgin risk ${profile.primaryGap}. ${profile.structureSignal} Bu nedenle adayın şirket için görüşmeye alınıp alınmayacağı, teknik ekibin junior seviye öğrenme potansiyeline ne kadar alan açmak istediğine bağlı okunmalı.`,
    supportingSkillNote,
    `${githubNote} ${ownershipNote}`,
    `Görüşme yapılacaksa ilk hedef geniş bir değerlendirme değil, kısa ve pratik bir doğrulama olmalı: ${nextQuestion}`,
  ].filter(Boolean).join("\n\n");
}

function narrativeMode(overallFit: number, technicalScore: number) {
  if (overallFit >= 80 && technicalScore >= 82) return "strong";
  if (overallFit >= 65 && technicalScore >= 60) return "medium";
  return "weak";
}

function narrativeProfile({
  technical,
  skillConsistency,
  github,
  motivation,
  workStyle,
}: {
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  motivation: ScoreResult;
  workStyle: ScoreResult;
}) {
  const seesStateApi =
    hasSignal(technical, "state/filter") ||
    hasSignal(technical, "API request") ||
    skillConsistency.score >= 75;
  const seesAsync =
    hasSignal(technical, "async/race") ||
    hasSignal(technical, "stale request") ||
    hasSignal(technical, "request timing");
  const hasDurableSolution =
    hasSignal(technical, "kalıcı") ||
    hasSignal(technical, "sürdürülebilir") ||
    hasSignal(technical, "dependency");
  const structured = workStyle.score >= 70 && technical.score >= 70;
  const productMinded = motivation.score >= 75;

  const thinkingFocus = seesStateApi && seesAsync
    ? "state, API isteği, stale response riski ve loading/error deneyimi"
    : seesStateApi
      ? "filtre state’i, API parametreleri ve ekran güncelleme davranışı"
      : "state güncellemesi, API verisi ve loading davranışı gibi temel frontend sinyalleri";

  const productSignal = productMinded
    ? "Motivasyon cevabı ürün ve kullanıcı problemi tarafıyla bağ kuruyor."
    : "Motivasyon cevabı rol ilgisini gösterse de ürün/kullanıcı problemiyle bağı daha sınırlı.";

  const structureSignal = structured
    ? "Cevap akışı sistemli; aday önce problemi görünür kılmaya, sonra çözümü kalıcılaştırmaya çalışıyor."
    : technical.score >= 60
      ? "Cevapta doğru başlıklar var, fakat karar sırası ve trade-off anlatımı daha belirgin olabilir."
      : "Cevap yapısı yer yer yüzeysel; hangi adımın kök nedeni nasıl ayırdığı yeterince netleşmiyor.";

  const primaryGap = primaryNarrativeGap({
    technical,
    skillConsistency,
    github,
    workStyle,
    hasDurableSolution,
    seesAsync,
  });

  return {
    thinkingFocus,
    productSignal,
    structureSignal,
    primaryGap,
  };
}

function primaryNarrativeGap({
  technical,
  skillConsistency,
  github,
  workStyle,
  hasDurableSolution,
  seesAsync,
}: {
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  workStyle: ScoreResult;
  hasDurableSolution: boolean;
  seesAsync: boolean;
}) {
  if (!seesAsync) {
    return "stale response/race condition gibi async veri akışı risklerinin nasıl önleneceği";
  }
  if (!hasDurableSolution || technical.score < 70) {
    return "önerilen çözümün kalıcı ve sürdürülebilir uygulama detayları";
  }
  if (github.score < 70) {
    return "GitHub kanıtının gerçek katkı ve teknik derinlik tarafı";
  }
  if (workStyle.score < 60) {
    return "deadline, kalite ve debugging sahiplenmesi altındaki çalışma tarzı";
  }
  if (skillConsistency.score < 70) {
    return "test edilen yeteneklerin her biri için somut proje sinyali";
  }
  return "test yaklaşımı, üretim ölçeğinde bağımsız uygulama ve karar sahipliği";
}

function githubNarrative(github: ScoreResult) {
  if (GITHUB_REPOSITORY_ANALYZED) {
    return github.score >= 70
      ? "GitHub kanıtı teknik anlatımı destekleyen ek bir doğrulama katmanı sağlıyor."
      : "GitHub kanıtı sınırlı kaldığı için teknik derinlik görüşmede örneklerle açılmalı.";
  }

  if (github.score >= 65) {
    return "GitHub bağlantısı ek kanıt sağlıyor; ancak repo içeriği otomatik analiz edilmediği için adayın gerçek katkısı teknik görüşmede doğrulanmalı.";
  }

  return "GitHub bağlantısı tek başına güçlü bir teknik kanıt sayılmamalı; repo içeriği otomatik analiz edilmediği için adayın gerçek katkısı teknik görüşmede doğrulanmalı.";
}

function verificationPriority(
  profile: ReturnType<typeof narrativeProfile>,
  github: ScoreResult,
  evidenceConfidence: EvidenceConfidence
) {
  if (evidenceConfidence === "LOW") {
    return `kanıt güveni sınırlı olduğu için önce ${profile.primaryGap} kontrol edilmeli.`;
  }
  if (github.score < 70) {
    return "GitHub tarafındaki gerçek katkı kapsamı ve çözümü sahiplenme derinliği ayrıca doğrulanmalı.";
  }
  return `teknik ekip önce ${profile.primaryGap} tarafını doğrulamalı.`;
}

function confidenceText(confidence: EvidenceConfidence) {
  if (confidence === "HIGH") return "yüksek kanıt";
  if (confidence === "MEDIUM") return "orta kanıt";
  return "sınırlı kanıt";
}

function capitalizeSentence(value: string) {
  return value ? value[0].toLocaleUpperCase("tr-TR") + value.slice(1) : value;
}

function hasSignal(result: ScoreResult, pattern: string) {
  const normalized = normalizeText(pattern);
  return result.hits.some((signal) =>
    normalizeText(signal).includes(normalized)
  );
}

function buildSeniorityExplanation(
  estimatedLevel: string,
  levelFit: LevelFit,
  technical: ScoreResult,
  github: ScoreResult
) {
  const levelFitText = {
    MATCH: "rol seviyesiyle uyumlu",
    PARTIAL_MATCH: "kısmi uyumlu",
    OVERQUALIFIED_RISK: "rol için fazla kıdemli olabilir",
    UNDERQUALIFIED_RISK: "rol beklentisinin altında kalabilir",
    NEEDS_VERIFICATION: "mülakatta doğrulanmalı",
  } satisfies Record<LevelFit, string>;

  return `Pilot hedef seviyesi Junior. Aday seviye sinyali ${estimatedLevel}; genel seviye uyumu ${levelFitText[levelFit]}. Teknik senaryo ${technical.score}/100 ve GitHub kanıtı ${github.score}/100 olduğu için bağımsız üretim derinliği mülakatta netleştirilmelidir.`;
}

function estimateCandidateLevel({
  technicalScore,
  skillConsistencyScore,
  githubEvidenceScore,
  workStyleScore,
}: {
  technicalScore: number;
  skillConsistencyScore: number;
  githubEvidenceScore: number;
  workStyleScore: number;
}) {
  if (
    technicalScore >= 82 &&
    skillConsistencyScore >= 78 &&
    githubEvidenceScore >= 75 &&
    workStyleScore >= 72
  ) {
    return "Junior+ / Mid başlangıç";
  }
  if (technicalScore >= 65 && skillConsistencyScore >= 65) {
    return "Junior / Junior+";
  }
  return "Junior";
}

function levelFitFor(estimatedLevel: string, overallFit: number): LevelFit {
  if (overallFit < 45) return "UNDERQUALIFIED_RISK";
  if (estimatedLevel === "Junior") return overallFit >= 65 ? "MATCH" : "NEEDS_VERIFICATION";
  if (estimatedLevel === "Junior / Junior+") return "MATCH";
  if (estimatedLevel === "Junior+ / Mid başlangıç") return "PARTIAL_MATCH";
  return "NEEDS_VERIFICATION";
}

function determineEvidenceConfidence({
  technicalScore,
  skillConsistencyScore,
  githubEvidenceScore,
  ownership,
  candidate,
}: {
  technicalScore: number;
  skillConsistencyScore: number;
  githubEvidenceScore: number;
  ownership: OwnershipScoreResult;
  candidate: CandidateApplication;
}): { confidence: EvidenceConfidence; reason: string } {
  const hasMeasuredOwnership = ownership.status === "measured";
  const ownershipWeak = hasMeasuredOwnership && (ownership.score ?? 0) < 40;
  const technicalEvidence = technicalScenarioEvidenceQuality(candidate);

  if (technicalEvidence.missing || technicalEvidence.invalid) {
    return {
      confidence: "LOW",
      reason:
        "Teknik senaryo kanıtı eksik veya geçersiz olduğu için değerlendirme güveni düşük tutuldu.",
    };
  }

  if (!GITHUB_REPOSITORY_ANALYZED || !hasMeasuredOwnership || ownershipWeak) {
    const enoughText =
      scenarioEvidenceText(candidate).length >= 500 &&
      candidate.motivation.trim().length >= 120;
    const hasGithub = /^https?:\/\/(www\.)?github\.com\//i.test(
      candidate.githubProject.repoUrl
    );
    const ownershipBoost = (ownership.score ?? 0) >= 75 ? 8 : 0;
    if (enoughText && hasGithub && technicalScore + ownershipBoost >= 55) {
      return {
        confidence: "MEDIUM",
        reason: evidenceConfidenceReasonForOwnership(ownership),
      };
    }
    return {
      confidence: "LOW",
      reason: ownershipWeak
        ? "Çözümü sahiplenme sinyali zayıf olduğu ve diğer kanıtlar sınırlı kaldığı için sonuç teknik görüşmede doğrulanmalıdır."
        : "Follow-up/çözümü sahiplenme veya GitHub doğrulaması sınırlı kaldığı için ek doğrulama önerilir.",
    };
  }

  if (
    technicalScore >= 80 &&
    skillConsistencyScore >= 75 &&
    githubEvidenceScore >= 70
  ) {
    return {
      confidence: "HIGH",
      reason:
        "Technical, skill consistency, and GitHub evidence meet HIGH thresholds with verification available.",
    };
  }

  const enoughText =
    scenarioEvidenceText(candidate).length >= 500 &&
    candidate.motivation.trim().length >= 120;
  const hasGithub = /^https?:\/\/(www\.)?github\.com\//i.test(
    candidate.githubProject.repoUrl
  );
  if (enoughText && hasGithub && technicalScore >= 55) {
    return {
      confidence: "MEDIUM",
      reason: "Enough application evidence exists, but one or more HIGH thresholds are not met.",
    };
  }
  return {
    confidence: "LOW",
    reason: "Evidence is limited or below MEDIUM thresholds.",
  };
}

function evidenceConfidenceReasonForOwnership(ownership: OwnershipScoreResult) {
  if (ownership.status === "not_measured") {
    return "Follow-up/çözümü sahiplenme henüz ölçülmediği için doğrulama önerilir.";
  }
  if ((ownership.score ?? 0) < 40) {
    return "Çözümü sahiplenme sinyali zayıf olduğu için sonuç teknik görüşmede doğrulanmalıdır.";
  }
  if ((ownership.score ?? 0) >= 75) {
    return GITHUB_REPOSITORY_ANALYZED
      ? "Follow-up cevapları güçlü sahiplenme sinyali veriyor; değerlendirme güveni diğer kanıtlarla birlikte destekleniyor."
      : "Follow-up cevapları güçlü sahiplenme sinyali veriyor; ancak GitHub otomatik analiz edilmediği için güven HIGH seviyesine çıkarılmadı.";
  }
  return "Follow-up cevapları sahiplenme konusunda kısmi sinyal veriyor; sonuç teknik görüşmede doğrulanmalıdır.";
}

function buildMiniVerificationRecommendation({
  segment,
  overallFit,
  evidenceConfidence,
  technical,
  skillConsistency,
  github,
  ownership,
  evaluatedRank,
}: {
  segment: EvaluationSegment;
  overallFit: number;
  evidenceConfidence: EvidenceConfidence;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  ownership: OwnershipScoreResult;
  evaluatedRank?: number;
}): MiniVerificationRecommendation {
  const triggeredRules: string[] = [];
  const ownershipMissing = ownership.status === "not_measured";
  const ownershipWeak = ownership.status === "measured" && (ownership.score ?? 0) < 45;
  const ownershipTechnicalMismatch = hasTechnicalOwnershipInconsistency(
    technical.score,
    ownership
  );
  const isTop30 = typeof evaluatedRank === "number" && evaluatedRank <= 30;
  const strongWrittenTechnicalAnswer = technical.score >= 80;
  const technicalInsufficient = hasInsufficientTechnicalEvidence(technical);
  const githubImportant = github.score >= 60;
  const inconsistentSignals =
    skillConsistency.score < 70 ||
    skillConsistency.misses.some((miss) =>
      /seçilmemiş|eksik|kanıt sınırlı|desteklenmiyor/i.test(miss)
    );

  if (isTop30) {
    triggeredRules.push("top_30_candidate_verification_pool");
  }
  if (ownershipMissing) {
    triggeredRules.push("ownership_followup_missing");
  }
  if (ownershipWeak) {
    triggeredRules.push("ownership_followup_weak");
  }
  if (ownershipTechnicalMismatch) {
    triggeredRules.push("technical_ownership_depth_mismatch");
  }
  if (technicalInsufficient) {
    triggeredRules.push("technical_scenario_evidence_missing_or_invalid");
  }
  if (segment === "A") {
    triggeredRules.push("segment_a_top_candidate");
  }
  if (overallFit >= 75 && evidenceConfidence !== "HIGH") {
    triggeredRules.push("high_fit_below_high_confidence");
  }
  if (strongWrittenTechnicalAnswer && ownershipMissing) {
    triggeredRules.push("strong_technical_written_answer_ownership_missing");
  }
  if (!GITHUB_REPOSITORY_ANALYZED && githubImportant) {
    triggeredRules.push("github_not_analyzed_but_important_to_result");
  }
  if (inconsistentSignals) {
    triggeredRules.push("candidate_signal_inconsistency");
  }

  const required = triggeredRules.length > 0;
  const priority = miniVerificationPriority({
    segment,
    evidenceConfidence,
    technicalScore: technical.score,
    technicalInsufficient,
    ownershipMissing,
    ownershipWeak,
    ownershipTechnicalMismatch,
    githubImportant,
    inconsistentSignals,
    isTop30,
  });
  const reason = required
    ? miniVerificationReason({
        priority,
        segment,
        technicalScore: technical.score,
        technicalInsufficient,
        ownershipMissing,
        ownershipWeak,
        ownershipTechnicalMismatch,
        githubImportant,
        inconsistentSignals,
        isTop30,
      })
    : "";
  const policy = miniVerificationPolicyFromSignals({
    required,
    isTop30,
    ownershipMissing,
    ownershipWeak,
    ownershipTechnicalMismatch,
    githubImportant,
  });

  return {
    required,
    priority: required ? priority : "LOW",
    reason,
    questions: required
      ? miniVerificationQuestions({
          technicalScore: technical.score,
          segment,
          priority,
        })
      : [],
    triggeredRules,
    ...policy,
  };
}

function miniVerificationPriority({
  segment,
  evidenceConfidence,
  technicalScore,
  technicalInsufficient,
  ownershipMissing,
  ownershipWeak,
  ownershipTechnicalMismatch,
  githubImportant,
  inconsistentSignals,
  isTop30,
}: {
  segment: EvaluationSegment;
  evidenceConfidence: EvidenceConfidence;
  technicalScore: number;
  technicalInsufficient: boolean;
  ownershipMissing: boolean;
  ownershipWeak: boolean;
  ownershipTechnicalMismatch: boolean;
  githubImportant: boolean;
  inconsistentSignals: boolean;
  isTop30: boolean;
}): MiniVerificationPriority {
  if (technicalInsufficient) {
    return "MEDIUM";
  }

  if (ownershipTechnicalMismatch) {
    return "MEDIUM";
  }

  if (
    isTop30 ||
    (segment === "A" && evidenceConfidence !== "HIGH") ||
    (technicalScore >= 85 && ownershipMissing) ||
    (technicalScore >= 85 && ownershipWeak) ||
    (technicalScore >= 80 && githubImportant && !GITHUB_REPOSITORY_ANALYZED)
  ) {
    return "HIGH";
  }
  if (
    segment === "B" ||
    technicalScore >= 70 ||
    ownershipWeak ||
    githubImportant ||
    inconsistentSignals
  ) {
    return "MEDIUM";
  }
  return "LOW";
}

function miniVerificationReason({
  priority,
  segment,
  technicalScore,
  technicalInsufficient,
  ownershipMissing,
  ownershipWeak,
  ownershipTechnicalMismatch,
  githubImportant,
  inconsistentSignals,
  isTop30,
}: {
  priority: MiniVerificationPriority;
  segment: EvaluationSegment;
  technicalScore: number;
  technicalInsufficient: boolean;
  ownershipMissing: boolean;
  ownershipWeak: boolean;
  ownershipTechnicalMismatch: boolean;
  githubImportant: boolean;
  inconsistentSignals: boolean;
  isTop30: boolean;
}) {
  const reasons: string[] = [];

  if (technicalInsufficient) {
    return "Teknik senaryo kanıtı eksik veya yetersiz olduğu için adayın problemi kendi cümleleriyle açıklaması kısa doğrulamada netleştirilmeli.";
  }
  if (isTop30) {
    reasons.push(
      "İlk 30 aday havuzunda olduğu için kısa teknik doğrulama önerilir. Bu bir risk işareti değil; üst adaylar arasında daha sağlıklı karar vermek için önerilir."
    );
  }
  if (segment === "A") {
    reasons.push(
      "Aday üst segmentte görünüyor; yazılı teknik cevabını kendi cümleleriyle hızlıca açıklayabilmesi kısa görüşmede kontrol edilebilir."
    );
  }
  if (technicalScore >= 80) {
    reasons.push(
      "Yazılı teknik cevap güçlü; çözümün kritik kararlarını 5 dakikalık mini görüşmede anlatması değerli doğrulama sağlar."
    );
  }
  if (githubImportant) {
    reasons.push(
      "GitHub/proje katkısı otomatik doğrulanmadığı için teknik görüşmede kısa teyit önerilir."
    );
  }
  if (ownershipMissing) {
    reasons.push(
      technicalScore >= 80
        ? "Teknik cevap güçlü görünse de follow-up/çözümü sahiplenme henüz ölçülmedi; adayın cevabı kendi cümleleriyle açıklaması doğrulanmalıdır."
        : "Follow-up/çözümü sahiplenme henüz ölçülmedi. Adayın yazılı cevabını kendi cümleleriyle açıklaması kısa doğrulamada netleştirilmeli."
    );
  }
  if (ownershipWeak) {
    reasons.push(
      technicalScore >= 80
        ? "Teknik cevap güçlü görünse de çözümü sahiplenme/kendi cümleleriyle açıklama seviyesi doğrulanmalıdır."
        : "Adayın çözümü kendi cümleleriyle açıklama seviyesi netleşmeli."
    );
  }
  if (ownershipTechnicalMismatch) {
    reasons.push(
      "İlk teknik cevap ile follow-up cevapları arasında derinlik farkı var; adayın problemi uçtan uca açıklaması önerilir."
    );
  }
  if (inconsistentSignals) {
    reasons.push(
      "Test edilen yetenekler, teknik senaryo ve proje sinyalleri arasında kısa doğrulama ile netleştirilecek farklar var."
    );
  }

  return nonEmptyOrFallback(reasons, [
    priority === "LOW"
      ? "Ek doğrulama düşük öncelikli; adayın temel teknik kararlarını kısa görüşmede açıklaması yeterli olur."
      : "Adayın yazılı kanıtlarını kendi cümleleriyle açıklaması kısa doğrulama görüşmesinde kontrol edilebilir.",
  ]).join(" ");
}

function miniVerificationPolicyFromSignals({
  required,
  isTop30,
  ownershipMissing,
  ownershipWeak,
  ownershipTechnicalMismatch,
  githubImportant,
}: {
  required: boolean;
  isTop30: boolean;
  ownershipMissing: boolean;
  ownershipWeak: boolean;
  ownershipTechnicalMismatch: boolean;
  githubImportant: boolean;
}): Pick<
  MiniVerificationRecommendation,
  | "verificationType"
  | "verificationLabel"
  | "verificationReasonCategory"
  | "isStandardTopCandidateReview"
  | "isRiskBasedVerification"
> {
  if (!required) {
    return {
      verificationType: "not_required",
      verificationLabel: "Gerek yok",
      verificationReasonCategory: "not_required",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: false,
    };
  }

  if (ownershipTechnicalMismatch) {
    return {
      verificationType: "technical_inconsistency",
      verificationLabel: "Doğrulama gerekli",
      verificationReasonCategory: "technical_ownership_mismatch",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }

  if (ownershipWeak) {
    return {
      verificationType: "ownership_risk",
      verificationLabel: "Doğrulama gerekli",
      verificationReasonCategory: "ownership_weak",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }

  if (ownershipMissing) {
    return {
      verificationType: "evidence_gap",
      verificationLabel: "Kısa teyit önerilir",
      verificationReasonCategory: "ownership_missing",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: false,
    };
  }

  if (isTop30) {
    return {
      verificationType: "standard_top_candidate_review",
      verificationLabel: "İlk 30’da gözden geçir",
      verificationReasonCategory: "standard_review",
      isStandardTopCandidateReview: true,
      isRiskBasedVerification: false,
    };
  }

  if (githubImportant) {
    return {
      verificationType: "evidence_gap",
      verificationLabel: "Kısa teyit önerilir",
      verificationReasonCategory: "github_or_project_evidence_gap",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: false,
    };
  }

  return {
    verificationType: "evidence_gap",
    verificationLabel: "Standart kontrol",
    verificationReasonCategory: "standard_review",
    isStandardTopCandidateReview: false,
    isRiskBasedVerification: false,
  };
}

function miniVerificationQuestions({
  technicalScore,
  segment,
}: {
  technicalScore: number;
  segment: EvaluationSegment;
  priority: MiniVerificationPriority;
}) {
  const questions = [
    "Teknik senaryoda verdiğin çözümü 60 saniyede kendi cümlelerinle açıklar mısın?",
    "Bu çözümde en kritik teknik kararın neydi ve neden?",
    "Gerçek projede bu problemi nasıl reproduce ederdin?",
  ];

  if (technicalScore >= 80 || segment === "A") {
    questions.push(
      "AbortController, React Query veya request id guard arasında hangisini seçerdin? Neden?",
      "Bu çözüm production ortamında hangi durumda zayıf kalabilir?"
    );
  } else if (technicalScore >= 60 || segment === "B") {
    questions.push(
      "Filtre değiştiğinde API request parametrelerini nasıl yönetirdin?",
      "Loading/error state’i hangi sırayla güncellersin?"
    );
  } else {
    questions.push(
      "Bu problemde state ve API ilişkisini kendi cümlelerinle açıklar mısın?",
      "Kod örneğinde filtre değişince request neden tekrar çalışmalı?"
    );
  }

  return unique(questions).slice(0, 6);
}

function buildRubricDebugJson({
  candidateId,
  evaluationSource,
  evaluationConfigVersion,
  overallFit,
  segment,
  evidenceConfidence,
  technical,
  skillConsistency,
  github,
  motivation,
  workStyle,
  ownership,
  miniVerification,
  rawOverallFit,
  overallCaps,
  evidenceConfidenceReason,
  technicalEvidenceQuality,
  skillContext,
}: {
  candidateId: string;
  evaluationSource: "RUBRIC_DRAFT";
  evaluationConfigVersion: string;
  overallFit: number;
  segment: EvaluationSegment;
  evidenceConfidence: EvidenceConfidence;
  technical: ScoreResult;
  skillConsistency: ScoreResult;
  github: ScoreResult;
  motivation: ScoreResult;
  workStyle: ScoreResult;
  ownership: OwnershipScoreResult;
  miniVerification: MiniVerificationRecommendation;
  rawOverallFit: number;
  overallCaps: string[];
  evidenceConfidenceReason: string;
  technicalEvidenceQuality: TechnicalScenarioEvidenceQuality;
  skillContext?: RubricDebugJson["skillContext"];
}): RubricDebugJson {
  const capsApplied = unique([
    ...overallCaps,
    ...(technical.caps ?? []),
    ...(skillConsistency.caps ?? []),
    ...(github.caps ?? []),
    ...(motivation.caps ?? []),
    ...(workStyle.caps ?? []),
    ...(ownership.caps ?? []),
  ]);
  const weightedCalculation = {
    technicalScenario: weightedLine(
      technical.score,
      WEIGHTS.technicalScenarioScore
    ),
    skillConsistency: weightedLine(
      skillConsistency.score,
      WEIGHTS.skillConsistencyScore
    ),
    githubEvidence: weightedLine(github.score, WEIGHTS.githubEvidenceScore),
    motivation: weightedLine(motivation.score, WEIGHTS.motivationScore),
    workStyle: weightedLine(workStyle.score, WEIGHTS.workStyleScore),
    ownership: { score: ownership.score, weight: 0, contribution: 0 },
    rawTotal: rawOverallFit,
    total: overallFit,
  };
  const ownershipTechnicalContext = ownershipTechnicalAlignmentContext({
    technicalScore: technical.score,
    ownership,
  });

  return {
    candidateId,
    evaluationSource,
    evaluationConfigVersion,
    overallFit,
    segment,
    evidenceConfidence,
    technicalScenarioMissing: technicalEvidenceQuality.missing,
    technicalScenarioInvalid: technicalEvidenceQuality.invalid,
    technicalScenarioEvidenceLength: technicalEvidenceQuality.length,
    missingEvidencePenaltyApplied:
      technicalEvidenceQuality.missing || technicalEvidenceQuality.invalid,
    ownershipFollowupPresent: ownership.status === "measured",
    ownershipScore: ownership.score,
    ownershipSignals: ownership.hits,
    ownershipRisks: ownership.misses,
    aiUsageDeclared: aiUsageDebugFlag(ownership.aiUsageExplanation),
    ownershipMissingPenaltyApplied: ownership.status === "not_measured",
    ownershipConfidence: ownership.confidence,
    ownershipConfidenceReason: ownershipConfidenceReason(ownership),
    ownershipTechnicalAlignment:
      ownershipTechnicalContext.ownershipTechnicalAlignment,
    ownershipTechnicalAlignmentReason:
      ownershipTechnicalContext.ownershipTechnicalAlignmentReason,
    ownershipCanBoostOverall: ownershipTechnicalContext.ownershipCanBoostOverall,
    ownershipBoostApplied: ownershipTechnicalContext.ownershipBoostApplied,
    ownershipVerificationWarning:
      ownershipTechnicalContext.ownershipVerificationWarning,
    technicalOwnershipInconsistencyDetected:
      ownershipTechnicalContext.technicalOwnershipInconsistencyDetected,
    scoreBreakdown: {
      technicalScenario: debugSection(technical),
      skillConsistency: debugSection(skillConsistency),
      githubEvidence: debugSection(github),
      motivation: debugSection(motivation),
      workStyle: debugSection(workStyle),
      ownership: ownershipDebugSection(ownership),
    },
    capsApplied,
    weightedCalculation,
    evidenceConfidenceReason,
    skillContext,
    detectedSignals: {
      strongSignals: unique([
        ...technical.hits,
        ...skillConsistency.hits,
        ...github.hits,
        ...motivation.hits,
        ...workStyle.hits,
        ...ownership.hits,
      ]),
      weakSignals: unique([
        ...(technical.caps ?? []),
        ...(skillConsistency.caps ?? []),
        ...(github.caps ?? []),
        ...(motivation.caps ?? []),
        ...(workStyle.caps ?? []),
        ...(ownership.caps ?? []),
      ]),
      missingSignals: unique([
        ...technical.misses,
        ...skillConsistency.misses,
        ...github.misses,
        ...motivation.misses,
        ...workStyle.misses,
        ...ownership.misses,
      ]),
    },
    miniVerification: {
      miniVerificationRequired: miniVerification.required,
      miniVerificationPriority: miniVerification.priority,
      miniVerificationReason: miniVerification.reason,
      miniVerificationQuestions: miniVerification.questions,
      triggeredRules: miniVerification.triggeredRules,
      verificationType: miniVerification.verificationType,
      verificationLabel: miniVerification.verificationLabel,
      verificationReasonCategory: miniVerification.verificationReasonCategory,
      isStandardTopCandidateReview:
        miniVerification.isStandardTopCandidateReview,
      isRiskBasedVerification: miniVerification.isRiskBasedVerification,
    },
  };
}

function logDraftDebug(debugJson: RubricDebugJson) {
  if (process.env.NODE_ENV !== "development") return;

  console.info("[neda:draft-engine]", {
    ...debugJson,
    verificationAssumptions: {
      githubRepositoryAnalyzed: GITHUB_REPOSITORY_ANALYZED,
      ownershipFollowUpCollected:
        (debugJson.scoreBreakdown.ownership as { status?: string }).status ===
        "measured",
    },
  });
}

function debugSection(result: ScoreResult) {
  return {
    score: result.score,
    breakdown: Object.fromEntries(
      Object.entries(result.breakdown ?? {}).map(([key, score]) => [
        key,
        {
          score,
          max: result.maxBreakdown?.[key] ?? 100,
          notes: notesForBreakdownKey(result, key),
        },
      ])
    ),
    notes: [...result.hits, ...result.misses, ...(result.caps ?? [])],
  };
}

function ownershipDebugSection(result: OwnershipScoreResult) {
  return {
    score: result.score,
    status: result.status,
    confidence: result.confidence,
    summary: result.summary,
    breakdown: Object.fromEntries(
      Object.entries(result.breakdown ?? {}).map(([key, score]) => [
        key,
        {
          score,
          max: result.maxBreakdown?.[key] ?? 100,
          notes: notesForBreakdownKey(result as ScoreResult, key),
        },
      ])
    ),
    notes: [...result.hits, ...result.misses, ...(result.caps ?? [])],
  };
}

function ownershipConfidenceReason(ownership: OwnershipScoreResult) {
  if (ownership.status === "not_measured") {
    return "Follow-up/çözümü sahiplenme henüz ölçülmedi.";
  }
  if ((ownership.score ?? 0) < 40) {
    return "Çözümü sahiplenme sinyali zayıf; adayın cevabı teknik görüşmede kendi cümleleriyle açıklaması istenmeli.";
  }
  if ((ownership.score ?? 0) >= 75) {
    return "Follow-up cevapları güçlü; aday teknik kararlarını gerekçelendirebiliyor.";
  }
  return "Follow-up cevapları kısmi sahiplenme sinyali veriyor.";
}

function ownershipSummaryForReport(
  ownership: OwnershipScoreResult,
  technicalScore: number
) {
  if (hasTechnicalOwnershipInconsistency(technicalScore, ownership)) {
    return "İlk teknik senaryo cevabı yüzeysel kaldı; follow-up cevapları daha güçlü teknik düşünme sinyali veriyor. Bu derinlik farkı teknik görüşmede doğrulanmalıdır.";
  }

  return ownership.summary;
}

function hasTechnicalOwnershipInconsistency(
  technicalScore: number,
  ownership: OwnershipScoreResult
) {
  return (
    technicalScore < 60 &&
    ownership.status === "measured" &&
    (ownership.score ?? 0) >= 65
  );
}

function ownershipTechnicalAlignmentContext({
  technicalScore,
  ownership,
}: {
  technicalScore: number;
  ownership: OwnershipScoreResult;
}): {
  ownershipTechnicalAlignment: OwnershipTechnicalAlignment;
  ownershipTechnicalAlignmentReason: string;
  ownershipCanBoostOverall: boolean;
  ownershipBoostApplied: number;
  ownershipVerificationWarning: string;
  technicalOwnershipInconsistencyDetected: boolean;
} {
  if (ownership.status === "not_measured") {
    return {
      ownershipTechnicalAlignment: "not_measured",
      ownershipTechnicalAlignmentReason:
        "Follow-up/çözümü sahiplenme henüz ölçülmedi.",
      ownershipCanBoostOverall: false,
      ownershipBoostApplied: 0,
      ownershipVerificationWarning:
        "Follow-up/çözümü sahiplenme henüz ölçülmediği için doğrulama önerilir.",
      technicalOwnershipInconsistencyDetected: false,
    };
  }

  const ownershipScore = ownership.score ?? 0;
  const technicalOwnershipInconsistencyDetected =
    hasTechnicalOwnershipInconsistency(technicalScore, ownership);

  if (technicalOwnershipInconsistencyDetected) {
    return {
      ownershipTechnicalAlignment: "mismatch",
      ownershipTechnicalAlignmentReason:
        "İlk teknik cevap sınırlı kalırken follow-up cevapları daha güçlü teknik sahiplenme sinyali veriyor.",
      ownershipCanBoostOverall: false,
      ownershipBoostApplied: 0,
      ownershipVerificationWarning:
        "İlk teknik cevap ile follow-up arasında derinlik farkı var; doğrulanmalı.",
      technicalOwnershipInconsistencyDetected,
    };
  }

  if (technicalScore >= 70 && ownershipScore >= 75) {
    return {
      ownershipTechnicalAlignment: "aligned",
      ownershipTechnicalAlignmentReason:
        "Teknik senaryo cevabı ve follow-up cevapları birbirini destekleyen güçlü sahiplenme sinyali veriyor.",
      ownershipCanBoostOverall: true,
      ownershipBoostApplied: 0,
      ownershipVerificationWarning:
        "Follow-up cevapları olumlu; yine de GitHub ve üretim örnekleriyle doğrulama yapılmalı.",
      technicalOwnershipInconsistencyDetected,
    };
  }

  if (technicalScore >= 70 && ownershipScore < 45) {
    return {
      ownershipTechnicalAlignment: "mismatch",
      ownershipTechnicalAlignmentReason:
        "Teknik senaryo cevabı güçlü görünse de follow-up cevapları çözümü sahiplenme tarafında zayıf kalıyor.",
      ownershipCanBoostOverall: false,
      ownershipBoostApplied: 0,
      ownershipVerificationWarning:
        "Teknik cevap güçlü; çözümü kendi cümleleriyle açıklama seviyesi doğrulanmalı.",
      technicalOwnershipInconsistencyDetected,
    };
  }

  return {
    ownershipTechnicalAlignment: "partial",
    ownershipTechnicalAlignmentReason:
      "Teknik senaryo cevabı ile follow-up cevapları arasında kısmi uyum var; görüşmede örnek üzerinden açılmalı.",
    ownershipCanBoostOverall: false,
    ownershipBoostApplied: 0,
    ownershipVerificationWarning:
      "Çözümü sahiplenme sinyali görüşmede adayın kendi açıklamasıyla doğrulanmalı.",
    technicalOwnershipInconsistencyDetected,
  };
}

function notesForBreakdownKey(result: ScoreResult, key: string) {
  const noteGroups: Record<string, string[]> = {
    problemAnalysis: ["problem", "filtre", "liste", "state/filter", "async", "TypeScript/data"],
    debuggingApproach: ["debug", "reproduce", "Network", "state/component", "root", "trial/error"],
    proposedSolution: ["çözüm", "query state", "dependency", "loading/error", "stale", "sürdürülebilir"],
    codeSnippet: ["kod", "dependency array", "filter/search/category", "TypeScript type", "okunabilir"],
    technicalCommunication: ["anlatım", "terminoloji", "neden-sonuç", "keyword"],
    roleSkillAlignment: ["role-critical", "kritik", "seçili yetenek"],
    evidenceSupport: ["kanıt", "destekleniyor", "cevap"],
    roleCriticalSkillsPresent: ["role-critical", "kritik", "eksik"],
    noOverclaim: ["overclaim", "unrelated", "ilgisiz"],
    validRepoLink: ["GitHub", "repo", "link"],
    roleRelevance: ["rol", "frontend", "project", "todo"],
    candidateContributionClarity: ["katkı", "contribution"],
    technicalDepth: ["teknik derinlik", "React", "TypeScript", "API", "state"],
    readmeOrProjectExplanation: ["README", "açıklama", "project note"],
    testQualitySignal: ["test", "quality", "kalite"],
    roleSpecificMotivation: ["motivasyon", "role-specific"],
    concreteExperience: ["somut", "experience", "örnek"],
    productFrontendConnection: ["ürün", "frontend", "user"],
    professionalClarity: ["profesyonel", "net", "clarity"],
    clarifiesAmbiguity: ["belirsizlik", "soru", "clarify"],
    systematicDebugging: ["debug", "sistematik"],
    codeReviewMaintainability: ["review", "maintainability", "sürdürülebilir"],
    controlledLearningApproach: ["öğrenme", "learning"],
    speedQualityBalance: ["hız", "kalite", "quality"],
    durableAsyncUiProblemSolving: ["async", "stale", "race", "durable"],
    criticalDecision: ["kritik", "karar", "frontend", "state"],
    productionRiskAwareness: ["production", "zayıf", "edge case", "stale", "race"],
    reproductionPlan: ["reproduce", "tekrar", "Network", "DevTools"],
    ownershipClarity: ["sahiplen", "gerekçe", "çünkü", "neden"],
  };
  const keyTerms = noteGroups[key] ?? key.split(/(?=[A-Z])|_/);
  return [...result.hits, ...result.misses, ...(result.caps ?? [])].filter(
    (note) => {
      const n = normalizeText(note);
      return keyTerms.some((term) => n.includes(normalizeText(term)));
    }
  );
}

function weightedLine(score: number, weight: number) {
  return {
    score,
    weight,
    contribution: Number((score * weight).toFixed(2)),
  };
}

function applyEvidenceCaps(
  score: number,
  caps: string[] = []
) {
  if (!GITHUB_REPOSITORY_ANALYZED) {
    if (score > 88) caps.push("partial_verification_gap_overall_cap_88");
    return Math.min(score, 88);
  }
  return score;
}

function segmentForScore(score: number): EvaluationSegment {
  if (score >= 80) return "A";
  if (score >= 65) return "B";
  if (score >= 45) return "C";
  return "D";
}

function hasInsufficientTechnicalEvidence(result: ScoreResult) {
  return (
    result.caps?.includes("missing_evidence_penalty_applied") ||
    result.misses.includes(
      "Teknik senaryo cevabı yetersiz veya değerlendirilebilir kanıt içermiyor."
    )
  );
}

function technicalScenarioEvidenceQuality(
  candidate: CandidateApplication
): TechnicalScenarioEvidenceQuality {
  const requiredAnswers = [
    candidate.scenario.problemAnalysis,
    candidate.scenario.debuggingApproach,
    candidate.scenario.proposedSolution,
  ].map((value) => value.trim());
  const codeAnswer = candidate.scenario.codeSnippet?.trim() ?? "";
  const normalizedText = normalizeText(
    [...requiredAnswers, codeAnswer].join(" ")
  )
    .replace(/\s+/g, " ")
    .trim();
  const evidenceLength = normalizedText.length;
  const requiredEvidenceLength = requiredAnswers.join(" ").replace(/\s+/g, " ").trim().length;

  if (requiredAnswers.every((answer) => answer.length === 0)) {
    return {
      missing: true,
      invalid: false,
      length: evidenceLength,
      reason: "Teknik senaryo alanları boş bırakılmış.",
    };
  }

  if (looksLikeMeaninglessTechnicalScenario(normalizedText)) {
    return {
      missing: false,
      invalid: true,
      length: evidenceLength,
      reason: "Teknik senaryo cevabı anlamlı teknik kanıt içermiyor.",
    };
  }

  if (requiredEvidenceLength < 30) {
    return {
      missing: true,
      invalid: false,
      length: evidenceLength,
      reason: "Teknik senaryo cevabı değerlendirme için çok kısa.",
    };
  }

  return {
    missing: false,
    invalid: false,
    length: evidenceLength,
  };
}

function looksLikeMeaninglessTechnicalScenario(text: string) {
  if (!text) return true;

  if (
    matchesAny(text, [
      /\basdf+\b/i,
      /\bqwer+\b/i,
      /\bbilmiyorum\b/i,
      /\bbilmi?yorum\b/i,
      /\bçok iyi yaparım\b/i,
      /\bcok iyi yaparim\b/i,
      /\bchatgpt çözer\b/i,
      /\bchatgpt cozer\b/i,
      /\bchatgpt yapar\b/i,
      /\bai çözer\b/i,
      /\byapay zeka çözer\b/i,
    ])
  ) {
    return true;
  }

  const words = text.match(/[\p{L}\p{N}_]+/gu) ?? [];
  const uniqueWords = new Set(words);
  const repeatedWords =
    words.length >= 8 && uniqueWords.size / Math.max(words.length, 1) <= 0.25;
  if (repeatedWords) return true;

  const hasTechnicalTerms = matchesAny(text, [
    "state",
    "usestate",
    "useeffect",
    "api",
    "request",
    "response",
    "network",
    "loading",
    "error",
    "filter",
    "filtre",
    "kategori",
    "category",
    "param",
    "query",
    "debug",
    "console",
    "typescript",
    "type",
    "interface",
    "abortcontroller",
    "react query",
    "race",
    "stale",
    "eski veri",
  ]);

  return text.length < 120 && !hasTechnicalTerms;
}

function understandsReportedIssue(text: string) {
  return matchesAny(text, ["filtre", "filter", "kategori", "category"]) &&
    matchesAny(text, ["liste", "ürün", "product", "loading", "eski veri", "yanlış"]);
}

function hasStateFilterRelationship(text: string) {
  return matchesAny(text, ["state", "useState", "query state"]) &&
    matchesAny(text, ["filter", "filtre", "category", "kategori", "search", "arama"]);
}

function hasApiRequestResponse(text: string) {
  return matchesAny(text, ["api", "request", "istek", "fetch", "endpoint"]) &&
    matchesAny(text, ["response", "cevap", "veri", "status", "params", "parametre"]);
}

function hasDeepAsyncReasoning(text: string) {
  return matchesAny(text, [
    "race condition",
    "stale",
    "eski request",
    "eski istek",
    "önceki istek",
    "request ordering",
    "sıralama",
    "timing",
    "arka arkaya",
    "hızlı seçim",
    "AbortController",
    "request id",
    "react query",
    "query key",
    "cancel",
    "abort",
    // Paraphrase coverage: aynı kavramı keyword olmadan düz Türkçeyle anlatan
    // adayları da yakala. Co-occurrence regex'leri (iki kavram bir arada)
    // keyword yığını yapan gaming cevaplarına kıyasla anlamı zorunlu kılar.
    /(ge[çc] (gelen|d[öo]nen|gelir|d[öo]ner|gel))[^.]{0,50}(cevab|yan[ıi]t|veri|response|istek|sorgu)/i,
    /(eski|[öo]nceki) (cevab|yan[ıi]t|veri|response)[^.]{0,40}(ez|[üu]zerine yaz|g[öo]steril|bozab)/i,
    /(d[öo]n[üu][şs]|geli[şs]|yan[ıi]t|cevap|istek) s[ıi]ras[ıi]/i,
    /(istek|sorgu|cevap|yan[ıi]t)[^.]{0,25}s[ıi]ra[^.]{0,25}(tutm|uyu[şs]m|kar[ıi][şs])/i,
  ]);
}

function hasTypeScriptDataShapeEvidence(text: string) {
  return matchesAny(text, [
    "typescript",
    "type ",
    "interface",
    "response type",
    "data shape",
    "veri tipi",
    "tip",
    "schema",
  ]);
}

function hasSystematicReproduction(text: string) {
  return matchesAny(text, ["reproduce", "tekrar üret", "yeniden üret", "adım adım"]) ||
    (matchesAny(text, ["farklı", "arka arkaya", "hızlı"]) &&
      matchesAny(text, ["kategori", "filter", "filtre", "arama", "search"]));
}

function hasNetworkApiDebug(text: string) {
  return matchesAny(text, ["network", "api", "request", "response", "status", "payload", "params"]);
}

function hasStateDebug(text: string) {
  return matchesAny(text, ["state", "react devtools", "component state", "props", "setState"]);
}

function hasRootCauseProcess(text: string) {
  return matchesAny(text, [
    "kök neden",
    "root cause",
    "izole",
    "varsayım",
    "hipotez",
    "adım adım",
    "önce",
    "sonra",
    "karşılaştır",
  ]);
}

function isBasicConsoleDebug(text: string) {
  return matchesAny(text, ["console.log", "console log", "log bas"]) &&
    !hasSystematicReproduction(text) &&
    !hasDeepAsyncReasoning(text) &&
    !hasRootCauseProcess(text);
}

function hasQueryStateModel(text: string) {
  return matchesAny(text, ["query state", "filter state", "tek state", "state modeli"]) ||
    (matchesAny(text, ["filter", "filtre", "category", "kategori", "search", "arama", "page", "sayfa"]) &&
      matchesAny(text, ["state", "model", "params", "URLSearchParams"]));
}

function hasStateTiedRequest(text: string) {
  return matchesAny(text, [
    "dependency",
    "bağımlılık",
    "deps",
    "query key",
    "filter değiş",
    "filtre değiş",
    "state değiş",
    "[filter",
    "[category",
    "[search",
  ]);
}

function hasLoadingErrorHandling(text: string) {
  return matchesAny(text, ["loading", "error", "hata", "try", "catch", "finally"]);
}

function hasStalePrevention(text: string) {
  return matchesAny(text, [
    "AbortController",
    "abort",
    "request id",
    "ignore",
    "cancel",
    "react query",
    "query key",
    "stale",
    "race condition",
  ]);
}

function hasConcreteStalePrevention(text: string) {
  const hasExplicitGuard = matchesAny(text, [
    "AbortController",
    "abort",
    "request id",
    "requestId",
    "ignore flag",
    "isCurrent",
    "cancelled",
    "cancel",
    "takeLatest",
  ]);
  const hasReactQueryStaleHandling = matchesAny(text, [
    "react query",
    "query key",
  ]) && matchesAny(text, [
    "stale",
    "race",
    "eski istek",
    "eski request",
    "geç dönen",
    "geç gelen",
    "cancel",
    "iptal",
  ]);

  // Paraphrase coverage: "yalnızca en son sorgunun cevabını yaz / eski cevabı
  // yok say / her isteğe işaret koy" gibi mekanizmayı düz Türkçeyle anlatan
  // somut çözümleri de geçerli say. Mekanizma tarifi olduğu için gaming'e açık
  // değil (tek keyword değil, fiil + nesne birlikteliği aranıyor).
  const hasParaphrasedGuard =
    /(en son|yaln[ıi]zca son|sadece son|son g[öo]nderdi[ğg]im)[^.]{0,55}(cevab|yan[ıi]t|sorgu|istek)/i.test(
      text
    ) ||
    /(eski|[öo]nceki|ge[çc] (gelen|d[öo]nen))[^.]{0,55}(yok say|dikkate alma|g[öo]sterme|kullanma|at[ıi]l)/i.test(
      text
    ) ||
    /(her|bir)[^.]{0,18}(sorgu|istek)[^.]{0,18}(i[şs]aret|id|numara|tag)/i.test(
      text
    );

  return hasExplicitGuard || hasReactQueryStaleHandling || hasParaphrasedGuard;
}

function hasMaintainableSolution(text: string) {
  return matchesAny(text, [
    "sürdürülebilir",
    "maintainable",
    "hook",
    "ayrı",
    "modüler",
    "tek kaynak",
    "temiz",
    "kalıcı",
  ]);
}

function codeHasFilterParams(code: string) {
  return matchesAny(code, ["URLSearchParams", "category", "kategori", "search", "filter", "params"]);
}

function codeHasFilterDependencies(code: string) {
  return /\[[^\]]*(filter|category|kategori|search|query|page)[^\]]*\]/i.test(code) ||
    matchesAny(code, ["queryKey", "query key"]);
}

function codeHandlesLoadingError(code: string) {
  return matchesAny(code, ["setLoading", "loading"]) &&
    matchesAny(code, ["setError", "catch", "error", "hata"]);
}

function codePreventsStaleRequest(code: string) {
  return matchesAny(code, ["AbortController", "signal", "abort", "requestId", "ignore", "cancelled", "isCurrent"]);
}

function hasReadableCode(code: string) {
  const trimmed = code.trim();
  if (trimmed.length < 80) return false;
  return /[\n;]/.test(trimmed) && matchesAny(trimmed, ["const", "function", "useEffect", "return"]);
}

function hasEmptyUseEffectWithoutFilters(code: string) {
  return /useEffect\s*\([\s\S]*?,\s*\[\s*\]\s*\)/.test(code) &&
    !codeHasFilterParams(code) &&
    !codeHasFilterDependencies(code);
}

function hasBasicFrontendAwareness(text: string) {
  return matchesAny(text, ["state", "loading"]) &&
    matchesAny(text, ["api", "fetch", "request", "veri"]) &&
    matchesAny(text, ["useEffect", "console.log", "kontrol"]);
}

function hasClearExplanation(...parts: string[]) {
  return parts.every((part) => part.trim().length >= 80);
}

function hasCorrectTechnicalTerminology(text: string) {
  const terms = [
    "state",
    "api",
    "request",
    "response",
    "dependency",
    "loading",
    "error",
    "filter",
    "race",
    "stale",
    "type",
  ];
  return terms.filter((term) => normalizeText(text).includes(term)).length >= 4;
}

function hasCauseEffectReasoning(text: string) {
  return matchesAny(text, ["çünkü", "bu yüzden", "neden", "sebep", "dolayısıyla", "kaynaklan", "için"]) &&
    matchesAny(text, ["yanlış", "eski veri", "loading", "güncellen", "race", "stale"]);
}

function hasExceptionalTechnicalCommunication(text: string) {
  return hasCauseEffectReasoning(text) &&
    hasDeepAsyncReasoning(text) &&
    matchesAny(text, [
      "trade-off",
      "tradeoff",
      "avantaj",
      "dezavantaj",
      "alternatif",
      "karar",
      "öncelik",
      "üretim",
      "production",
    ]) &&
    text.trim().length >= 700;
}

function avoidsShallowKeywordStuffing(text: string) {
  const normalized = normalizeText(text);
  const shallowPhrases = ["console.log ile kontrol", "api'den veri geliyor mu", "state güncelleniyor mu", "loading true/false"];
  const shallowPhraseCount = shallowPhrases.filter((phrase) => normalized.includes(phrase)).length;
  return text.trim().length >= 450 && shallowPhraseCount <= 1 && hasCauseEffectReasoning(text);
}

function hasMeaningfulReactEvidence(text: string) {
  return matchesAny(text, ["useEffect", "hook", "component", "props"]) ||
    (matchesAny(text, ["react"]) && matchesAny(text, ["state", "render", "dependency"]));
}

function skillLabel(skill: string) {
  const labels: Record<string, string> = {
    react: "React",
    typescript: "TypeScript",
    "rest api": "REST API",
    state: "State",
  };
  return labels[skill] ?? skill;
}

function normalizeSkillLabel(value: string) {
  const normalized = value
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (normalized === "react" || normalized.includes("react")) return "react";
  if (
    normalized === "typescript" ||
    normalized === "type script" ||
    normalized === "ts"
  ) {
    return "typescript";
  }
  if (
    normalized === "rest api" ||
    normalized === "rest" ||
    normalized === "api" ||
    /\brest\b/.test(normalized) ||
    /\bapi\b/.test(normalized)
  ) {
    return "rest api";
  }
  if (
    normalized === "state" ||
    normalized.includes("state") ||
    normalized.includes("durum")
  ) {
    return "state";
  }
  if (normalized.includes("javascript") || normalized === "js") {
    return "javascript";
  }
  if (normalized.includes("html")) return "html";
  if (normalized.includes("css")) return "css";

  return normalized;
}

function isBasicGithubProject(text: string) {
  return matchesAny(text, ["todo", "to-do", "to do", "basic", "basit", "learning", "öğrenme", "tutorial"]);
}

function isGenericGrowthMotivation(text: string) {
  return matchesAny(text, [
    "kendimi geliştirmek",
    "öğrenmek istiyorum",
    "tecrübe kazanmak",
    "kariyerime başlamak",
  ]) && !matchesAny(text, ["ürün", "kullanıcı", "user problem", "somut", "proje örneği"]);
}

function hasClearSentenceStructure(text: string) {
  return text.split(/[.!?\n]+/).filter((sentence) => sentence.trim().length > 20).length >= 2;
}

function scoreScale(value: number, max: number, direction: "left" | "right") {
  const normalized = direction === "right" ? (value - 1) / 4 : (5 - value) / 4;
  return clampScore(normalized * max);
}

function scoreSignals(text: string, signals: Signal[], baseScore = 0): ScoreResult {
  const hits: string[] = [];
  const misses: string[] = [];
  let score = baseScore;

  for (const signal of signals) {
    const matched = signal.points > 0 && matchesAny(text, signal.patterns);
    if (matched || (signal.points > 0 && signal.patterns.length === 0)) {
      score += signal.points;
      hits.push(signal.label);
    } else if (signal.patterns.length > 0) {
      misses.push(signal.label);
    }
  }

  return { score: clampScore(score), hits, misses };
}

function capResult(result: ScoreResult, maxScore: number): ScoreResult {
  return {
    ...result,
    score: Math.min(result.score, maxScore),
  };
}

function matchesAny(text: string, patterns: KeywordPattern[]) {
  const normalized = normalizeText(text);
  return patterns.some((pattern) => {
    if (pattern instanceof RegExp) return pattern.test(text);
    return normalized.includes(normalizeText(pattern));
  });
}

function hasUsefulCode(code: string) {
  if (code.trim().length < 80) return false;
  return matchesAny(code, ["useEffect", "useState", "fetch", "type ", "interface"]);
}

function hasAdvancedTypeScriptEvidence(text: string) {
  return matchesAny(text, [
    "generic",
    "generics",
    "discriminated union",
    "union type",
    "zod",
    "schema",
    "validation",
    "unknown",
    "error type",
    "api type",
    "response model",
    "Result<",
  ]);
}

function scenarioEvidenceText(candidate: CandidateApplication) {
  return [
    candidate.scenario.problemAnalysis,
    candidate.scenario.debuggingApproach,
    candidate.scenario.proposedSolution,
    candidate.scenario.codeSnippet ?? "",
  ].join("\n");
}

function normalizeText(value: string) {
  return value.toLocaleLowerCase("tr-TR");
}

function isInsufficientMotivationEvidence(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return true;
  const normalized = normalizeText(trimmed).replace(/\s+/g, " ").trim();
  const compact = normalized.replace(/\s/g, "");
  const words = normalized
    .split(/\s+/)
    .filter((word) => /[a-zçğıöşü]/i.test(word));
  const uniqueChars = new Set(compact.split(""));
  return (
    /^(?:as+d+)+a*$|^asdf\w*$|^qwerty\w*$|^(?:test|deneme|bilmiyorum|yok|hayır|hayir|no|-|n\/?a)$/i.test(
      compact
    ) ||
    trimmed.length < 12 ||
    uniqueChars.size < 5 ||
    words.length < 3
  );
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function blend(values: number[], weights: number[]) {
  return values.reduce((sum, value, index) => sum + value * weights[index], 0);
}

function confidenceFromScore(score: number): EvidenceConfidence {
  if (score >= 80) return "HIGH";
  if (score >= 55) return "MEDIUM";
  return "LOW";
}

function joinSignals(signals: string[]) {
  if (!signals.length) return "sınırlı açık sinyal";
  return signals.slice(0, 3).join(", ");
}

function nonEmptyOrFallback(values: string[], fallback: string[]) {
  return values.filter(Boolean).length ? values.filter(Boolean) : fallback;
}

function unique(values: string[]) {
  return Array.from(new Set(values));
}
