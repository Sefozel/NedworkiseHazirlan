import type { SeniorReviewCase } from "@/types";

export type SeniorAnswerLengthClass =
  | "empty"
  | "very_short"
  | "short"
  | "medium"
  | "long";

export type SeniorAnswerClass =
  | "empty"
  | "short_precise"
  | "short_partial"
  | "short_generic"
  | "long_generic"
  | "long_strong"
  | "jargon_without_context"
  | "medium_contextual";

export type EvidenceDensity = "none" | "low" | "medium-low" | "medium" | "high";
export type SpecificityLevel = "none" | "generic" | "partial" | "contextual";
export type FollowUpReason =
  | "weak_generic"
  | "jargon_without_context"
  | "insufficient_evidence"
  | "optional_deepening"
  | null;
export type FollowUpSeverity = "none" | "soft" | "required";

export type SeniorAnswerCalibration = {
  label: string;
  answerLengthClass: SeniorAnswerLengthClass;
  answerClass: SeniorAnswerClass;
  evidenceDensity: EvidenceDensity;
  specificityLevel: SpecificityLevel;
  matchedAnchorSignals: string[];
  contextualAnchorSignals: string[];
  hardContextualAnchorSignals: string[];
  softContextualAnchorSignals: string[];
  genericJargonSignals: string[];
  reasoningChainDetected: boolean;
  isShortButStrong: boolean;
  isShortButGeneric: boolean;
  isLongButGeneric: boolean;
  isLongAndStrong: boolean;
  isJargonWithoutContext: boolean;
  followUpRecommended: boolean;
  suggestedFollowUpTopics: string[];
  calibrationNotes: string[];
};

export type SeniorShortAnswerCalibration = {
  enabled: true;
  scenarioMode: "SENIOR_REVIEW_SIMULATION";
  seniority: string;
  expectedSignalThreshold: number;
  overallAnswerClass: SeniorAnswerClass;
  totalMatchedAnchorSignals: number;
  totalContextualAnchorSignals: number;
  matchedAnchorSignals: string[];
  contextualAnchorSignals: string[];
  hardContextualAnchorSignals: string[];
  softContextualAnchorSignals: string[];
  hardTechnicalAnchorCount: number;
  softProfessionalAnchorCount: number;
  genericJargonSignals: string[];
  evidenceDensityOverall: EvidenceDensity;
  shortAnswerRisk: boolean;
  shortButStrongDetected: boolean;
  longButGenericDetected: boolean;
  jargonWithoutContextDetected: boolean;
  followUpRecommended: boolean;
  followUpReason: FollowUpReason;
  followUpSeverity: FollowUpSeverity;
  scoreCapsApplied?: boolean;
  scoreCapReason?:
    | "low_evidence_short_answer_required_followup"
    | "LONG_GENERIC_LOW_EVIDENCE_CAP"
    | "LONG_GENERIC_EVIDENCE_CAP"
    | "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP";
  suggestedFollowUpTopics: string[];
  suggestedMultipleChoiceFollowUps: SuggestedMultipleChoiceFollowUp[];
  calibrationSummary: string;
  answerAnalyses: SeniorAnswerCalibration[];
};

export type SuggestedMultipleChoiceFollowUp = {
  topic: string;
  question: string;
  options: string[];
};

type AnchorSignal = {
  id: string;
  label: string;
  pattern: RegExp;
  contextPattern?: RegExp;
  categories: Array<
    | "problemFraming"
    | "technicalDiagnosis"
    | "architectureTradeoff"
    | "productionRiskReliability"
    | "reviewFeedbackQuality"
    | "teamEnablementStandards"
    | "communicationClarity"
  >;
  veryStrong?: boolean;
  strength: "hard" | "soft";
};

export type SeniorShortAnswerCalibrationInput = {
  answers: Array<{ label: string; text: string }>;
  scenarioMode?: string;
  roleFamily?: string;
  sector?: string;
  seniority?: string;
  rubricProfile?: string;
  seniorReviewCaseJson?: SeniorReviewCase;
};

const BACKEND_CONTEXT =
  /payment|payment success|ödeme|subscription|abonelik|package|paket|crm|mobile|mobil|webhook|service state|servis state|state transition|event|retry|timeout|source of truth|audit|correlation|reconciliation|servisler arası|transaction/i;

const FRONTEND_CONTEXT =
  /dashboard|metric|metrik|region|segment|crash|matchmaking|cache|stale|request|response|query|loading|error|operasyon|filter|filtre|state/i;

const FULLSTACK_SAAS_CONTEXT =
  /billing|plan|permission|yetki|feature flag|tenant|workspace|api permission|endpoint contract|migration|backward compatibility|geriye uyumluluk|rollback|rollout|audit|correlation|reconciliation|observability|monitoring|affected user|affected tenant/i;

const GENERIC_JARGON = [
  { label: "idempotency", pattern: /idempot|idempotency/i },
  { label: "observability", pattern: /observability|gözlemlenebilirlik/i },
  { label: "DDD", pattern: /\bddd\b|domain driven/i },
  { label: "microservice", pattern: /microservice|mikroservis/i },
  { label: "event-driven architecture", pattern: /event.?driven|event driven architecture/i },
  { label: "source of truth", pattern: /source of truth/i },
];

