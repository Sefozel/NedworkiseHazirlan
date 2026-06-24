import { SKILL_AREAS } from "@/data/mock/skill-areas";
import type {
  CandidateApplication,
  Evaluation,
  EvaluationSegment,
  EvidenceConfidence,
  SkillArea,
  SkillAreaEvaluation,
} from "@/types";
import type {
  DraftEvaluationOptions,
  DraftEvaluationResult,
  RubricDebugJson,
} from "@/lib/evaluation/draft-engine";
import {
  calibrateSeniorShortAnswers,
  isAiTransparencyAnswer,
  type SeniorShortAnswerCalibration,
} from "@/lib/evaluation/senior-short-answer-calibration";
import { parseAiUsageDeclaration } from "@/lib/evaluation/ai-usage";
import {
  applyEnglishScoreToOverall,
  evaluateEnglishRoleFit,
  normalizeEnglishRoleFitConfig,
  type EnglishRoleFitConfig,
  type EnglishRoleFitEvaluation,
} from "@/lib/english-role-fit";

const CONFIG_VERSION = "senior-review-simulation-v1";

type SeniorContext = {
  scenarioMode: "SENIOR_REVIEW_SIMULATION";
  packageId?: string;
  jobAnalysisId?: string;
  companyName: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  sector: string;
  scenarioTitle: string;
  scenarioType: string;
  rubricProfile: string;
  testedSkills: string[];
  measuredSkillAreas: string[];
  knownIssues: string[];
  englishRoleFit: EnglishRoleFitConfig;
};

type DimensionScore = {
  score: number;
  max: number;
  hits: string[];
  misses: string[];
  scoreBeforeCap?: number;
  capReason?:
    | "low_evidence_short_answer_required_followup"
    | "LONG_GENERIC_LOW_EVIDENCE_CAP"
    | "LONG_GENERIC_EVIDENCE_CAP"
    | "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP";
  scoreAdjustedBecauseOfMiss?: boolean;
};

type SeniorDimensionKey =
  | "problemFraming"
  | "technicalDiagnosis"
  | "architectureTradeoff"
  | "productionRiskReliability"
  | "reviewFeedbackQuality"
  | "teamEnablementStandards"
  | "communicationClarity";

type SeniorScore = {
  score: number;
  dimensions: Record<SeniorDimensionKey, DimensionScore>;
  signals: string[];
  risks: string[];
  shortAnswerCalibration: SeniorShortAnswerCalibration;
  capsApplied: SeniorScoreCap[];
  longGenericCapApplied: boolean;
  longGenericCapSeverity?: "severe" | "moderate";
  weakMixedGenericCapApplied: boolean;
};

type SeniorScoreCap = {
  category: SeniorDimensionKey | "overallFit";
  originalScore: number;
  cappedScore: number;
  maxAllowed: number;
  reason:
    | "low_evidence_short_answer_required_followup"
    | "LONG_GENERIC_LOW_EVIDENCE_CAP"
    | "LONG_GENERIC_EVIDENCE_CAP"
    | "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP";
};

const TOPIC_PATTERNS = {
  framing: [
    /semptom|kök neden|root cause|kaynak|source of truth|öncelik|doğrulama sırası|etki|impact|müşteri|kullanıcı|operasyon/i,
  ],
  diagnosis: [
    /log|request|response|api|state|veri model|database|db|cache|stale|event|servis/i,
  ],
  architecture: [
    /trade.?off|alternatif|kalıcı|durable|source of truth|contract|state machine|tasarım|mimari|maliyet|risk kıyas|quick fix|hızlı fix/i,
  ],
  production: [
    /production|canlı|rollback|rollout|monitor|observability|audit|correlation|idempot|retry|race|consistency|tutarlılık|failure|reconciliation|metric|alarm|incident/i,
  ],
  feedback: [
    /feedback|geri bildirim|code review|junior|mid|öğret|mentor|yapıcı|somut|öneririm|anlatırım/i,
  ],
  team: [
    /standard|guardrail|checklist|test standard|lint|pattern|doküman|playbook|ekip|takım|learning|pr checklist|review checklist/i,
  ],
  clarity: [
    /çünkü|bu yüzden|önce|sonra|kanıt|doğrula|ölç|risk|karar|neden/i,
  ],
};

export function isSeniorReviewApplication(candidate: CandidateApplication) {
  return candidate.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION";
}

export function createSeniorReviewDraftEvaluationWithDebug(
  candidate: CandidateApplication,
  _options: DraftEvaluationOptions = {}
): DraftEvaluationResult {
  const context = buildSeniorContext(candidate);
  const shortAnswerCalibration = calibrateSeniorShortAnswers({
    answers: seniorCalibrationAnswers(candidate),
    scenarioMode: context.scenarioMode,
    roleFamily: context.roleFamily,
    sector: context.sector,
    seniority: context.seniority,
    rubricProfile: context.rubricProfile,
    seniorReviewCaseJson: candidate.scenarioPackage?.seniorReviewCase,
  });
  const senior = scoreSeniorReview(candidate, context, shortAnswerCalibration);
  const motivation = scoreText(candidate.motivation, [
    /senior|lead|review|ekip|takım|üretim|production|sorumluluk|mentor/i,
  ]);
  const workStyle = scoreWorkStyle(candidate);
  const github = scoreSeniorProjectEvidence(candidate);
  const ownership = scoreLeadershipFollowUp(candidate);

  const rawOverall = clamp(
    Math.round(
      senior.score * 0.58 +
        github.score * 0.1 +
        motivation.score * 0.12 +
        workStyle * 0.1 +
        ownership.score * 0.1
    )
  );
  let overallFit =
    senior.score < 55 && rawOverall > 69
      ? 69
      : senior.score < 40 && rawOverall > 55
        ? 55
        : rawOverall;
  const overallCap = seniorOverallCap(rawOverall, overallFit, senior);
  overallFit = overallCap.cappedScore;
  const englishEvaluationBase = evaluateEnglishRoleFit({
    config: context.englishRoleFit,
    questionSet: candidate.englishQuestionSet ?? [],
    answers: candidate.englishAnswers ?? [],
    roleFamily: context.roleFamily,
    technicalContextText: [
      context.scenarioTitle,
      context.scenarioType,
      context.knownIssues.join(" "),
      seniorReviewEvaluationText(candidate),
    ].join(" "),
  });
  const englishOverall = applyEnglishScoreToOverall({
    baseOverallFit: overallFit,
    englishEvaluation: englishEvaluationBase,
  });
  const englishEvaluation: EnglishRoleFitEvaluation = {
    ...englishEvaluationBase,
    weightedContribution: englishOverall.contribution,
  };
  overallFit = englishOverall.overallFit;
  const segment = segmentForScore(overallFit);
  const evidenceConfidence = evidenceConfidenceFor(senior.score, ownership.score);
  const verification = buildSeniorVerification(senior, evidenceConfidence);
  const strengths = unique([
    ...calibrationStrengths(shortAnswerCalibration),
    ...senior.signals,
    ...(ownership.score >= 70
      ? ["Feedback ve liderlik sahiplenmesi tarafında anlamlı sinyal veriyor."]
      : []),
  ]).slice(0, 5);
  const risks = unique([
    ...calibrationRisks(shortAnswerCalibration),
    ...senior.risks,
    "GitHub/proje katkısı otomatik doğrulanmadığı için senior sinyaller teknik görüşmede teyit edilmelidir.",
  ]).slice(0, 5);
  const interviewQuestions = seniorInterviewTopics(senior.score);
  const skillAreaScores = buildSeniorSkillAreaScores(senior, context);
  const debugJson = buildSeniorDebugJson({
    candidate,
    context,
    senior,
    github,
    motivationScore: motivation.score,
    workStyle,
    ownership,
    overallFit,
    segment,
    evidenceConfidence,
    verification,
    overallCap: overallCap.cap,
    englishEvaluation,
    englishOverallWeight: englishOverall.weight,
  });

  const evaluation: Evaluation = {
    segment,
    overallFit,
    evidenceConfidence,
    summary: buildSummary(context, senior, overallFit),
    strengths,
    risks,
    interviewQuestions,
    skillAreaScores,
    nedaCandidateCommentShort: buildShortComment(context, senior),
    nedaCandidateCommentDetailed: buildDetailedComment(context, senior, evidenceConfidence),
    targetRoleLevel: context.jobTitle || "Senior",
    estimatedCandidateLevel:
      senior.score >= 76 ? "Senior sinyali güçlü" : "Senior sinyali doğrulanmalı",
    levelFit:
      senior.score >= 76
        ? "MATCH"
        : senior.score >= 61
          ? "NEEDS_VERIFICATION"
          : "PARTIAL_MATCH",
    seniorityExplanation:
      "Bu değerlendirme küçük bir task çözümünden çok teknik liderlik/review simülasyonu üzerinden senior sinyali okur.",
    seniorityInterviewCheckpoints: interviewQuestions,
    scoreBreakdown: {
      technicalScenarioScore: senior.score,
      skillConsistencyScore: clamp(Math.round(senior.score * 0.9 + 5)),
      githubEvidenceScore: github.score,
      motivationScore: motivation.score,
      workStyleScore: workStyle,
      ownershipScore: ownership.score,
      englishFitScore: englishEvaluation.enabled
        ? englishEvaluation.score
        : undefined,
    },
    englishEvaluation: englishEvaluation.enabled ? englishEvaluation : undefined,
    ownershipConfidence: ownership.confidence,
    aiUsageDeclared: candidate.technicalFollowUp.aiUsage,
    aiUsageExplanation: candidate.technicalFollowUp.aiUsage,
    ownershipSummary:
      ownership.score >= 70
        ? "Kararı sahiplenme cevapları review kararını açıklama açısından anlamlı; teknik kanıtla birlikte yorumlanmalıdır."
        : "Kararı sahiplenme cevapları teknik görüşmede derinleştirilmeli.",
    showAiUsageToCompany: false,
    miniVerificationRequired: verification.required,
    miniVerificationPriority: verification.priority,
    miniVerificationReason: verification.reason,
    miniVerificationQuestions: verification.questions,
    miniVerificationStatus: "NOT_INVITED",
    miniVerificationResult: "NOT_ASSESSED",
    evaluationSource: "RUBRIC_DRAFT",
    evaluationConfigVersion: CONFIG_VERSION,
    assessmentPromptVersion: "senior-review-simulation-v1",
    reportPromptVersion: "senior-review-report-v1",
    modelName: "deterministic-local",
  };

  return { evaluation, debugJson: debugJson as unknown as RubricDebugJson };
}

