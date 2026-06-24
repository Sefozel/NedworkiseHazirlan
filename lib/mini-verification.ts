import type {
  CandidateApplication,
  MiniVerificationPriority,
} from "@/types";

export type VerificationType =
  | "standard_top_candidate_review"
  | "evidence_gap"
  | "ownership_risk"
  | "technical_inconsistency"
  | "technical_evidence_missing"
  | "senior_review_validation"
  | "not_required";

export type VerificationReasonCategory =
  | "standard_review"
  | "github_or_project_evidence_gap"
  | "ownership_missing"
  | "ownership_weak"
  | "technical_ownership_mismatch"
  | "technical_evidence_weak"
  | "insufficient_technical_evidence"
  | "senior_signal_validation"
  | "not_required";

export type VerificationPolicy = {
  verificationRecommended: boolean;
  verificationType: VerificationType;
  verificationLabel:
    | "Gözden geçir"
    | "Kısa teyit"
    | "Doğrulama gerekli"
    | "Görüşmede derinleştir"
    | "Standart kontrol"
    | "Gerek yok";
  verificationReasonCategory: VerificationReasonCategory;
  reason: string;
  isStandardTopCandidateReview: boolean;
  isRiskBasedVerification: boolean;
};

export type MiniVerificationListSignal = {
  label: VerificationPolicy["verificationLabel"];
  tone: "danger" | "warning" | "info" | "muted";
  reason: string;
  required: boolean;
  priority: MiniVerificationPriority;
  policy: VerificationPolicy;
};

export function hasOwnershipFollowUp(candidate: CandidateApplication) {
  const followUp = candidate.technicalFollowUp;
  return Boolean(
    candidate.dynamicFollowUpAnswers?.some((answer) => answer.answer.trim()) ||
    followUp.criticalDecision?.trim() ||
      followUp.tradeoffChoice?.trim() ||
      followUp.reproductionPlan?.trim()
  );
}

export function miniVerificationTooltipLines(
  candidate: CandidateApplication,
  evaluatedRank?: number
) {
  const signal = miniVerificationListSignal(candidate, evaluatedRank);
  if (candidate.status !== "evaluated") return [signal.reason];

  const policy = miniVerificationPolicy(candidate, evaluatedRank);
  return unique([
    policy.reason,
    policy.isStandardTopCandidateReview
      ? "Bu bir risk işareti değil; üst adaylar arasında daha sağlıklı karar vermek için önerilir."
      : "",
    policy.isRiskBasedVerification
      ? "Teknik görüşmede netleştirilmesi gereken sinyal farkı var."
      : "",
    statusLine(candidate),
  ])
    .filter(Boolean)
    .slice(0, 4);
}

export function miniVerificationListSignal(
  candidate: CandidateApplication,
  evaluatedRank?: number
): MiniVerificationListSignal {
  if (candidate.status !== "evaluated") {
    return {
      label: "Gerek yok",
      tone: "muted",
      reason: "Değerlendirme bekliyor",
      required: false,
      priority: "LOW",
      policy: {
        verificationRecommended: false,
        verificationType: "not_required",
        verificationLabel: "Gerek yok",
        verificationReasonCategory: "not_required",
        reason: "Değerlendirme bekliyor",
        isStandardTopCandidateReview: false,
        isRiskBasedVerification: false,
      },
    };
  }

  const evaluation = candidate.evaluation;
  if (candidate.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION") {
    const policy = miniVerificationPolicy(candidate, evaluatedRank);
    return {
      label: policy.verificationLabel,
      tone: policy.isRiskBasedVerification ? "danger" : "info",
      reason: policy.reason,
      required: evaluation.miniVerificationRequired,
      priority: evaluation.miniVerificationPriority,
      policy,
    };
  }

  const isTop30 = typeof evaluatedRank === "number" && evaluatedRank <= 30;
  const missingFollowUp =
    !hasOwnershipFollowUp(candidate) ||
    evaluation.scoreBreakdown.ownershipScore == null;
  const required = evaluation.miniVerificationRequired || isTop30;
  const priority = effectivePriority(
    evaluation.miniVerificationPriority,
    isTop30,
    evaluation.miniVerificationRequired
  );

  if (!required) {
    const policy = miniVerificationPolicy(candidate, evaluatedRank);
    return {
      label: policy.verificationLabel,
      tone: "muted",
      reason: policy.reason,
      required: false,
      priority,
      policy,
    };
  }

  const policy = miniVerificationPolicy(candidate, evaluatedRank);
  const tone = policy.isRiskBasedVerification
    ? "danger"
    : policy.verificationType === "evidence_gap"
    ? "warning"
    : "info";

  return {
    label: policy.verificationLabel,
    tone,
    reason: policy.reason,
    required,
    priority,
    policy,
  };
}