const ANCHORS: AnchorSignal[] = [
  {
    id: "billing_permission_source_of_truth",
    label: "billing plan / permission source of truth",
    pattern: /source of truth|tek kaynak|single source|canonical/i,
    contextPattern: /billing|plan|permission|yetki|feature flag|tenant|workspace/i,
    categories: ["problemFraming", "architectureTradeoff"],
    veryStrong: true,
    strength: "hard",
  },
  {
    id: "permission_contract_api_endpoint",
    label: "billing plan / API permission contract",
    pattern: /permission contract|api permission|endpoint contract|authorization contract|yetki kontrat|api kontrat|contract/i,
    contextPattern: /billing|plan|feature flag|permission|yetki|tenant|workspace|endpoint|api/i,
    categories: ["technicalDiagnosis", "architectureTradeoff"],
    veryStrong: true,
    strength: "hard",
  },
  {
    id: "migration_backward_compatibility",
    label: "migration / backward compatibility for billing-permission flow",
    pattern: /migration|migrate|backward compatibility|geriye uyumluluk|compatibility|eski plan|partial rollout/i,
    contextPattern: /billing|plan|permission|yetki|feature flag|tenant|workspace|api/i,
    categories: ["architectureTradeoff", "productionRiskReliability"],
    strength: "hard",
  },
  {
    id: "billing_permission_rollout_rollback",
    label: "billing/permission rollout and rollback plan",
    pattern: /rollout|rollback|geri dönüş|geri donus|partial rollout|kademeli|canary/i,
    contextPattern: /billing|plan|permission|yetki|feature flag|tenant|workspace|api/i,
    categories: ["productionRiskReliability", "architectureTradeoff"],
    strength: "hard",
  },
  {
    id: "billing_permission_audit_correlation",
    label: "audit log / correlation id for billing-permission flow",
    pattern: /audit|correlation|transaction id|trace id|iz sür|takip/i,
    contextPattern: /billing|plan|permission|yetki|feature flag|tenant|workspace|api|endpoint/i,
    categories: ["technicalDiagnosis", "productionRiskReliability"],
    strength: "hard",
  },
  {
    id: "billing_permission_reconciliation",
    label: "reconciliation for billing-permission mismatch",
    pattern: /reconciliation|mutabakat|uzlaştır|tutarsız kayıt|tutarsiz kayit|repair job/i,
    contextPattern: /billing|plan|permission|yetki|feature flag|tenant|workspace|api/i,
    categories: ["productionRiskReliability", "teamEnablementStandards"],
    strength: "hard",
  },
  {
    id: "affected_tenant_user_scope",
    label: "affected tenant/user impact scope",
    pattern: /affected tenant|affected user|etkilenen tenant|etkilenen kullanıcı|etkilenen kullanici|tenant list|user list|kullanıcı listesi|scope/i,
    contextPattern: /billing|plan|permission|yetki|feature flag|tenant|workspace|api/i,
    categories: ["problemFraming", "productionRiskReliability"],
    strength: "hard",
  },
  {
    id: "idempotency_billing_permission",
    label: "idempotency for billing-permission update",
    pattern: /idempot|idempotency|idempotent/i,
    contextPattern: /billing|plan|permission|yetki|feature flag|tenant|workspace|update|event/i,
    categories: ["architectureTradeoff", "productionRiskReliability"],
    veryStrong: true,
    strength: "hard",
  },
  {
    id: "billing_permission_observability",
    label: "observability / monitoring for billing-permission mismatch",
    pattern: /observability|monitoring|alert|metric|alarm|dashboard|gözlemlenebilirlik/i,
    contextPattern: /billing|plan|permission|yetki|feature flag|tenant|workspace|api|mismatch/i,
    categories: ["productionRiskReliability", "communicationClarity"],
    strength: "hard",
  },
  {
    id: "source_of_truth_subscription",
    label: "source of truth + subscription state",
    pattern: /source of truth|tek kaynak|single source/i,
    contextPattern: /subscription|abonelik|package|paket|state/i,
    categories: ["problemFraming", "architectureTradeoff"],
    veryStrong: true,
    strength: "hard",
  },
  {
    id: "idempotency_payment_event",
    label: "idempotency for payment/package event",
    pattern: /idempot|idempotency|idempotent/i,
    contextPattern: /payment|ödeme|event|paket|package|subscription|abonelik/i,
    categories: ["architectureTradeoff", "productionRiskReliability"],
    veryStrong: true,
    strength: "hard",
  },
  {
    id: "retry_webhook_timeout",
    label: "retry/failure handling for CRM webhook timeout",
    pattern: /retry|timeout|failure|başarısız|basarisiz/i,
    contextPattern: /crm|webhook|event|servis|service/i,
    categories: ["technicalDiagnosis", "productionRiskReliability"],
    strength: "hard",
  },
  {
    id: "subscription_crm_webhook_check",
    label: "subscription state and CRM webhook check",
    pattern: /subscription|abonelik|crm webhook|webhook|ödeme|payment/i,
    contextPattern: /crm|webhook|subscription|abonelik|ödeme|payment/i,
    categories: ["problemFraming", "technicalDiagnosis"],
    strength: "hard",
  },
  {
    id: "audit_correlation",
    label: "audit log / correlation id",
    pattern: /audit|correlation|transaction id|trace id|iz sür|takip/i,
    contextPattern: /log|event|servis|service|crm|payment|ödeme|subscription|abonelik/i,
    categories: ["technicalDiagnosis", "productionRiskReliability"],
    strength: "hard",
  },
  {
    id: "reconciliation",
    label: "reconciliation for inconsistent records",
    pattern: /reconciliation|mutabakat|uzlaştır|tutarsız kayıt|tutarsiz kayit/i,
    contextPattern: /crm|subscription|abonelik|package|paket|state|kayıt|kayit/i,
    categories: ["productionRiskReliability", "teamEnablementStandards"],
    strength: "hard",
  },
  {
    id: "event_ordering_duplicate_late",
    label: "late/duplicate event ordering",
    pattern: /event ordering|sıra|sira|late event|geç event|duplicate|iki kez|lastProcessedEventId|eski state/i,
    contextPattern: /event|payment|ödeme|subscription|abonelik|package|paket|state/i,
    categories: ["architectureTradeoff", "productionRiskReliability"],
    veryStrong: true,
    strength: "hard",
  },
  {
    id: "service_state_data_consistency",
    label: "service state / data consistency",
    pattern: /servis state|service state|state transition|data consistency|veri tutarl|subscription state|abonelik state/i,
    contextPattern: /crm|mobile|mobil|payment|ödeme|package|paket|subscription|abonelik/i,
    categories: ["problemFraming", "technicalDiagnosis"],
    strength: "hard",
  },
  {
    id: "api_contract_request_response",
    label: "API contract / request-response evidence",
    pattern: /api contract|api kontrat|request|response|endpoint/i,
    contextPattern: /crm|payment|ödeme|subscription|abonelik|package|paket|service|servis/i,
    categories: ["technicalDiagnosis", "communicationClarity"],
    strength: "hard",
  },
  {
    id: "operation_customer_impact",
    label: "operation/customer impact",
    pattern: /müşteri|customer|operasyon|operation|kullanıcı|yanlış paket|wrong package|etki/i,
    contextPattern: /crm|mobil|mobile|package|paket|subscription|abonelik|dashboard/i,
    categories: ["problemFraming", "communicationClarity"],
    strength: "soft",
  },
  {
    id: "quick_fix_durable_solution",
    label: "quick fix vs durable solution",
    pattern: /quick fix|hızlı fix|hizli fix|geçici|kalıcı|durable|teknik borç/i,
    contextPattern: /crm|webhook|subscription|abonelik|state|event|servis|service|production|canlı/i,
    categories: ["architectureTradeoff", "teamEnablementStandards"],
    strength: "soft",
  },
  {
    id: "feedback_quality",
    label: "constructive feedback / mentoring",
    pattern: /feedback|geri bildirim|mentor|junior|mid|öğren|öğret|yapıcı|guiding question|sonraki adım/i,
    contextPattern: /kanıt|evidence|örnek|example|review|\bpr\b|code review|neden|risk|adım/i,
    categories: ["reviewFeedbackQuality", "communicationClarity"],
    strength: "soft",
  },
  {
    id: "team_standard_guardrail",
    label: "team standard / guardrail",
    pattern: /guardrail|checklist|pr checklist|review checklist|standard|playbook|learning loop|ekip standard|takım standard/i,
    contextPattern: /review|pr|event|idempot|retry|audit|test|incident|team|ekip/i,
    categories: ["teamEnablementStandards", "reviewFeedbackQuality"],
    strength: "soft",
  },
  {
    id: "frontend_stale_cache",
    label: "stale response / cache / request race",
    pattern: /stale|cache|request race|race condition|request id|abortcontroller|react query|query key/i,
    contextPattern: FRONTEND_CONTEXT,
    categories: ["technicalDiagnosis", "architectureTradeoff"],
    veryStrong: true,
    strength: "hard",
  },
  {
    id: "frontend_metric_freshness",
    label: "metric freshness / partial loading-error",
    pattern: /metric freshness|freshness|partial loading|loading|error state|old data|eski veri/i,
    contextPattern: FRONTEND_CONTEXT,
    categories: ["productionRiskReliability", "problemFraming"],
    strength: "hard",
  },
  {
    id: "generic_production_readiness",
    label: "production readiness / rollout / rollback",
    pattern: /production readiness|rollout|rollback|monitoring|observability|failure mode|risk visibility|risk görünür/i,
    contextPattern: /incident|event|service|servis|crm|dashboard|subscription|abonelik|user|müşteri|team|ekip/i,
    categories: ["productionRiskReliability", "communicationClarity"],
    strength: "hard",
  },
];