function seniorOverallCap(
  originalRawOverall: number,
  currentOverallFit: number,
  senior: SeniorScore
) {
  if (!senior.longGenericCapApplied && !senior.weakMixedGenericCapApplied) {
    return { cappedScore: currentOverallFit, cap: null };
  }
  const maxAllowed = senior.weakMixedGenericCapApplied
    ? 60
    : senior.longGenericCapSeverity === "severe"
      ? 60
      : 65;
  const cappedScore = Math.min(currentOverallFit, maxAllowed);
  return {
    cappedScore,
    cap:
      currentOverallFit > maxAllowed
        ? {
            category: "overallFit" as const,
            originalScore: originalRawOverall,
            cappedScore,
            maxAllowed,
            reason:
              senior.weakMixedGenericCapApplied
                ? ("WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP" as const)
                : senior.longGenericCapSeverity === "severe"
                ? ("LONG_GENERIC_LOW_EVIDENCE_CAP" as const)
                : ("LONG_GENERIC_EVIDENCE_CAP" as const),
          }
        : null,
  };
}

function buildSeniorContext(candidate: CandidateApplication): SeniorContext {
  const pack = candidate.scenarioPackage;
  return {
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    packageId: candidate.scenarioPackageId ?? pack?.id,
    jobAnalysisId: candidate.jobAnalysisId ?? pack?.jobAnalysis?.id,
    companyName: pack?.jobAnalysis?.companyName ?? "Firma",
    jobTitle: pack?.jobAnalysis?.jobTitle ?? "Senior rol",
    roleFamily: pack?.jobAnalysis?.roleFamily ?? "Technical",
    seniority: pack?.jobAnalysis?.seniority ?? "Senior",
    sector: pack?.jobAnalysis?.sector ?? "",
    scenarioTitle: pack?.title ?? "Senior review simulation",
    scenarioType: pack?.scenarioType ?? "Senior Teknik Liderlik Simülasyonu",
    rubricProfile: pack?.rubricProfile ?? "senior-review-simulation-v1",
    testedSkills: pack?.testedSkills ?? candidate.selectedSkills,
    measuredSkillAreas: pack?.measuredSkillAreas ?? [],
    knownIssues: pack?.seniorReviewCase?.knownIssuesForEvaluator ?? [],
    englishRoleFit: normalizeEnglishRoleFitConfig(pack?.englishRoleFit),
  };
}

function scoreSeniorReview(
  candidate: CandidateApplication,
  context: SeniorContext,
  shortAnswerCalibration: SeniorShortAnswerCalibration
): SeniorScore {
  const answerText = seniorReviewEvaluationText(candidate);
  const roleText = `${context.roleFamily} ${context.rubricProfile}`.toLocaleLowerCase("tr-TR");
  const isBackend = roleText.includes("backend");
  const isFrontend = roleText.includes("frontend");
  const calibrated = applyShortAnswerCalibration(
    {
      problemFraming: dimension({
        text: answerText,
        max: 15,
        patterns: TOPIC_PATTERNS.framing,
        hitLabels: [
          "Yüzey semptom ile kök neden ihtimalini ayırıyor.",
          "Ürün/müşteri/operasyon etkisini çerçeveye katıyor.",
        ],
        missLabel:
          "Kök neden ihtimallerini önceliklendirme ve doğrulama sırası daha net anlatılmalı.",
      }),
      technicalDiagnosis: dimension({
        text: answerText,
        max: 15,
        patterns: [
          ...TOPIC_PATTERNS.diagnosis,
          ...(isBackend
            ? [/source of truth|subscription|abonelik|servis state|event|audit|idempot/i]
            : []),
          ...(isFrontend
            ? [/react query|abort|request id|query key|loading|metric freshness|dashboard/i]
            : []),
        ],
        hitLabels: [
          isBackend
            ? "Servis state, log, API response ve veri modeli ilişkisini inceliyor."
            : isFrontend
              ? "State/request/cache ve dashboard davranışını birlikte inceliyor."
              : "Teknik boşlukları kanıt üzerinden inceliyor.",
        ],
        missLabel:
          "Teknik teşhis var; ancak kanıt toplama sırası ve doğrulama kaynağı daha somutlaştırılmalı.",
      }),
      architectureTradeoff: dimension({
        text: answerText,
        max: 20,
        patterns: TOPIC_PATTERNS.architecture,
        hitLabels: [
          "Hızlı fix ile kalıcı çözüm veya mimari trade-off’u ayırıyor.",
        ],
        missLabel:
          "Hızlı fix ile kalıcı çözüm ayrımı var; ancak alternatiflerin maliyet/risk kıyaslaması sınırlı.",
      }),
      productionRiskReliability: dimension({
        text: answerText,
        max: 15,
        patterns: TOPIC_PATTERNS.production,
        hitLabels: [
          "Production riski, gözlemlenebilirlik ve geri dönüş/rollout ihtiyacını düşünüyor.",
        ],
        missLabel:
          "Rollback, reconciliation veya monitoring metriği daha somutlaştırılmalı.",
      }),
      reviewFeedbackQuality: seniorReviewFeedbackQualityDimension(
        candidate,
        answerText,
        shortAnswerCalibration
      ),
      teamEnablementStandards: dimension({
        text: answerText,
        max: 10,
        patterns: TOPIC_PATTERNS.team,
        hitLabels: [
          "Tekrarlayan hatayı önleyecek ekip standardı veya guardrail öneriyor.",
        ],
        missLabel:
          "Ekip standardı önerisi var; fakat checklist/guardrail uygulaması daha netleştirilmeli.",
      }),
      communicationClarity: dimension({
        text: answerText,
        max: 10,
        patterns: TOPIC_PATTERNS.clarity,
        hitLabels: ["Kararlarını açık, kanıt odaklı ve izlenebilir anlatıyor."],
        missLabel:
          "Yanıt anlaşılır; ancak karar gerekçeleri daha yapılandırılmış sunulmalı.",
      }),
    },
    shortAnswerCalibration
  );
  const dimensions = calibrated.dimensions;
  const calibrationForDebug: SeniorShortAnswerCalibration = {
    ...shortAnswerCalibration,
    scoreCapsApplied:
      calibrated.lowEvidenceCapApplied ||
      calibrated.longGenericCapApplied ||
      calibrated.weakMixedGenericCapApplied,
    scoreCapReason:
      calibrated.weakMixedGenericCapApplied
        ? "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP"
        : calibrated.longGenericCapApplied
        ? calibrated.longGenericCapSeverity === "severe"
          ? "LONG_GENERIC_LOW_EVIDENCE_CAP"
          : "LONG_GENERIC_EVIDENCE_CAP"
        : calibrated.lowEvidenceCapApplied
        ? "low_evidence_short_answer_required_followup"
        : undefined,
  };

  const total = clamp(
    Object.values(dimensions).reduce((sum, item) => sum + item.score, 0)
  );
  const rawSignals = unique(
    Object.values(dimensions).flatMap((item) => item.hits)
  );
  const signals =
    calibrated.longGenericCapApplied || calibrated.weakMixedGenericCapApplied
      ? rawSignals.filter((signal) => !isCautionSignal(signal))
      : rawSignals;
  const misses = unique(
    Object.values(dimensions).flatMap((item) => item.misses)
  );
  const risks =
    total >= 80
      ? misses.slice(0, 2).map((miss) => `${miss} Teknik görüşmede derinleştirilmeli.`)
      : misses.slice(0, 5);

  return {
    score: total,
    dimensions,
    signals,
    risks,
    shortAnswerCalibration: calibrationForDebug,
    capsApplied: calibrated.capsApplied,
    longGenericCapApplied: calibrated.longGenericCapApplied,
    longGenericCapSeverity: calibrated.longGenericCapSeverity,
    weakMixedGenericCapApplied: calibrated.weakMixedGenericCapApplied,
  };
}