export function miniVerificationPolicy(
  candidate: CandidateApplication,
  evaluatedRank?: number
): VerificationPolicy {
  if (candidate.status !== "evaluated") {
    return {
      verificationRecommended: false,
      verificationType: "not_required",
      verificationLabel: "Gerek yok",
      verificationReasonCategory: "not_required",
      reason: "Değerlendirme bekliyor",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: false,
    };
  }

  const evaluation = candidate.evaluation;
  if (candidate.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION") {
    const riskBased =
      (evaluation.scoreBreakdown.technicalScenarioScore ?? 0) < 61 ||
      evaluation.evidenceConfidence === "LOW";
    return {
      verificationRecommended: true,
      verificationType: "senior_review_validation",
      verificationLabel: riskBased
        ? "Doğrulama gerekli"
        : "Görüşmede derinleştir",
      verificationReasonCategory: riskBased
        ? "technical_evidence_weak"
        : "senior_signal_validation",
      reason:
        evaluation.miniVerificationReason.trim() ||
        "Senior review kararları canlı görüşmede feedback, trade-off ve production readiness üzerinden derinleştirilmelidir.",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: riskBased,
    };
  }

  const isTop30 = typeof evaluatedRank === "number" && evaluatedRank <= 30;
  const ownershipScore = evaluation.scoreBreakdown.ownershipScore;
  const technicalScore = evaluation.scoreBreakdown.technicalScenarioScore;
  const missingFollowUp =
    !hasOwnershipFollowUp(candidate) || ownershipScore == null;
  const ownershipWeak =
    typeof ownershipScore === "number" && ownershipScore < 45;
  const technicalOwnershipMismatch =
    typeof technicalScore === "number" &&
    typeof ownershipScore === "number" &&
    technicalScore < 60 &&
    ownershipScore >= 65;
  const githubEvidenceGap = /github|proje katkısı|otomatik doğrulanmad/i.test(
    evaluation.miniVerificationReason
  );
  const recommended = evaluation.miniVerificationRequired || isTop30;

  if (!recommended) {
    return {
      verificationRecommended: false,
      verificationType: "not_required",
      verificationLabel: "Gerek yok",
      verificationReasonCategory: "not_required",
      reason: "Ek kısa teknik teyit önerisi üretilmedi.",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: false,
    };
  }

  if (technicalOwnershipMismatch) {
    return {
      verificationRecommended: true,
      verificationType: "technical_inconsistency",
      verificationLabel: "Doğrulama gerekli",
      verificationReasonCategory: "technical_ownership_mismatch",
      reason:
        "İlk teknik cevap ile follow-up cevapları arasında derinlik farkı var; adayın problemi uçtan uca açıklaması önerilir.",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }

  if (ownershipWeak) {
    return {
      verificationRecommended: true,
      verificationType: "ownership_risk",
      verificationLabel: "Doğrulama gerekli",
      verificationReasonCategory: "ownership_weak",
      reason:
        "Teknik cevap güçlü görünse de çözümü kendi cümleleriyle açıklama seviyesi doğrulanmalıdır.",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: true,
    };
  }

  if (missingFollowUp) {
    return {
      verificationRecommended: true,
      verificationType: "evidence_gap",
      verificationLabel: "Kısa teyit",
      verificationReasonCategory: "ownership_missing",
      reason:
        "Follow-up/çözümü sahiplenme henüz ölçülmediği için kısa teknik teyit önerilir.",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: false,
    };
  }

  if (isTop30) {
    return {
      verificationRecommended: true,
      verificationType: "standard_top_candidate_review",
      verificationLabel: "Gözden geçir",
      verificationReasonCategory: "standard_review",
      reason:
        "İlk 30 aday havuzunda olduğu için kısa teknik doğrulama önerilir. Bu bir risk işareti değil; üst adaylar arasında daha sağlıklı karar vermek için önerilir.",
      isStandardTopCandidateReview: true,
      isRiskBasedVerification: false,
    };
  }

  if (githubEvidenceGap) {
    return {
      verificationRecommended: true,
      verificationType: "evidence_gap",
      verificationLabel: "Kısa teyit",
      verificationReasonCategory: "github_or_project_evidence_gap",
      reason:
        "GitHub/proje katkısı otomatik doğrulanmadığı için teknik görüşmede kısa teyit önerilir.",
      isStandardTopCandidateReview: false,
      isRiskBasedVerification: false,
    };
  }

  return {
    verificationRecommended: true,
    verificationType: "evidence_gap",
    verificationLabel: "Standart kontrol",
    verificationReasonCategory: "standard_review",
    reason:
      evaluation.miniVerificationReason.trim() ||
      "Adayın yazılı kanıtlarını kendi cümleleriyle açıklaması kısa teknik teyitte kontrol edilebilir.",
    isStandardTopCandidateReview: false,
    isRiskBasedVerification: false,
  };
}

function effectivePriority(
  priority: MiniVerificationPriority,
  isTop30: boolean,
  required: boolean
): MiniVerificationPriority {
  if (priority === "HIGH") return "HIGH";
  if (isTop30) return required ? priority : "MEDIUM";
  return priority;
}

function statusLine(candidate: CandidateApplication) {
  const evaluation = candidate.evaluation;
  if (evaluation.miniVerificationStatus === "NOT_INVITED") {
    return "Durum: Henüz davet edilmedi.";
  }
  if (evaluation.miniVerificationStatus === "INVITED") {
    return "Durum: Davet edildi.";
  }
  return "Durum: Tamamlandı.";
}

function unique(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}