export const SENIOR_SHORT_ANSWER_CALIBRATION_FIXTURES = [
  {
    name: "short_precise",
    text: "CRM webhook’u tek başına yeterli garanti değil. Subscription service source of truth olmalı; payment success event’i idempotent işlenmeli, CRM timeout/retry durumları audit log ve reconciliation ile izlenmeli.",
    expectedAnswerClass: "short_precise",
  },
  {
    name: "short_partial",
    text: "Ödeme sonrası subscription kaydı güncellenmiş mi ve CRM webhook başarılı gitmiş mi kontrol ederdim. Sorun webhook tarafında olabilir.",
    expectedAnswerClass: "short_partial",
  },
  {
    name: "short_generic",
    text: "Loglara bakarım, hatayı bulup CRM tarafını düzeltirim.",
    expectedAnswerClass: "short_generic",
  },
  {
    name: "long_generic",
    text: "Bu tarz problemler sistem açısından önemlidir. Öncelikle detaylı şekilde incelenmeli ve doğru ekiplerle birlikte çözülmelidir. Kullanıcı deneyimi korunmalı, teknik borç oluşmamasına dikkat edilmeli ve kalıcı bir çözüm planlanmalıdır. Junior geliştiriciye de bu konuda dikkatli olması gerektiği söylenmelidir.",
    expectedAnswerClass: "long_generic",
  },
  {
    name: "long_strong",
    text: "Bu çözümdeki ana risk, CRM webhook’unun abonelik state’i için source of truth gibi düşünülmesi. Ödeme başarılı olduktan sonra subscription service’in state transition’ı idempotent şekilde işlemesi gerekir. CRM yalnızca bu state’in projection’ı olmalı. Webhook timeout alırsa retry ve audit log ile izlenmeli; event geç veya iki kez gelirse lastProcessedEventId ya da idempotency key ile eski state’in yeni state’i ezmesi engellenmeli. Ayrıca tutarsız kalan kayıtlar için reconciliation job ve operasyon panelinde görünür uyarı gerekir.",
    expectedAnswerClass: "long_strong",
  },
] as const;