function seniorCalibrationAnswers(candidate: CandidateApplication) {
  return [
    ...(candidate.dynamicScenarioAnswers?.map((answer) => ({
      label: answer.label,
      text: answer.value,
    })) ?? []),
    ...(candidate.dynamicFollowUpAnswers?.map((answer) => ({
      label: answer.question,
      text: answer.answer,
    })) ?? []),
  ].filter((answer) => !isAiTransparencyAnswer(answer.label));
}

function seniorReviewEvaluationText(candidate: CandidateApplication) {
  return seniorCalibrationAnswers(candidate)
    .map((answer) => answer.text)
    .join("\n");
}

function isCautionSignal(signal: string) {
  return /ancak|sınırlı|sinirli|somut değil|somut degil|genel düzey|skor şişirmemeli/i.test(
    signal
  );
}

function seniorReviewFeedbackQualityDimension(
  candidate: CandidateApplication,
  fallbackText: string,
  calibration: SeniorShortAnswerCalibration
): DimensionScore {
  const feedbackText = [
    ...(candidate.dynamicScenarioAnswers?.map((answer) => ({
      label: answer.label,
      text: answer.value,
    })) ?? []),
    ...(candidate.dynamicFollowUpAnswers?.map((answer) => ({
      label: answer.question,
      text: answer.answer,
    })) ?? []),
  ]
    .filter((answer) => !isAiTransparencyAnswer(answer.label))
    .filter((answer) =>
      /feedback|geri bildirim|junior|mid|öğren|öğret|doğru|eksik|risk/i.test(
        answer.label
      )
    )
    .map((answer) => answer.text)
    .join("\n")
    .trim();
  const text = feedbackText || fallbackText;
  const normalized = text.trim();

  if (!normalized) {
    return {
      score: 0,
      max: 15,
      hits: [],
      misses: ["Feedback kalitesi için yeterli cevap yok."],
    };
  }

  if (/aptal|saçma|sacma|berbat|kov|becerememiş|becerememis|direkt reddeder/i.test(normalized)) {
    return {
      score: 1,
      max: 15,
      hits: [],
      misses: ["Feedback dili dismissive/sert görünüyor; yapıcı review yaklaşımı ölçülmeli."],
    };
  }

  const constructive =
    /feedback|geri bildirim|öner|anlat|göster|birlikte|yapıcı|yapici|öğren|öğret|review|sorar|soru/i.test(
      normalized
    );
  const acknowledgesGood =
    /doğru|dogru|iyi|mantıklı|mantikli|başlangıç|baslangic|olumlu|good/i.test(
      normalized
    );
  const concreteNextStep =
    /sonraki adım|sonraki adim|kontrol|kanıt|kanit|log|audit|source of truth|idempot|retry|reconciliation|rollback|test|checklist|pr|review|örnek|ornek/i.test(
      normalized
    );
  const teachingPattern =
    /neden|çünkü|cunku|risk|trade.?off|pattern|standard|guardrail|öğren|ogren|ekip|takım|takim/i.test(
      normalized
    );
  const contextualSeniorSignal =
    calibration.evidenceDensityOverall === "high" ||
    calibration.contextualAnchorSignals.some((signal) =>
      /feedback|team standard|guardrail|quick fix|production|source of truth|idempotency|reconciliation/i.test(
        signal
      )
    );

  let score = 3;
  if (constructive) score += 3;
  if (acknowledgesGood) score += 2;
  if (concreteNextStep) score += 3;
  if (teachingPattern) score += 2;
  if (contextualSeniorSignal) score += 1;

  if (calibration.shortButStrongDetected && normalized.length > 0) {
    score = Math.max(score, 6);
  }
  if (constructive && concreteNextStep) {
    score = Math.max(score, 10);
  }
  if (constructive && concreteNextStep && teachingPattern && acknowledgesGood) {
    score = Math.max(score, 13);
  }

  score = Math.min(15, score);
  const misses =
    score >= 13
      ? []
      : score >= 10
        ? ["Feedback güçlü; canlı review’da örnek cümle ve kanıt akışı derinleştirilebilir."]
        : score >= 6
          ? ["Feedback öğretici; ancak junior/mid geliştiricinin sonraki adımı daha somut tarif edilmeli."]
          : ["Feedback çok genel; teknik risk ve öğretici sonraki adım daha açık anlatılmalı."];

  return {
    score,
    max: 15,
    hits:
      score >= 8
        ? ["Feedback dilini yapıcı, öğretici ve somut kuruyor."]
        : [],
    misses,
  };
}

function applyShortAnswerCalibration(
  dimensions: Record<SeniorDimensionKey, DimensionScore>,
  calibration: SeniorShortAnswerCalibration
): {
  dimensions: Record<SeniorDimensionKey, DimensionScore>;
  capsApplied: SeniorScoreCap[];
  lowEvidenceCapApplied: boolean;
  longGenericCapApplied: boolean;
  longGenericCapSeverity?: "severe" | "moderate";
  weakMixedGenericCapApplied: boolean;
} {
  const adjusted = cloneDimensions(dimensions);
  const capsApplied: SeniorScoreCap[] = [];
  let lowEvidenceCapApplied = false;
  let longGenericCapApplied = false;
  let longGenericCapSeverity: "severe" | "moderate" | undefined;
  let weakMixedGenericCapApplied = false;
  const contextualLabels = calibration.contextualAnchorSignals.join(" ").toLocaleLowerCase("tr-TR");
  const hasFeedbackEvidence = /feedback|mentor|review|junior|mid|yapıcı|öğret/i.test(
    contextualLabels
  );
  const hasTeamEvidence = /standard|guardrail|checklist|learning|team|ekip|takım/i.test(
    contextualLabels
  );

  if (
    calibration.shortButStrongDetected ||
    calibration.overallAnswerClass === "short_precise"
  ) {
    raiseDimension(adjusted.problemFraming, 12);
    raiseDimension(adjusted.technicalDiagnosis, 12);
    raiseDimension(adjusted.architectureTradeoff, 16);
    raiseDimension(adjusted.productionRiskReliability, 12);
    if (hasFeedbackEvidence) raiseDimension(adjusted.reviewFeedbackQuality, 12);
    if (hasTeamEvidence) raiseDimension(adjusted.teamEnablementStandards, 8);
    raiseDimension(adjusted.communicationClarity, 8);
    addHits(adjusted.technicalDiagnosis, [
      "Kısa ama bağlamsal senior teknik sinyal veriyor.",
    ]);
  }

  if (calibration.evidenceDensityOverall === "high") {
    raiseDimension(adjusted.problemFraming, 12);
    raiseDimension(adjusted.technicalDiagnosis, 13);
    raiseDimension(adjusted.architectureTradeoff, 16);
    raiseDimension(adjusted.productionRiskReliability, 12);
    if (hasFeedbackEvidence) raiseDimension(adjusted.reviewFeedbackQuality, 12);
    if (hasTeamEvidence) raiseDimension(adjusted.teamEnablementStandards, 8);
  }

  if (calibration.overallAnswerClass === "short_partial") {
    addMisses(adjusted.architectureTradeoff, [
      "Kısa cevapta anlamlı sinyal var; ancak idempotency, retry, reconciliation veya trade-off derinliği görüşmede açılmalı.",
    ]);
  }

  if (calibration.shortAnswerRisk && calibration.totalContextualAnchorSignals === 0) {
    capDimension(
      adjusted.problemFraming,
      7,
      "Cevap kısa ve genel; senaryo bağlamındaki problem framing kanıtı sınırlı."
    );
    capDimension(
      adjusted.technicalDiagnosis,
      7,
      "Cevap kısa ve genel; request/log/state/veri akışı gibi doğrulama kanıtı sınırlı."
    );
    capDimension(
      adjusted.architectureTradeoff,
      8,
      "Kısa cevapta kalıcı çözüm ve trade-off gerekçesi yeterince görünmüyor."
    );
    capDimension(
      adjusted.productionRiskReliability,
      7,
      "Production risk ve reliability kararları senaryo bağlamında açılmıyor."
    );
  }

  if (calibration.jargonWithoutContextDetected) {
    const miss =
      "Teknik terimler var; ancak senaryo bağlamındaki risk ve karar gerekçesine yeterince bağlanmıyor.";
    capDimension(adjusted.technicalDiagnosis, 8, miss);
    capDimension(adjusted.architectureTradeoff, 9, miss);
    capDimension(adjusted.productionRiskReliability, 8, miss);
  }

  if (shouldApplyLowEvidenceCaps(calibration)) {
    lowEvidenceCapApplied = true;
    applyLowEvidenceCaps(adjusted, calibration, capsApplied);
  }

  if (shouldApplyLongGenericCap(calibration)) {
    longGenericCapApplied = true;
    longGenericCapSeverity = longGenericSeverity(calibration);
    applyLongGenericCaps(adjusted, calibration, capsApplied, longGenericCapSeverity);
  }

  if (shouldApplyWeakMixedGenericCap(calibration)) {
    weakMixedGenericCapApplied = true;
    applyWeakMixedGenericCaps(adjusted, calibration, capsApplied);
  }

  return {
    dimensions: ensureMissesForPartialScores(adjusted),
    capsApplied,
    lowEvidenceCapApplied,
    longGenericCapApplied,
    longGenericCapSeverity,
    weakMixedGenericCapApplied,
  };
}