export function calibrateSeniorShortAnswers(
  input: SeniorShortAnswerCalibrationInput
): SeniorShortAnswerCalibration {
  const answerAnalyses = input.answers
    .filter((answer) => !isAiTransparencyAnswer(answer.label))
    .map((answer) => analyzeAnswer(answer.label, answer.text, input));
  const matchedAnchorSignals = unique(
    answerAnalyses.flatMap((analysis) => analysis.matchedAnchorSignals)
  );
  const contextualAnchorSignals = unique(
    answerAnalyses.flatMap((analysis) => analysis.contextualAnchorSignals)
  );
  const hardContextualAnchorSignals = unique(
    answerAnalyses.flatMap((analysis) => analysis.hardContextualAnchorSignals)
  );
  const softContextualAnchorSignals = unique(
    answerAnalyses.flatMap((analysis) => analysis.softContextualAnchorSignals)
  );
  const genericJargonSignals = unique(
    answerAnalyses.flatMap((analysis) => analysis.genericJargonSignals)
  );
  let evidenceDensityOverall = densityForSignals(
    hardContextualAnchorSignals.length,
    softContextualAnchorSignals.length
  );
  const answerLevelShortButStrongDetected = answerAnalyses.some(
    (analysis) => analysis.isShortButStrong
  );
  const longButGenericDetected = answerAnalyses.some(
    (analysis) => analysis.isLongButGeneric
  );
  const jargonWithoutContextDetected = answerAnalyses.some(
    (analysis) => analysis.isJargonWithoutContext
  );
  const weakGenericDetected = answerAnalyses.some(
    (analysis) => analysis.isShortButGeneric
  );
  const requiredFollowUp =
    weakGenericDetected ||
    longButGenericDetected ||
    jargonWithoutContextDetected ||
    (contextualAnchorSignals.length < expectedSignalThreshold(input.seniority) &&
      !answerLevelShortButStrongDetected);
  const softFollowUp =
    !requiredFollowUp &&
    answerLevelShortButStrongDetected &&
    contextualAnchorSignals.length >= expectedSignalThreshold(input.seniority);
  const followUpRecommended = requiredFollowUp || softFollowUp;
  const followUpReason = followUpReasonFor({
    weakGenericDetected,
    longButGenericDetected,
    jargonWithoutContextDetected,
    insufficientEvidence:
      contextualAnchorSignals.length < expectedSignalThreshold(input.seniority) &&
      !answerLevelShortButStrongDetected,
    softFollowUp,
  });
  const followUpSeverity: FollowUpSeverity = requiredFollowUp
    ? "required"
    : softFollowUp
      ? "soft"
      : "none";
  const suggestedFollowUpTopics = unique(
    answerAnalyses.flatMap((analysis) => analysis.suggestedFollowUpTopics)
  );
  const overallAnswerClass = classifyOverall({
    answerAnalyses,
    contextualCount: contextualAnchorSignals.length,
    hardContextualCount: hardContextualAnchorSignals.length,
    matchedCount: matchedAnchorSignals.length,
    jargonWithoutContextDetected,
    longButGenericDetected,
    shortButStrongDetected: answerLevelShortButStrongDetected,
  });
  evidenceDensityOverall = applyLongGenericDensityGuardrail({
    scenarioMode: input.scenarioMode,
    overallAnswerClass,
    longButGenericDetected,
    answerAnalyses,
    current: evidenceDensityOverall,
    hardTechnicalAnchorCount: hardContextualAnchorSignals.length,
  });
  const shortButStrongDetected = topLevelShortButStrongDetected({
    answerLevelShortButStrongDetected,
    evidenceDensityOverall,
    followUpSeverity,
    hardTechnicalAnchorCount: hardContextualAnchorSignals.length,
    expectedSignalThreshold: expectedSignalThreshold(input.seniority),
    answerAnalyses,
  });
  const finalOverallAnswerClass =
    overallAnswerClass === "short_precise" && !shortButStrongDetected
      ? hardContextualAnchorSignals.length >= 3
        ? "long_strong"
        : contextualAnchorSignals.length >= 2
          ? "medium_contextual"
          : contextualAnchorSignals.length === 1
            ? "short_partial"
            : "short_generic"
      : overallAnswerClass;

  return {
    enabled: true,
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    seniority: input.seniority ?? "Senior",
    expectedSignalThreshold: expectedSignalThreshold(input.seniority),
    overallAnswerClass: finalOverallAnswerClass,
    totalMatchedAnchorSignals: matchedAnchorSignals.length,
    totalContextualAnchorSignals: contextualAnchorSignals.length,
    matchedAnchorSignals,
    contextualAnchorSignals,
    hardContextualAnchorSignals,
    softContextualAnchorSignals,
    hardTechnicalAnchorCount: hardContextualAnchorSignals.length,
    softProfessionalAnchorCount: softContextualAnchorSignals.length,
    genericJargonSignals,
    evidenceDensityOverall,
    shortAnswerRisk: requiredFollowUp,
    shortButStrongDetected,
    longButGenericDetected,
    jargonWithoutContextDetected,
    followUpRecommended,
    followUpReason,
    followUpSeverity,
    suggestedFollowUpTopics:
      followUpSeverity === "none" ? [] : suggestedFollowUpTopics,
    suggestedMultipleChoiceFollowUps:
      followUpSeverity === "none"
        ? []
        : suggestedMultipleChoiceFollowUps(suggestedFollowUpTopics, input),
    calibrationSummary: summaryFor({
      overallAnswerClass: finalOverallAnswerClass,
      contextualCount: contextualAnchorSignals.length,
      expected: expectedSignalThreshold(input.seniority),
      followUpRecommended,
      followUpSeverity,
    }),
    answerAnalyses,
  };
}

function topLevelShortButStrongDetected(input: {
  answerLevelShortButStrongDetected: boolean;
  evidenceDensityOverall: EvidenceDensity;
  followUpSeverity: FollowUpSeverity;
  hardTechnicalAnchorCount: number;
  expectedSignalThreshold: number;
  answerAnalyses: SeniorAnswerCalibration[];
}) {
  if (!input.answerLevelShortButStrongDetected) return false;
  if (
    (input.evidenceDensityOverall === "low" ||
      input.evidenceDensityOverall === "none") &&
    input.followUpSeverity === "required"
  ) {
    return false;
  }
  const hardSections = input.answerAnalyses.filter(
    (analysis) => analysis.hardContextualAnchorSignals.length > 0
  ).length;
  return (
    input.evidenceDensityOverall === "high" ||
    input.evidenceDensityOverall === "medium" ||
    input.hardTechnicalAnchorCount >= input.expectedSignalThreshold ||
    hardSections >= 3 ||
    input.followUpSeverity !== "required"
  );
}

function analyzeAnswer(
  label: string,
  text: string,
  input: SeniorShortAnswerCalibrationInput
): SeniorAnswerCalibration {
  const normalized = text.trim();
  const answerLengthClass = lengthClass(normalized);
  const matched = ANCHORS.filter((anchor) => anchor.pattern.test(normalized));
  const contextual = matched.filter((anchor) =>
    isContextualAnchor(anchor, normalized, input)
  );
  const genericJargonSignals = GENERIC_JARGON.filter((signal) =>
    signal.pattern.test(normalized) &&
    isGenericJargonWithoutContext(signal.label, contextual)
  ).map((signal) => signal.label);
  const contextualAnchorSignals = contextual.map((anchor) =>
    formatAnchorSignalForDisplay(anchor, input)
  );
  const hardContextualAnchorSignals = contextual
    .filter((anchor) => anchor.strength === "hard")
    .map((anchor) => formatAnchorSignalForDisplay(anchor, input));
  const softContextualAnchorSignals = contextual
    .filter((anchor) => anchor.strength === "soft")
    .map((anchor) => formatAnchorSignalForDisplay(anchor, input));
  const matchedAnchorSignals = matched.map((anchor) =>
    formatAnchorSignalForDisplay(anchor, input)
  );
  const reasoningChainDetected =
    /çünkü|bu yüzden|önce|sonra|eğer|ise|risk|kanıt|doğrula|neden|therefore|because|if/i.test(
      normalized
    ) || contextual.length >= 3;
  const isJargonWithoutContext =
    genericJargonSignals.length >= 2 && contextual.length <= 1;
  const answerClass = answerClassFor({
    answerLengthClass,
    contextualCount: contextual.length,
    hardContextualCount: hardContextualAnchorSignals.length,
    matchedCount: matched.length,
    genericJargonCount: genericJargonSignals.length,
    veryStrongContextual: contextual.some((anchor) => anchor.veryStrong),
    reasoningChainDetected,
    isJargonWithoutContext,
  });
  const evidenceDensity = densityForSignals(
    hardContextualAnchorSignals.length,
    softContextualAnchorSignals.length
  );
  const specificityLevel = specificityFor({
    contextualCount: contextual.length,
    matchedCount: matched.length,
    isJargonWithoutContext,
  });
  const suggestedFollowUpTopics = suggestedTopics({
    contextual,
    matched,
    genericJargonSignals,
    answerClass,
    input,
  });

  return {
    label,
    answerLengthClass,
    answerClass,
    evidenceDensity,
    specificityLevel,
    matchedAnchorSignals,
    contextualAnchorSignals,
    hardContextualAnchorSignals,
    softContextualAnchorSignals,
    genericJargonSignals,
    reasoningChainDetected,
    isShortButStrong: answerClass === "short_precise",
    isShortButGeneric: answerClass === "short_generic",
    isLongButGeneric: answerClass === "long_generic",
    isLongAndStrong: answerClass === "long_strong",
    isJargonWithoutContext,
    followUpRecommended:
      answerClass === "short_partial" ||
      answerClass === "short_generic" ||
      answerClass === "long_generic" ||
      answerClass === "jargon_without_context",
    suggestedFollowUpTopics,
    calibrationNotes: notesFor({
      answerClass,
      contextualCount: contextual.length,
      genericJargonSignals,
      answerLengthClass,
    }),
  };
}