function cloneDimensions(
  dimensions: Record<SeniorDimensionKey, DimensionScore>
): Record<SeniorDimensionKey, DimensionScore> {
  return Object.fromEntries(
    Object.entries(dimensions).map(([key, value]) => [
      key,
      {
        ...value,
        hits: [...value.hits],
        misses: [...value.misses],
      },
    ])
  ) as Record<SeniorDimensionKey, DimensionScore>;
}

function shouldApplyLowEvidenceCaps(calibration: SeniorShortAnswerCalibration) {
  const requiredLowEvidence =
    calibration.enabled &&
    calibration.shortAnswerRisk &&
    !calibration.shortButStrongDetected &&
    calibration.followUpSeverity === "required" &&
    (calibration.evidenceDensityOverall === "low" ||
      calibration.evidenceDensityOverall === "none");
  const shortBelowThreshold =
    (calibration.overallAnswerClass === "short_generic" ||
      calibration.overallAnswerClass === "short_partial") &&
    calibration.totalContextualAnchorSignals <
      calibration.expectedSignalThreshold;

  return (
    (requiredLowEvidence || shortBelowThreshold) &&
    calibration.overallAnswerClass !== "short_precise" &&
    calibration.evidenceDensityOverall !== "high" &&
    !calibration.shortButStrongDetected &&
    calibration.followUpSeverity !== "soft" &&
    calibration.followUpSeverity !== "none"
  );
}

function shouldApplyLongGenericCap(calibration: SeniorShortAnswerCalibration) {
  return (
    (calibration.overallAnswerClass === "long_generic" ||
      calibration.longButGenericDetected) &&
    !calibration.shortButStrongDetected &&
    calibration.overallAnswerClass !== "long_strong"
  );
}

function shouldApplyWeakMixedGenericCap(
  calibration: SeniorShortAnswerCalibration
) {
  const analyses = calibration.answerAnalyses;
  const genericAnswers = analyses.filter(
    (analysis) =>
      analysis.answerClass === "short_generic" ||
      analysis.answerClass === "long_generic" ||
      analysis.answerClass === "jargon_without_context"
  ).length;
  const lowEvidenceAnswers = analyses.filter(
    (analysis) =>
      analysis.evidenceDensity === "none" ||
      analysis.evidenceDensity === "low"
  ).length;
  const genericAnswerShare =
    analyses.length > 0 ? genericAnswers / analyses.length : 1;
  const lowEvidenceAnswerShare =
    analyses.length > 0 ? lowEvidenceAnswers / analyses.length : 1;

  return (
    calibration.scenarioMode === "SENIOR_REVIEW_SIMULATION" &&
    calibration.enabled &&
    calibration.evidenceDensityOverall === "low" &&
    calibration.shortAnswerRisk &&
    calibration.followUpSeverity === "required" &&
    calibration.overallAnswerClass !== "long_strong" &&
    !calibration.longButGenericDetected &&
    (genericAnswerShare >= 0.5 || lowEvidenceAnswerShare >= 0.6) &&
    calibration.hardTechnicalAnchorCount <= 2
  );
}

function longGenericSeverity(calibration: SeniorShortAnswerCalibration) {
  const lowDensityAnswers = calibration.answerAnalyses.filter(
    (analysis) =>
      analysis.evidenceDensity === "none" ||
      analysis.evidenceDensity === "low"
  ).length;
  const lowDensityShare =
    calibration.answerAnalyses.length > 0
      ? lowDensityAnswers / calibration.answerAnalyses.length
      : 1;
  const hardThresholdMissed =
    calibration.hardTechnicalAnchorCount < calibration.expectedSignalThreshold;

  return calibration.followUpSeverity === "required" &&
    (calibration.evidenceDensityOverall === "low" ||
      calibration.evidenceDensityOverall === "medium-low") &&
    lowDensityShare >= 0.5 &&
    hardThresholdMissed
    ? "severe"
    : "moderate";
}

function applyLongGenericCaps(
  dimensions: Record<SeniorDimensionKey, DimensionScore>,
  calibration: SeniorShortAnswerCalibration,
  capsApplied: SeniorScoreCap[],
  severity: "severe" | "moderate"
) {
  const severe = severity === "severe";
  const reason = severe
    ? "LONG_GENERIC_LOW_EVIDENCE_CAP"
    : "LONG_GENERIC_EVIDENCE_CAP";
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "problemFraming",
    severe ? 10 : 11,
    "Yapıcı ve genel sistem farkındalığı var; ancak problem framing somut senior teknik kanıtlarla desteklenmiyor.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "technicalDiagnosis",
    severe ? 8 : 9,
    "Yanıt uzun ve yapıcı olsa da log/request-response/service state/veri modeli kanıtı bağlamsal olarak somut değil.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "architectureTradeoff",
    severe ? 9 : 10,
    "Kalıcı çözüm dili var; ancak source of truth, idempotency, event ordering veya trade-off maliyeti somutlaşmıyor.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "productionRiskReliability",
    severe ? 7 : 8,
    "Production riski genel anlatılmış; rollback, reconciliation, monitoring, audit/correlation veya failure handling somut değil.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "reviewFeedbackQuality",
    severe ? 10 : 11,
    "Feedback dili yapıcı; ancak senior seviyede öğretici kanıt akışı ve teknik sonraki adım sınırlı.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "teamEnablementStandards",
    severe ? 6 : 7,
    "Ekip standardı önerisi genel; checklist, contract, test otomasyonu, reconciliation veya monitoring standardı somut değil.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "communicationClarity",
    severe ? 8 : 8,
    "Anlatım akıcı; ancak senior karar gerekçesi somut teknik kanıt zinciriyle desteklenmiyor.",
    reason
  );
  softenLongGenericHits(dimensions);
}

function applyLowEvidenceCaps(
  dimensions: Record<SeniorDimensionKey, DimensionScore>,
  calibration: SeniorShortAnswerCalibration,
  capsApplied: SeniorScoreCap[]
) {
  const mostlyGeneric = calibration.answerAnalyses.filter(
    (analysis) =>
      analysis.answerClass === "short_generic" ||
      analysis.evidenceDensity === "none"
  ).length >= Math.max(1, Math.ceil(calibration.answerAnalyses.length / 2));
  const weakTechnicalEvidence = weakRelevantEvidence(calibration, [
    /eksik|risk|production|almadan|kalıcı|kalici|deadline|hızlı fix|hizli fix/i,
  ]);
  const weakFeedbackEvidence = weakRelevantEvidence(calibration, [
    /feedback|geri bildirim|junior|mid|code review|öğren|ogren/i,
  ]);
  const weakTeamEvidence = weakRelevantEvidence(calibration, [
    /ekip|takım|takim|standard|guardrail|kalıcı|kalici/i,
  ]);

  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "problemFraming",
    mostlyGeneric ? 3 : 5,
    "Cevap kısa ve genel kaldığı için senior karar gerekçesi görüşmede açılmalı."
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "technicalDiagnosis",
    weakTechnicalEvidence ? 8 : 9,
    "Log/request-response/service state/veri modeli kanıtı senaryo bağlamında yeterince kurulmadı."
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "architectureTradeoff",
    weakTechnicalEvidence ? 9 : 10,
    "Hızlı fix / kalıcı çözüm ayrımına temas ediyor; ancak trade-off gerekçesi sınırlı."
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "productionRiskReliability",
    weakTechnicalEvidence ? 7 : 9,
    "Production’a alma öncesi kontrol ihtiyacına temas ediyor; ancak güvenilirlik kontrolleri somut değil."
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "reviewFeedbackQuality",
    weakFeedbackEvidence ? 6 : 8,
    "Feedback dili yapıcı; ancak öğretici örnek, kanıt akışı ve sonraki adım sınırlı."
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "teamEnablementStandards",
    weakTeamEvidence ? 3 : 4,
    "Ekip standardı veya guardrail önerisi kısa/genel kaldı."
  );
  if (calibration.answerAnalyses.some((analysis) => analysis.answerLengthClass !== "empty")) {
    raiseDimension(dimensions.communicationClarity, 5);
  }
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "communicationClarity",
    mostlyGeneric ? 6 : 7,
    "Anlatım anlaşılır; ancak karar gerekçesi ve kanıt akışı sınırlı."
  );

  softenLowEvidenceHits(dimensions);
}