export function isAiTransparencyAnswer(label: string) {
  return /ai|yapay zek|kullandın mı|kullandiysan|nasıl destek aldın|nasil destek aldin/i.test(
    label
  );
}

function isGenericJargonWithoutContext(
  label: string,
  contextualAnchors: AnchorSignal[]
) {
  const contextualIds = new Set(contextualAnchors.map((anchor) => anchor.id));
  if (
    label === "idempotency" &&
    (contextualIds.has("idempotency_payment_event") ||
      contextualIds.has("idempotency_billing_permission"))
  ) {
    return false;
  }
  if (
    label === "source of truth" &&
    (contextualIds.has("source_of_truth_subscription") ||
      contextualIds.has("billing_permission_source_of_truth"))
  ) {
    return false;
  }
  if (
    label === "observability" &&
    (contextualIds.has("generic_production_readiness") ||
      contextualIds.has("billing_permission_observability"))
  ) {
    return false;
  }
  if (
    label === "event-driven architecture" &&
    contextualIds.has("event_ordering_duplicate_late")
  ) {
    return false;
  }
  return true;
}

function followUpReasonFor(input: {
  weakGenericDetected: boolean;
  longButGenericDetected: boolean;
  jargonWithoutContextDetected: boolean;
  insufficientEvidence: boolean;
  softFollowUp: boolean;
}): FollowUpReason {
  if (input.weakGenericDetected) return "weak_generic";
  if (input.jargonWithoutContextDetected) return "jargon_without_context";
  if (input.longButGenericDetected || input.insufficientEvidence) {
    return "insufficient_evidence";
  }
  if (input.softFollowUp) return "optional_deepening";
  return null;
}

function formatAnchorSignalForDisplay(
  anchor: AnchorSignal,
  input: SeniorShortAnswerCalibrationInput
) {
  const context = scenarioContextText(input);
  const isFullstackSaas =
    /fullstack|full-stack/i.test(context) &&
    /saas|billing|permission|feature flag|senior-fullstack-review-state-consistency/i.test(
      context
    );
  const isFintechBackend =
    /backend/i.test(context) &&
    /fintech|ledger|transaction|senior-backend-review-fintech/i.test(context);
  const isLogisticsBackend =
    /backend/i.test(context) &&
    /logistics|shipment|carrier|route/i.test(context);

  if (anchor.id === "subscription_crm_webhook_check") {
    if (isFullstackSaas) return "billing plan / permission state consistency";
    if (isFintechBackend) return "transaction / ledger state consistency";
    if (isLogisticsBackend) return "shipment / carrier status consistency";
  }

  if (anchor.id === "idempotency_payment_event") {
    if (isFintechBackend) return "idempotency for payment callback / transaction event";
    if (isLogisticsBackend) return "idempotency for shipment status / route event";
    if (isFullstackSaas) return "idempotency for billing plan / permission event";
  }

  if (anchor.id === "retry_webhook_timeout") {
    if (isFintechBackend) return "retry/failure handling for payment callback";
    if (isLogisticsBackend) return "retry/failure handling for carrier status update";
    if (isFullstackSaas) return "retry/failure handling for permission update";
  }

  if (anchor.id === "source_of_truth_subscription" && isFullstackSaas) {
    return "source of truth + billing/permission state";
  }

  return anchor.label;
}

function scenarioContextText(input: SeniorShortAnswerCalibrationInput) {
  return [
    input.roleFamily,
    input.sector,
    input.seniority,
    input.rubricProfile,
    input.seniorReviewCaseJson?.caseTitle,
    input.seniorReviewCaseJson?.caseContext,
  ]
    .filter(Boolean)
    .join(" ");
}

function isContextualAnchor(
  anchor: AnchorSignal,
  text: string,
  input: SeniorShortAnswerCalibrationInput
) {
  const roleContext = `${input.roleFamily ?? ""} ${input.sector ?? ""} ${
    input.rubricProfile ?? ""
  }`;
  const fullstackSaasReview =
    /fullstack|full-stack/i.test(roleContext) &&
    /saas|senior-fullstack-review-state-consistency/i.test(roleContext);
  if (fullstackSaasReview && anchor.id === "frontend_stale_cache") {
    return (
      /cache|stale/i.test(text) &&
      FULLSTACK_SAAS_CONTEXT.test(text) &&
      /source of truth|contract|permission|yetki|billing|plan|migration|rollback|audit|correlation|reconciliation|observability|monitoring/i.test(
        text
      )
    );
  }
  if (
    fullstackSaasReview &&
    (anchor.id === "subscription_crm_webhook_check" ||
      anchor.id === "retry_webhook_timeout" ||
      anchor.id === "source_of_truth_subscription" ||
      anchor.id === "service_state_data_consistency")
  ) {
    return false;
  }
  if (/backend|telecom/i.test(roleContext) && anchor.id.startsWith("frontend_")) {
    return false;
  }
  if (anchor.contextPattern?.test(text)) return true;
  if (/backend|telecom/i.test(roleContext)) return BACKEND_CONTEXT.test(text);
  if (/frontend|gaming/i.test(roleContext)) return FRONTEND_CONTEXT.test(text);
  return BACKEND_CONTEXT.test(text) || FRONTEND_CONTEXT.test(text);
}