function applyWeakMixedGenericCaps(
  dimensions: Record<SeniorDimensionKey, DimensionScore>,
  calibration: SeniorShortAnswerCalibration,
  capsApplied: SeniorScoreCap[]
) {
  const reason = "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP";
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "problemFraming",
    8,
    "Aday problemi genel düzeyde fark ediyor; ancak senior problem framing için source of truth, contract veya migration kanıtı somut değil.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "technicalDiagnosis",
    7,
    "Frontend/backend etkisini birlikte düşünmeye çalışıyor; fakat API permission contract, veri sahibi ve somut teşhis kanıtı sınırlı.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "architectureTradeoff",
    9,
    "Cache/test/review dili var; ancak source of truth, migration compatibility, rollback veya idempotency trade-off’u somutlaşmıyor.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "productionRiskReliability",
    6,
    "Production riski genel kalıyor; rollback, audit/correlation, reconciliation, observability veya affected tenant/user listesi görünmüyor.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "reviewFeedbackQuality",
    9,
    "Feedback dili yapıcı; ancak junior/mid geliştirici için teknik kanıt, yönlendirici soru ve somut sonraki adım sınırlı.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "teamEnablementStandards",
    5,
    "Ekip standardı önerisi genel; checklist, contract test, rollout guardrail veya otomasyon net değil.",
    reason
  );
  capDimensionWithRecord(
    dimensions,
    capsApplied,
    "communicationClarity",
    6,
    "Anlatım anlaşılır; ancak liderlik öz-beyanı yazılı teknik kanıt zinciriyle desteklenmiyor.",
    reason
  );
  softenWeakMixedGenericHits(dimensions);
}

function softenWeakMixedGenericHits(
  dimensions: Record<SeniorDimensionKey, DimensionScore>
) {
  dimensions.problemFraming.hits = replaceHits(
    dimensions.problemFraming.hits,
    /Yüzey semptom|Ürün\/müşteri|Sistemler arası/,
    "Problemi genel düzeyde fark ediyor; ancak senior teknik kanıt yoğunluğu sınırlı."
  );
  dimensions.technicalDiagnosis.hits = replaceHits(
    dimensions.technicalDiagnosis.hits,
    /Servis state|State\/request|Teknik boşluk|Log\/API|Genel inceleme/,
    "Frontend/backend kontrol ihtiyacına temas ediyor; ancak permission contract ve source of truth kanıtı somut değil."
  );
  dimensions.architectureTradeoff.hits = replaceHits(
    dimensions.architectureTradeoff.hits,
    /Hızlı fix|Kalıcı çözüm|quick fix/i,
    "Hızlı fix / kalıcı çözüm ayrımına temas ediyor; ancak teknik trade-off gerekçesi sınırlı."
  );
  dimensions.productionRiskReliability.hits = replaceHits(
    dimensions.productionRiskReliability.hits,
    /Production riski|Production’a alma/,
    "Production öncesi kontrol ihtiyacına temas ediyor; ancak rollback/reconciliation/monitoring somut değil."
  );
  dimensions.reviewFeedbackQuality.hits = replaceHits(
    dimensions.reviewFeedbackQuality.hits,
    /Feedback dilini|Feedback dili/,
    "Feedback dili yapıcı; ancak öğretici teknik kanıt ve sonraki adım sınırlı."
  );
  dimensions.teamEnablementStandards.hits = replaceHits(
    dimensions.teamEnablementStandards.hits,
    /Tekrarlayan hatayı|Ekip standardı/,
    "Ekip standardı ihtiyacına temas ediyor; ancak guardrail/checklist/automation somut değil."
  );
  dimensions.communicationClarity.hits = replaceHits(
    dimensions.communicationClarity.hits,
    /Kararlarını açık|Anlatım/,
    "Anlatım anlaşılır; ancak karar gerekçesi ve kanıt akışı sınırlı."
  );
}

function weakRelevantEvidence(
  calibration: SeniorShortAnswerCalibration,
  labelPatterns: RegExp[]
) {
  const relevant = calibration.answerAnalyses.filter((analysis) =>
    labelPatterns.some((pattern) => pattern.test(analysis.label))
  );
  const source = relevant.length > 0 ? relevant : calibration.answerAnalyses;
  return source.every(
    (analysis) =>
      analysis.answerClass === "short_generic" ||
      analysis.answerClass === "short_partial" ||
      analysis.evidenceDensity === "none" ||
      analysis.evidenceDensity === "low" ||
      analysis.contextualAnchorSignals.length === 0
  );
}

function capDimensionWithRecord(
  dimensions: Record<SeniorDimensionKey, DimensionScore>,
  capsApplied: SeniorScoreCap[],
  category: SeniorDimensionKey,
  maxAllowed: number,
  miss: string,
  reason: SeniorScoreCap["reason"] = "low_evidence_short_answer_required_followup"
) {
  const dimensionScore = dimensions[category];
  const originalScore = dimensionScore.score;
  if (dimensionScore.score > maxAllowed) {
    dimensionScore.scoreBeforeCap = originalScore;
    dimensionScore.score = maxAllowed;
    dimensionScore.capReason = reason;
  }
  capsApplied.push({
    category,
    originalScore,
    cappedScore: dimensionScore.score,
    maxAllowed,
    reason,
  });
  addMisses(dimensionScore, [miss]);
}

function softenLowEvidenceHits(
  dimensions: Record<SeniorDimensionKey, DimensionScore>
) {
  dimensions.technicalDiagnosis.hits = replaceHits(
    dimensions.technicalDiagnosis.hits,
    /Servis state|State\/request|Teknik boşluk/,
    "Log/API kontrol ihtiyacına temas ediyor; ancak servis state, veri modeli ve kanıt akışı sınırlı."
  );
  dimensions.productionRiskReliability.hits = replaceHits(
    dimensions.productionRiskReliability.hits,
    /Production riski/,
    "Production’a alma öncesi kontrol ihtiyacına temas ediyor; ancak güvenilirlik kontrolleri somut değil."
  );
  dimensions.architectureTradeoff.hits = replaceHits(
    dimensions.architectureTradeoff.hits,
    /Hızlı fix/,
    "Hızlı fix / kalıcı çözüm ayrımına temas ediyor; ancak trade-off gerekçesi sınırlı."
  );
  dimensions.reviewFeedbackQuality.hits = replaceHits(
    dimensions.reviewFeedbackQuality.hits,
    /Feedback dilini/,
    "Feedback dili yapıcı; ancak öğretici örnek, kanıt akışı ve sonraki adım sınırlı."
  );
  dimensions.communicationClarity.hits = replaceHits(
    dimensions.communicationClarity.hits,
    /Kararlarını açık/,
    "Anlatım anlaşılır; ancak karar gerekçesi ve kanıt akışı sınırlı."
  );
  if (
    dimensions.communicationClarity.score > 0 &&
    dimensions.communicationClarity.hits.length === 0
  ) {
    dimensions.communicationClarity.hits = [
      "Anlatım anlaşılır; ancak karar gerekçesi ve kanıt akışı sınırlı.",
    ];
  }
}

function softenLongGenericHits(
  dimensions: Record<SeniorDimensionKey, DimensionScore>
) {
  dimensions.problemFraming.hits = replaceHits(
    dimensions.problemFraming.hits,
    /Yüzey semptom|Ürün\/müşteri/,
    "Sistemler arası tutarlılık problemini genel düzeyde fark ediyor; ancak kök neden ve doğrulama sırası somut değil."
  );
  dimensions.technicalDiagnosis.hits = replaceHits(
    dimensions.technicalDiagnosis.hits,
    /Servis state|State\/request|Teknik boşluk|Log\/API/,
    "Genel inceleme ihtiyacına temas ediyor; ancak source of truth, event akışı ve veri modeli kanıtı somutlaşmıyor."
  );
  dimensions.architectureTradeoff.hits = replaceHits(
    dimensions.architectureTradeoff.hits,
    /Hızlı fix/,
    "Hızlı fix / kalıcı çözüm ayrımına genel olarak temas ediyor; ancak teknik trade-off kanıtı sınırlı."
  );
  dimensions.productionRiskReliability.hits = replaceHits(
    dimensions.productionRiskReliability.hits,
    /Production riski|Production’a alma/,
    "Production öncesi kontrol ihtiyacına temas ediyor; ancak rollback, reconciliation, monitoring veya failure handling somut değil."
  );
  dimensions.reviewFeedbackQuality.hits = replaceHits(
    dimensions.reviewFeedbackQuality.hits,
    /Feedback dilini|Feedback dili/,
    "Feedback dili yapıcı; ancak senior seviyede öğretici teknik kanıt ve sonraki adım sınırlı."
  );
  dimensions.teamEnablementStandards.hits = replaceHits(
    dimensions.teamEnablementStandards.hits,
    /Tekrarlayan hatayı/,
    "Ekip standardı ihtiyacına temas ediyor; ancak guardrail/checklist/otomasyon somut değil."
  );
  dimensions.communicationClarity.hits = replaceHits(
    dimensions.communicationClarity.hits,
    /Kararlarını açık|Anlatım/,
    "Anlatım akıcı; ancak karar gerekçesi ve production-grade teknik kanıt yoğunluğu sınırlı."
  );
}