function answerClassFor(input: {
  answerLengthClass: SeniorAnswerLengthClass;
  contextualCount: number;
  hardContextualCount: number;
  matchedCount: number;
  genericJargonCount: number;
  veryStrongContextual: boolean;
  reasoningChainDetected: boolean;
  isJargonWithoutContext: boolean;
}): SeniorAnswerClass {
  if (input.answerLengthClass === "empty") return "empty";
  if (input.isJargonWithoutContext) return "jargon_without_context";
  const isShort =
    input.answerLengthClass === "very_short" ||
    input.answerLengthClass === "short";
  if (isShort && (input.hardContextualCount >= 2 || input.veryStrongContextual)) {
    return "short_precise";
  }
  if (isShort && (input.hardContextualCount >= 1 || input.contextualCount >= 2)) {
    return "short_partial";
  }
  if (isShort) return "short_generic";
  if (
    (input.answerLengthClass === "long" || input.answerLengthClass === "medium") &&
    input.hardContextualCount <= 1
  ) {
    return "long_generic";
  }
  if (
    (input.answerLengthClass === "long" || input.answerLengthClass === "medium") &&
    input.hardContextualCount >= 2 &&
    input.reasoningChainDetected
  ) {
    return "long_strong";
  }
  if (input.contextualCount >= 2) return "medium_contextual";
  return input.answerLengthClass === "long" ? "long_generic" : "short_partial";
}

function lengthClass(text: string): SeniorAnswerLengthClass {
  const compact = text.replace(/\s+/g, " ").trim();
  if (!compact) return "empty";
  if (compact.length <= 80) return "very_short";
  if (compact.length <= 280) return "short";
  if (compact.length <= 800) return "medium";
  return "long";
}

function densityForSignals(hardContextualCount: number, softContextualCount: number): EvidenceDensity {
  if (hardContextualCount >= 3) return "high";
  if (hardContextualCount >= 2) return "medium";
  if (hardContextualCount === 1) return softContextualCount >= 2 ? "medium-low" : "low";
  if (softContextualCount >= 3) return "low";
  return "none";
}

function specificityFor(input: {
  contextualCount: number;
  matchedCount: number;
  isJargonWithoutContext: boolean;
}): SpecificityLevel {
  if (input.contextualCount >= 3) return "contextual";
  if (input.contextualCount >= 1) return "partial";
  if (input.matchedCount > 0 || input.isJargonWithoutContext) return "generic";
  return "none";
}

function expectedSignalThreshold(seniority?: string) {
  if (/senior|tech lead|staff|principal/i.test(seniority ?? "")) return 3;
  if (/mid/i.test(seniority ?? "")) return 2;
  return 1;
}

function classifyOverall(input: {
  answerAnalyses: SeniorAnswerCalibration[];
  contextualCount: number;
  hardContextualCount: number;
  matchedCount: number;
  jargonWithoutContextDetected: boolean;
  longButGenericDetected: boolean;
  shortButStrongDetected: boolean;
}): SeniorAnswerClass {
  if (input.answerAnalyses.every((analysis) => analysis.answerClass === "empty")) {
    return "empty";
  }
  if (
    input.answerAnalyses.some((analysis) => analysis.isLongAndStrong) &&
    input.hardContextualCount >= 3
  ) {
    return "long_strong";
  }
  if (input.shortButStrongDetected && input.contextualCount >= 2) {
    return "short_precise";
  }
  if (input.longButGenericDetected && input.hardContextualCount < 2) return "long_generic";
  if (input.hardContextualCount >= 3) return "long_strong";
  if (input.jargonWithoutContextDetected) return "jargon_without_context";
  if (input.longButGenericDetected) return "long_generic";
  if (input.contextualCount >= 2) return "medium_contextual";
  if (input.contextualCount === 1) return "short_partial";
  return "short_generic";
}

function applyLongGenericDensityGuardrail(input: {
  scenarioMode?: string;
  overallAnswerClass: SeniorAnswerClass;
  longButGenericDetected: boolean;
  answerAnalyses: SeniorAnswerCalibration[];
  current: EvidenceDensity;
  hardTechnicalAnchorCount: number;
}): EvidenceDensity {
  if (
    input.scenarioMode !== "SENIOR_REVIEW_SIMULATION" ||
    (input.overallAnswerClass !== "long_generic" && !input.longButGenericDetected)
  ) {
    return input.current;
  }

  const lowDensityAnswers = input.answerAnalyses.filter(
    (analysis) =>
      analysis.evidenceDensity === "none" ||
      analysis.evidenceDensity === "low"
  ).length;
  const lowDensityShare =
    input.answerAnalyses.length > 0
      ? lowDensityAnswers / input.answerAnalyses.length
      : 1;

  if (input.hardTechnicalAnchorCount === 0) return "low";
  if (lowDensityShare >= 0.5) return "low";
  if (input.hardTechnicalAnchorCount === 1) return "medium-low";
  return input.current === "high" ? "medium" : input.current;
}

function suggestedTopics(input: {
  contextual: AnchorSignal[];
  matched: AnchorSignal[];
  genericJargonSignals: string[];
  answerClass: SeniorAnswerClass;
  input: SeniorShortAnswerCalibrationInput;
}) {
  const contextualIds = new Set(input.contextual.map((anchor) => anchor.id));
  const matchedIds = new Set(input.matched.map((anchor) => anchor.id));
  const topics: string[] = [];

  if (matchedIds.has("idempotency_payment_event") && !contextualIds.has("idempotency_payment_event")) {
    topics.push("idempotency_depth");
  }
  if (matchedIds.has("source_of_truth_subscription") && !contextualIds.has("source_of_truth_subscription")) {
    topics.push("source_of_truth_depth");
  }
  if (
    input.answerClass === "short_generic" ||
    input.answerClass === "long_generic"
  ) {
    topics.push("first_evidence_to_collect");
  }
  if (!contextualIds.has("audit_correlation")) topics.push("audit_correlation");
  if (!contextualIds.has("reconciliation")) topics.push("reconciliation");
  if (input.genericJargonSignals.length >= 2 && input.contextual.length < 2) {
    topics.push("jargon_context");
  }
  return unique(topics).slice(0, 4);
}

function suggestedMultipleChoiceFollowUps(
  topics: string[],
  input: SeniorShortAnswerCalibrationInput
): SuggestedMultipleChoiceFollowUp[] {
  const optionSet = followUpOptionSet(input);
  return topics.map((topic) => {
    if (topic === "idempotency_depth") {
      return {
        topic,
        question:
          "Bu akışta idempotency tasarımını en çok hangi iki risk için kullanırsınız?",
        options: optionSet,
      };
    }
    if (topic === "source_of_truth_depth") {
      return {
        topic,
        question: "Bu senaryoda karar sahibi state hangi kaynak olmalı ve neden?",
        options: optionSet,
      };
    }
    return {
      topic,
      question:
        "Bu problemi ilk doğrulamak için hangi iki kanıtı toplardınız?",
      options: optionSet,
    };
  });
}

function followUpOptionSet(input: SeniorShortAnswerCalibrationInput) {
  const context = scenarioContextText(input);

  if (/logistics|shipment|carrier|route/i.test(context)) {
    return [
      "Carrier API response",
      "Internal shipment status kaydı",
      "Route update event record",
      "ETA calculation input/output",
      "Job/retry log",
      "UI renk/stil ayarları",
    ];
  }

  if (/fintech|ledger|transaction/i.test(context)) {
    return [
      "Payment provider callback log",
      "Transaction state kaydı",
      "Ledger entry",
      "Idempotency key / duplicate event kaydı",
      "Audit/correlation id",
      "UI renk/stil ayarları",
    ];
  }

  if (
    /fullstack|full-stack/i.test(context) &&
    /saas|billing|permission|feature flag/i.test(context)
  ) {
    return [
      "Billing plan state kaydı",
      "Permission endpoint response",
      "Feature flag state",
      "Correlation/request id",
      "Migration/backfill sonucu",
      "UI renk/stil ayarları",
    ];
  }

  if (/frontend/i.test(context) && /saas|dashboard|filter|component/i.test(context)) {
    return [
      "API response payload",
      "Component state",
      "Active filter/query params",
      "Loading/error state transition",
      "Stale request id / request order",
      "UI renk/stil ayarları",
    ];
  }

  return [
    "Payment success event log",
    "Subscription state kaydı",
    "CRM webhook response",
    "UI renk/stil ayarları",
    "Correlation/transaction id akışı",
  ];
}

function notesFor(input: {
  answerClass: SeniorAnswerClass;
  contextualCount: number;
  genericJargonSignals: string[];
  answerLengthClass: SeniorAnswerLengthClass;
}) {
  const notes: string[] = [];
  if (input.answerClass === "short_precise") {
    notes.push("Kısa ama bağlamsal senior teknik sinyal veriyor; uzunluk nedeniyle cezalandırılmamalı.");
  }
  if (input.answerClass === "short_generic") {
    notes.push("Cevap kısa ve genel; senaryo bağlamındaki teknik riskler açılmalı.");
  }
  if (input.answerClass === "long_generic") {
    notes.push("Cevap uzun olsa da bağlamsal anchor sinyali sınırlı; uzunluk skor şişirmemeli.");
  }
  if (input.answerClass === "jargon_without_context") {
    notes.push("Teknik jargon var; senaryo bağlamındaki risk ve karar gerekçesine yeterince bağlanmıyor.");
  }
  if (input.contextualCount === 0 && input.answerLengthClass !== "empty") {
    notes.push("Contextual anchor sinyali bulunmadı.");
  }
  return notes;
}

function summaryFor(input: {
  overallAnswerClass: SeniorAnswerClass;
  contextualCount: number;
  expected: number;
  followUpRecommended: boolean;
  followUpSeverity: FollowUpSeverity;
}) {
  if (input.overallAnswerClass === "short_precise") {
    return "Kısa ama nokta atışı senior teknik sinyal var; görüşmede yalnızca derinleştirme önerilir.";
  }
  if (input.overallAnswerClass === "long_strong") {
    return "Birden fazla bağlamsal senior anchor sinyali var; teknik liderlik sinyali güçlü.";
  }
  if (input.overallAnswerClass === "jargon_without_context") {
    return "Senior jargon var ancak senaryo bağlamına bağlanması görüşmede doğrulanmalı.";
  }
  if (input.contextualCount < input.expected) {
    return "Senior beklenen bağlamsal sinyal eşiği tam karşılanmadı; follow-up önerilir.";
  }
  return input.followUpRecommended
    ? "Senior sinyal var; bazı karar gerekçeleri görüşmede derinleştirilmeli."
    : "Senior kısa cevap kalibrasyonu olumlu.";
}

function unique(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}