function replaceHits(hits: string[], pattern: RegExp, replacement: string) {
  const changed = hits.map((hit) => (pattern.test(hit) ? replacement : hit));
  return unique(changed);
}

function raiseDimension(dimensionScore: DimensionScore, minimum: number) {
  dimensionScore.score = Math.max(dimensionScore.score, Math.min(dimensionScore.max, minimum));
}

function capDimension(
  dimensionScore: DimensionScore,
  maximum: number,
  miss: string
) {
  dimensionScore.score = Math.min(dimensionScore.score, Math.min(dimensionScore.max, maximum));
  addMisses(dimensionScore, [miss]);
}

function addHits(dimensionScore: DimensionScore, hits: string[]) {
  dimensionScore.hits = unique([...dimensionScore.hits, ...hits]);
}

function addMisses(dimensionScore: DimensionScore, misses: string[]) {
  dimensionScore.misses = unique([...dimensionScore.misses, ...misses]);
}

function ensureMissesForPartialScores(
  dimensions: Record<SeniorDimensionKey, DimensionScore>
) {
  const fallbackMisses: Record<SeniorDimensionKey, string> = {
    problemFraming:
      "Kök neden ihtimallerini önceliklendirme ve doğrulama sırası daha net anlatılmalı.",
    technicalDiagnosis:
      "Teknik teşhis var; ancak kanıt toplama sırası ve doğrulama kaynağı daha somutlaştırılmalı.",
    architectureTradeoff:
      "Hızlı fix ile kalıcı çözüm ayrımı var; ancak alternatiflerin maliyet/risk kıyaslaması sınırlı.",
    productionRiskReliability:
      "Rollback, reconciliation veya monitoring metriği daha somutlaştırılmalı.",
    reviewFeedbackQuality:
      "Feedback öğretici; ancak junior/mid geliştiricinin sonraki adımı daha somut tarif edilmeli.",
    teamEnablementStandards:
      "Ekip standardı önerisi var; fakat checklist/guardrail uygulaması daha netleştirilmeli.",
    communicationClarity:
      "Yanıt anlaşılır; ancak karar gerekçeleri daha yapılandırılmış sunulmalı.",
  };

  for (const [key, dimensionScore] of Object.entries(dimensions) as Array<
    [SeniorDimensionKey, DimensionScore]
  >) {
    if (dimensionScore.score < dimensionScore.max && dimensionScore.misses.length === 0) {
      dimensionScore.misses = [fallbackMisses[key]];
    }
    if (dimensionScore.score >= dimensionScore.max && dimensionScore.misses.length > 0) {
      dimensionScore.scoreBeforeCap ??= dimensionScore.score;
      dimensionScore.score = Math.max(0, dimensionScore.max - 1);
      dimensionScore.scoreAdjustedBecauseOfMiss = true;
    }
  }
  return dimensions;
}

function dimension({
  text,
  max,
  patterns,
  hitLabels,
  missLabel,
}: {
  text: string;
  max: number;
  patterns: RegExp[];
  hitLabels: string[];
  missLabel: string;
}): DimensionScore {
  const normalized = text.trim();
  if (!normalized) {
    return {
      score: 0,
      max,
      hits: [],
      misses: [`${hitLabels[0]} için yeterli kanıt yok.`],
    };
  }
  const hits = patterns.filter((pattern) => pattern.test(normalized)).length;
  const coverage = Math.min(1, hits / Math.max(1, Math.ceil(patterns.length / 3)));
  const lengthBoost = normalized.length > 900 ? 0.18 : normalized.length > 450 ? 0.1 : 0;
  const score = clamp(
    Math.round(max * Math.min(1, coverage >= 0.65 ? coverage + lengthBoost : coverage + lengthBoost / 2))
  );
  return {
    score,
    max,
    hits: score >= max * 0.55 ? hitLabels : [],
    misses: score < max ? [missLabel] : [],
  };
}

function scoreText(text: string, patterns: RegExp[]) {
  const trimmed = text.trim();
  if (isInsufficientSeniorMotivationEvidence(trimmed)) {
    return {
      score: 0,
      hits: [],
      misses: [
        "Adayın motivasyon cevabı rol ilgisi veya profesyonel yönelim açısından değerlendirilebilir kanıt üretmiyor. Bu alan mevcut başvuruda karar destekleyici sinyal olarak kullanılmamalıdır.",
      ],
    };
  }
  const hits = patterns.filter((pattern) => pattern.test(trimmed)).length;
  return {
    score: clamp(55 + hits * 12 + Math.min(20, Math.floor(trimmed.length / 160))),
    hits: hits ? ["Motivasyon senior bağlamla ilişki kuruyor."] : [],
    misses: hits ? [] : ["Motivasyon role/senaryoya sınırlı bağlanıyor."],
  };
}

function scoreSeniorProjectEvidence(candidate: CandidateApplication) {
  const repoUrl = candidate.githubProject.repoUrl ?? "";
  const note = candidate.githubProject.note ?? "";
  const hasRealGithub =
    /^https?:\/\/(www\.)?github\.com\//i.test(repoUrl) &&
    !/neda\/internal-project-evidence/i.test(repoUrl);
  if (!hasRealGithub && !note.trim()) {
    return {
      score: 0,
      reason:
        "GitHub/proje kanıtı sunulmadığı için bu alan değerlendirmeye dahil edilmedi. Görüşmede adaydan örnek çalışma veya somut çıktı istenebilir.",
      projectNoteSignal: false,
    };
  }
  const noteHasSeniorEvidence =
    note.length >= 120 ||
    /migration|incident|review|servis|service|event|veri model|data model|observability|rollback|reconciliation|team|ekip|guardrail|standard|audit|correlation/i.test(
      note
    );

  if (hasRealGithub && noteHasSeniorEvidence) {
    return {
      score: 75,
      reason:
        "GitHub ve proje/teknik karar notu senior kanıt bağlamı sağlıyor; otomatik doğrulama yapılmadığı için görüşmede teyit önerilir.",
      projectNoteSignal: true,
    };
  }
  if (noteHasSeniorEvidence) {
    return {
      score: 70,
      reason:
        "Repo paylaşılmasa da proje/teknik karar notu senior kanıt bağlamı sağlıyor; otomatik doğrulanmadığı için görüşmede teyit önerilir.",
      projectNoteSignal: true,
    };
  }
  if (hasRealGithub) {
    return {
      score: 55,
      reason:
        "GitHub bağlantısı var; ancak senior proje katkısı otomatik analiz edilmediği için görüşmede teyit önerilir.",
      projectNoteSignal: false,
    };
  }
  return {
    score: 35,
    reason:
      "GitHub/proje katkısı otomatik doğrulanmadığı ve proje notu sınırlı olduğu için senior sinyaller teknik görüşmede teyit edilmeli.",
    projectNoteSignal: false,
  };
}

function isInsufficientSeniorMotivationEvidence(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return true;
  const normalized = trimmed.toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();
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

function scoreWorkStyle(candidate: CandidateApplication) {
  const values = Object.values(candidate.workStyleAnswers);
  if (!values.length) return 45;
  const answeredRatio = Math.min(1, values.length / 6);
  const balancedChoices = values.filter((value) => value >= 2 && value <= 4)
    .length;
  return clamp(
    Math.round(62 + answeredRatio * 18 + (balancedChoices / values.length) * 10)
  );
}

function scoreLeadershipFollowUp(candidate: CandidateApplication) {
  const text = (candidate.dynamicFollowUpAnswers ?? [])
    .filter((answer) => !isAiTransparencyAnswer(answer.question))
    .map((answer) => answer.answer)
    .join("\n");
  const base = dimension({
    text,
    max: 100,
    patterns: [
      ...TOPIC_PATTERNS.feedback,
      ...TOPIC_PATTERNS.team,
      ...TOPIC_PATTERNS.production,
    ],
    hitLabels: [
      "Follow-up cevapları feedback, risk ve ekip standardı sahiplenmesine temas ediyor.",
    ],
    missLabel:
      "Liderlik/follow-up cevaplarında feedback, risk veya ekip standardı daha somut anlatılmalı.",
  });
  return {
    score: base.score,
    confidence: (base.score >= 70 ? "MEDIUM" : "LOW") as EvidenceConfidence,
  };
}

function buildSeniorSkillAreaScores(
  senior: SeniorScore,
  context: SeniorContext
): Record<SkillArea, SkillAreaEvaluation> {
  const isBackend = `${context.roleFamily} ${context.rubricProfile}`
    .toLocaleLowerCase("tr-TR")
    .includes("backend");
  const uiNote = isBackend
    ? "Ölçülmedi: Senior backend review simülasyonu UI/component becerisini doğrudan ölçmez."
    : "Senior review simülasyonunda UI uygulamasından çok review kalitesi ölçülür.";
  return Object.fromEntries(
    SKILL_AREAS.map(({ key }) => {
      const detail = seniorAreaFor(key, senior, uiNote);
      return [key, detail];
    })
  ) as Record<SkillArea, SkillAreaEvaluation>;
}

function seniorAreaFor(
  key: SkillArea,
  senior: SeniorScore,
  uiNote: string
): SkillAreaEvaluation {
  const d = senior.dimensions;
  if (key === "ui_component") {
    return { score: 50, confidence: "LOW", evidenceNote: uiNote };
  }
  if (key === "state_interaction") {
    return {
      score: clamp(Math.round((d.problemFraming.score / 15) * 100)),
      confidence: "MEDIUM",
      evidenceNote: "Problem framing üzerinden semptom, kök neden ve ürün etkisi okundu.",
    };
  }
  if (key === "api_data_flow") {
    return {
      score: clamp(Math.round((d.technicalDiagnosis.score / 15) * 100)),
      confidence: "MEDIUM",
      evidenceNote: "API/veri akışı doğrudan review teşhisi içinde değerlendirildi.",
    };
  }
  if (key === "error_debugging") {
    return {
      score: clamp(Math.round((d.productionRiskReliability.score / 15) * 100)),
      confidence: "MEDIUM",
      evidenceNote: "Production readiness, reliability ve canlı risk yaklaşımı değerlendirildi.",
    };
  }
  if (key === "typescript_safety") {
    return {
      score: clamp(Math.round((d.communicationClarity.score / 10) * 100)),
      confidence: "MEDIUM",
      evidenceNote: "Teknik iletişim, karar gerekçesi ve kanıt akışının açıklığı üzerinden değerlendirildi.",
    };
  }
  if (key === "code_quality") {
    return {
      score: clamp(Math.round((d.architectureTradeoff.score / 20) * 100)),
      confidence: "MEDIUM",
      evidenceNote: "Code review, mimari karar ve ekip standardı üzerinden kod kalitesi sinyali okundu.",
    };
  }
  if (key === "testing") {
    return {
      score: clamp(Math.round((d.teamEnablementStandards.score / 10) * 100)),
      confidence: "MEDIUM",
      evidenceNote: "Ekip standardı, guardrail ve tekrarını önleme yaklaşımı üzerinden değerlendirildi.",
    };
  }
  return {
    score: clamp(Math.round((d.reviewFeedbackQuality.score / 15) * 100)),
    confidence: "MEDIUM",
    evidenceNote: "Review ve feedback kalitesi seniorScoreBreakdown.reviewFeedbackQuality alanından doğrudan eşlendi.",
  };
}

function buildSeniorVerification(
  senior: SeniorScore,
  confidence: EvidenceConfidence
) {
  const riskBased = senior.score < 61 || confidence === "LOW";
  return {
    required: true,
    priority: riskBased ? ("HIGH" as const) : ("MEDIUM" as const),
    reason: riskBased
      ? "Senior review sinyali teknik görüşmede production riski, feedback kalitesi ve ekip standardı üzerinden netleştirilmelidir."
      : "Senior review sinyali var; canlı görüşmede feedback dili, trade-off ve production readiness kararları derinleştirilmelidir.",
    questions: [
      "Bu junior’a feedback’i canlı code review’da nasıl verirdin?",
      "Hızlı fix ile kalıcı çözüm arasında nasıl karar verirdin?",
      "Production’a almadan önce hangi riskleri kapatmak isterdin?",
      "Bu problemi tekrar yaşamamak için ekip standardı olarak ne değiştirirdin?",
    ],
    verificationType: "senior_review_validation" as const,
    verificationLabel: riskBased ? "Doğrulama gerekli" : "Görüşmede derinleştir",
    verificationReasonCategory: riskBased
      ? ("technical_evidence_weak" as const)
      : ("senior_signal_validation" as const),
    isStandardTopCandidateReview: false,
    isRiskBasedVerification: riskBased,
  };
}

function seniorInterviewTopics(score: number) {
  const base = [
    "Feedback dilinin canlı code review’da nasıl kurulduğu",
    "Hızlı fix / kalıcı çözüm trade-off’u",
    "Production readiness ve rollback/reconciliation yaklaşımı",
    "Ekip standardı / guardrail önerisinin uygulanabilirliği",
  ];
  if (score < 76) {
    return [
      ...base,
      "Kök neden önceliklendirme ve doğrulama sırasının netliği",
    ];
  }
  return base;
}

function evidenceConfidenceFor(score: number, ownershipScore: number): EvidenceConfidence {
  if (score >= 86 && ownershipScore >= 70) return "MEDIUM";
  if (score >= 65) return "MEDIUM";
  return "LOW";
}

function buildSummary(context: SeniorContext, senior: SeniorScore, overallFit: number) {
  if (senior.score >= 76) {
    return `Aday ${context.scenarioType.toLowerCase()} kapsamında junior/mid çözümünü teknik lider gözüyle okuyabiliyor; production riski, feedback kalitesi ve ekip standardı tarafında anlamlı senior sinyali veriyor.`;
  }
  if (senior.score >= 61) {
    return `Aday senior review görevinde bazı doğru sinyaller veriyor; ancak trade-off, production readiness ve ekip standardı tarafı görüşmede derinleştirilmeli. Genel uyum ${overallFit}/100.`;
  }
  return "Senior review simülasyonunda teknik liderlik sinyali sınırlı. Adayın problem framing, review feedback ve production risk muhakemesi teknik görüşmede doğrulanmalı.";
}

function buildShortComment(context: SeniorContext, senior: SeniorScore) {
  if (senior.score >= 76) {
    return `Aday junior/mid çözümünü teknik lider gözüyle okuyabiliyor; ${context.roleFamily} bağlamında production riski ve ekip standardı tarafında güçlü sinyal veriyor.`;
  }
  return "Adayda senior review farkındalığı var; ancak teknik liderlik, trade-off ve production readiness sinyali görüşmede netleştirilmeli.";
}

function buildDetailedComment(
  context: SeniorContext,
  senior: SeniorScore,
  confidence: EvidenceConfidence
) {
  const rolePhrase = context.roleFamily.toLocaleLowerCase("tr-TR").includes("backend")
    ? "backend/API veri tutarlılığı"
    : context.roleFamily.toLocaleLowerCase("tr-TR").includes("frontend")
      ? "frontend/dashboard async veri akışı"
      : "teknik review";
  return `${buildShortComment(context, senior)} Bu değerlendirme ${rolePhrase} bağlamında küçük bir task çözümünden çok review kalitesi, yapıcı feedback, hızlı fix/kalıcı çözüm ayrımı ve production riski üzerinden okunmalıdır. Değerlendirme güveni ${confidence}; GitHub/proje katkısı otomatik doğrulanmadığı için teknik görüşmede örneklerle teyit önerilir.`;
}

function buildSeniorDebugJson(input: {
  candidate: CandidateApplication;
  context: SeniorContext;
  senior: SeniorScore;
  github: { score: number; reason: string; projectNoteSignal: boolean };
  motivationScore: number;
  workStyle: number;
  ownership: { score: number; confidence: EvidenceConfidence };
  overallFit: number;
  segment: EvaluationSegment;
  evidenceConfidence: EvidenceConfidence;
  verification: ReturnType<typeof buildSeniorVerification>;
  overallCap: SeniorScoreCap | null;
  englishEvaluation: EnglishRoleFitEvaluation;
  englishOverallWeight: number;
}): Omit<RubricDebugJson, "capsApplied"> &
  Record<string, unknown> & { capsApplied: SeniorScoreCap[] } {
  return {
    candidateId: input.candidate.id,
    evaluationSource: "RUBRIC_DRAFT",
    evaluationConfigVersion: CONFIG_VERSION,
    overallFit: input.overallFit,
    segment: input.segment,
    evidenceConfidence: input.evidenceConfidence,
    scoreBreakdown: {
      dynamicTechnicalScenarioScore: input.senior.score,
      seniorScoreBreakdown: input.senior.dimensions,
      githubEvidenceScore: input.github.score,
      motivationScore: input.motivationScore,
      workStyleScore: input.workStyle,
      ownershipScore: input.ownership.score,
      englishFitScore: input.englishEvaluation.enabled
        ? input.englishEvaluation.score
        : undefined,
      englishFit: input.englishEvaluation.enabled
        ? input.englishEvaluation
        : undefined,
    },
    englishEvaluation: input.englishEvaluation.enabled
      ? input.englishEvaluation
      : undefined,
    capsApplied: uniqueCaps([
      ...input.senior.capsApplied,
      ...(input.overallCap ? [input.overallCap] : []),
    ]),
    scoreCapsApplied:
      input.senior.shortAnswerCalibration.scoreCapsApplied ||
      Boolean(input.overallCap),
    longGenericCapApplied: input.senior.longGenericCapApplied,
    longGenericCapSeverity: input.senior.longGenericCapSeverity,
    weakMixedGenericCapApplied: input.senior.weakMixedGenericCapApplied,
    weightedCalculation: {
      seniorReview: "58%",
      github: "10%",
      motivation: "12%",
      workStyle: "10%",
      leadershipOwnership: "10%",
      englishFit: {
        score: input.englishEvaluation.enabled
          ? input.englishEvaluation.score
          : null,
        weight: input.englishOverallWeight,
        contribution: input.englishEvaluation.weightedContribution,
        note:
          input.englishEvaluation.enabled &&
          input.englishEvaluation.includedInOverall
            ? "English Role Fit is separate and bounded; technicalScenarioScore is unchanged."
            : "English Role Fit is disabled or report-only.",
      },
    },
    evidenceConfidenceReason:
      input.senior.weakMixedGenericCapApplied
        ? "Yanıt genel ve yapıcı olsa da senior teknik kanıt yoğunluğu düşük; liderlik öz-beyanı yazılı teknik kanıtı kurtarmamalı ve görüşmede doğrulanmalı."
        : input.senior.longGenericCapApplied
        ? "Yanıt uzun ve yapıcı olsa da bağlamsal teknik kanıt yoğunluğu düşük; senior production-readiness kararları görüşmede doğrulanmalı."
        : input.github.reason,
    technicalScenarioMissing: input.senior.score < 20,
    technicalScenarioInvalid: false,
    technicalScenarioEvidenceLength:
      input.candidate.dynamicScenarioAnswers?.map((a) => a.value).join("\n")
        .length ?? 0,
    missingEvidencePenaltyApplied: input.senior.score < 40,
    ownershipFollowupPresent:
      input.candidate.dynamicFollowUpAnswers?.some((a) => a.answer.trim()) ??
      false,
    ownershipScore: input.ownership.score,
    ownershipSignals: input.ownership.score >= 70
      ? ["Teknik karar eğiliminde risk ve ekip standardı odaklı bir öz-beyan var; senaryo cevabındaki teknik kanıtla birlikte yorumlanmalıdır."]
      : [],
    ownershipRisks: input.ownership.score < 70 ? ["Kararı sahiplenme cevabı sınırlı."] : [],
    aiUsageDeclared: parseAiUsageDeclaration(
      input.candidate.technicalFollowUp.aiUsage
    ),
    aiUsageTransparency: {
      declared:
        parseAiUsageDeclaration(input.candidate.technicalFollowUp.aiUsage) ===
        true,
      note: input.candidate.technicalFollowUp.aiUsage,
      affectsShortAnswerCalibration: false,
    },
    ownershipMissingPenaltyApplied: false,
    ownershipConfidence: input.ownership.confidence,
    ownershipConfidenceReason:
      "Senior follow-up cevapları feedback ve ekip standardı sahiplenmesi üzerinden okundu.",
    ownershipTechnicalAlignment: input.ownership.score >= 70 ? "aligned" : "partial",
    ownershipTechnicalAlignmentReason:
      input.senior.weakMixedGenericCapApplied
        ? "Liderlik/öz-beyan güçlü görünse de yazılı teknik kanıt düşük yoğunlukta kaldığı için alignment görüşmede doğrulanmalı."
        : "Senior review cevabı ile liderlik/follow-up cevapları birlikte değerlendirildi.",
    ownershipCanBoostOverall: false,
    ownershipBoostApplied: 0,
    ownershipVerificationWarning:
      "Senior review kararları canlı teknik görüşmede örneklerle doğrulanmalı.",
    technicalOwnershipInconsistencyDetected: false,
    skillContext: {
      testedSkills: input.context.testedSkills,
      supportingSkills: input.candidate.supportingSkills,
      note: "Senior Review Simulation destekleyici yetenekleri skor artırıcı olarak kullanmaz.",
    },
    detectedSignals: {
      strongSignals: input.senior.signals,
      weakSignals: input.senior.risks,
      missingSignals: Object.values(input.senior.dimensions).flatMap((d) => d.misses),
    },
    miniVerification: {
      miniVerificationRequired: input.verification.required,
      miniVerificationPriority: input.verification.priority,
      miniVerificationReason: input.verification.reason,
      miniVerificationQuestions: input.verification.questions,
      triggeredRules: ["senior_review_simulation"],
      verificationType: input.verification.verificationType,
      verificationLabel: input.verification.verificationLabel,
      verificationReasonCategory: input.verification.verificationReasonCategory,
      isStandardTopCandidateReview: input.verification.isStandardTopCandidateReview,
      isRiskBasedVerification: input.verification.isRiskBasedVerification,
    },
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    seniorReviewCasePresent: Boolean(input.candidate.scenarioPackage?.seniorReviewCase),
    seniorScoreBreakdown: input.senior.dimensions,
    seniorSignals: input.senior.signals,
    seniorRisks: input.senior.risks,
    reviewFeedbackQuality: input.senior.dimensions.reviewFeedbackQuality,
    productionRiskAwareness: input.senior.dimensions.productionRiskReliability,
    teamEnablementSignal: input.senior.dimensions.teamEnablementStandards,
    seniorRubricProfile: input.context.rubricProfile,
    applicationSource: input.candidate.applicationSource,
    roleFamily: input.context.roleFamily,
    sector: input.context.sector,
    testedSkills: input.context.testedSkills,
    measuredSkillAreas: input.context.measuredSkillAreas,
    shortAnswerCalibration: input.senior.shortAnswerCalibration,
    skillAreaDisplayMode: "senior_review_dimensions",
    displayScoreAdjustmentReason:
      "Senior report alanları seniorScoreBreakdown boyutlarından yüzdeye doğrudan eşlenir; Review ve feedback kalitesi reviewFeedbackQuality/max skorundan hesaplanır.",
  };
}

function calibrationStrengths(calibration: SeniorShortAnswerCalibration) {
  const strengths: string[] = [];
  if (hasStrongSeniorEvidence(calibration) && calibration.shortButStrongDetected) {
    strengths.push("Kısa ama nokta atışı teknik sinyal veriyor.");
  }
  if (hasStrongSeniorEvidence(calibration)) {
    strengths.push("Cevap uzunluğundan bağımsız olarak bağlamsal senior anchor sinyalleri güçlü.");
  }
  return strengths;
}

function calibrationRisks(calibration: SeniorShortAnswerCalibration) {
  const risks: string[] = [];
  if (calibration.longButGenericDetected) {
    risks.push("Cevap uzun olsa da bağlamsal teknik kanıt sınırlı; görüşmede somut örnekle derinleştirilmeli.");
  }
  if (calibration.jargonWithoutContextDetected) {
    risks.push("Teknik jargon var; senaryo bağlamına bağlanması görüşmede doğrulanmalı.");
  }
  if (calibration.scoreCapReason === "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP") {
    risks.push("Aday problemi genel düzeyde fark ediyor; ancak senior teknik kanıt yoğunluğu sınırlı.");
  }
  if (
    calibration.followUpSeverity === "required" &&
    !calibration.shortButStrongDetected &&
    !calibration.longButGenericDetected &&
    calibration.scoreCapReason !== "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP"
  ) {
    risks.push(
      calibration.overallAnswerClass === "short_generic"
        ? "Cevap kısa ve genel kaldığı için senior karar gerekçesi görüşmede açılmalı."
        : "Yanıt genel kaldığı için karar gerekçesi ve kanıt akışı görüşmede doğrulanmalı."
    );
  }
  return unique(risks);
}

function hasStrongSeniorEvidence(calibration: SeniorShortAnswerCalibration) {
  return (
    !calibration.scoreCapsApplied &&
    calibration.evidenceDensityOverall === "high" &&
    calibration.hardTechnicalAnchorCount >= calibration.expectedSignalThreshold &&
    (calibration.followUpSeverity === "none" ||
      calibration.followUpSeverity === "soft")
  );
}

function segmentForScore(score: number): EvaluationSegment {
  if (score >= 85) return "A";
  if (score >= 70) return "B";
  if (score >= 50) return "C";
  return "D";
}

function unique(items: string[]) {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}

function uniqueCaps(caps: SeniorScoreCap[]) {
  const seen = new Set<string>();
  return caps.filter((cap) => {
    const key = `${cap.category}:${cap.reason}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function clamp(score: number) {
  return Math.max(0, Math.min(100, score));
}
