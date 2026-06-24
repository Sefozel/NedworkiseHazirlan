import type {
  AiNarrativeOutput,
  AiNarrativeInput,
} from "@/lib/neda-human-report/ai-narrative/types";
import {
  buildQuestionTargets,
  isGenericInterviewQuestionSet,
  questionMatchesTarget,
} from "@/lib/neda-human-report/interview-questions";

type ValidationResult = {
  valid: boolean;
  warnings: string[];
  sanitizedOutput?: AiNarrativeOutput;
};

const FORBIDDEN_LANGUAGE = [
  /kesinlikle/i,
  /kanıtlandı/i,
  /başarısız/i,
  /yetersiz/i,
  /zayıf aday/i,
  /AI kullanmış olabilir/i,
  /şüpheli/i,
  /riskli kişi/i,
  /güvenilmez/i,
  /senior değil/i,
  /işe alınmalı/i,
  /işe alınmamalı/i,
  /diğer adaylardan daha iyi/i,
  /diğer adaylardan daha güçlü/i,
];

const WEAK_OVERCLAIMS = [
  /güçlü senior/i,
  /teknik sinyal güçlü/i,
  /hemen görüşülmeli/i,
  /çok güçlü aday/i,
  /production readiness güçlü/i,
];

const POOL_COMPARISON_LANGUAGE = [
  /benzer puandaki adaylara göre/i,
  /benzer puandaki adaylara kıyasla/i,
  /diğer adaylara kıyasla/i,
  /aday havuzuna göre/i,
  /havuzdaki adaylara göre/i,
  /shortlist içindeki diğer adaylara göre/i,
  /diğer adaylardan daha/i,
  /benzer adaylara göre/i,
  /benzer segmentteki adaylardan daha/i,
  /puan bandındaki adaylara göre/i,
];

const ABSTRACT_POSITIVE_SIGNAL = [
  /güçlü şekilde mevcut/i,
  /rol bağlamıyla uyumlu teknik kararlar/i,
  /anlamlı teknik sinyaller/i,
  /uygun teknik kanıtlar bulunmakta/i,
];

const CONCRETE_EVIDENCE_TERMS =
  /source of truth|rollback|reconciliation|idempotency|retry|duplicate|log|API|DB|veri modeli|service state|permission state|feature flag|billing plan|transaction|ledger|payment callback|shipment|carrier|ETA|route|cache|stale|component|loading|error|monitoring|audit|correlation|contract|webhook|event/i;

export function validateAiNarrativeOutput(
  output: unknown,
  context: AiNarrativeInput
): ValidationResult {
  const warnings: string[] = [];
  if (!isOutputShape(output)) {
    return {
      valid: false,
      warnings: ["AI narrative output required fields are missing or malformed."],
    };
  }

  const sanitizedOutput = sanitizeLength(output, warnings, context);
  const text = JSON.stringify(sanitizedOutput);

  if (FORBIDDEN_LANGUAGE.some((pattern) => pattern.test(text))) {
    warnings.push("AI narrative output contains forbidden language.");
  }

  if (
    !hasPoolComparisonData(context) &&
    POOL_COMPARISON_LANGUAGE.some((pattern) => pattern.test(text))
  ) {
    warnings.push("AI narrative output uses pool comparison without pool data.");
  }

  if (isWeakOrGeneric(context) && WEAK_OVERCLAIMS.some((pattern) => pattern.test(text))) {
    warnings.push("AI narrative output overclaims a low-evidence candidate.");
  }

  if (isStrongCandidate(context) && /teknik kanıt sınırlı|karar derinliği sınırlı/i.test(text)) {
    warnings.push("AI narrative output underclaims a high-evidence candidate.");
  }

  const leakageWarning = sectorLeakageWarning(text, context);
  if (leakageWarning) warnings.push(leakageWarning);

  const abstractSignal = sanitizedOutput.positiveSignals.find(isAbstractPositiveSignal);
  if (abstractSignal) {
    warnings.push("AI narrative positive signals must describe concrete evidence.");
  }

  if (
    sanitizedOutput.recommendedInterviewQuestions.some(
      (question) => !/[?？]$/.test(question.trim())
    )
  ) {
    warnings.push("Recommended interview questions must be written as questions.");
  }

  if (isGenericInterviewQuestionSet(sanitizedOutput.recommendedInterviewQuestions)) {
    warnings.push("Recommended interview questions are too generic.");
  }

  const questionTargets = buildQuestionTargets(context.humanReportInput, {
    primaryNarrativeLens: context.deterministicHumanReport.primaryNarrativeLens,
    secondaryNarrativeLens: context.deterministicHumanReport.secondaryNarrativeLens,
    positiveSignals: context.deterministicHumanReport.positiveSignals,
    mainRisks: context.deterministicHumanReport.mainRisks,
    firstVerificationPoint: context.deterministicHumanReport.firstVerificationPoint,
  });
  const coveredTargets = questionTargets.filter((target) =>
    sanitizedOutput.recommendedInterviewQuestions.some((question) =>
      questionMatchesTarget(question, target)
    )
  );
  const minimumCoverage = isWeakOrGeneric(context) ? 1 : 2;
  if (coveredTargets.length < minimumCoverage) {
    warnings.push("Recommended interview questions do not cover enough candidate-specific targets.");
  }

  return {
    valid: warnings.length === 0,
    warnings,
    sanitizedOutput: warnings.length === 0 ? sanitizedOutput : undefined,
  };
}

function isOutputShape(value: unknown): value is AiNarrativeOutput {
  if (!isRecord(value)) return false;
  return (
    nonEmptyString(value.humanSummary) &&
    nonEmptyString(value.thinkingStyle) &&
    nonEmptyString(value.firstVerificationPoint) &&
    nonEmptyString(value.voiceInterviewContext) &&
    nonEmptyString(value.finalRecommendationReasoning) &&
    validStringArray(value.positiveSignals, 2, 5) &&
    validStringArray(value.mainRisks, 2, 5) &&
    validStringArray(value.recommendedInterviewQuestions, 3, 5) &&
    validStringArray(value.doNotOverclaim, 1, 6) &&
    isRecord(value.segmentReasoning) &&
    nonEmptyString(value.segmentReasoning.summary) &&
    nonEmptyString(value.segmentReasoning.interpretation) &&
    isRecord(value.selectionReasoning) &&
    nonEmptyString(value.selectionReasoning.reason) &&
    (value.selectionReasoning.whyWorthReviewing === undefined ||
      nonEmptyString(value.selectionReasoning.whyWorthReviewing))
  );
}

function sanitizeLength(
  output: AiNarrativeOutput,
  warnings: string[],
  context: AiNarrativeInput
): AiNarrativeOutput {
  if (countSentences(output.humanSummary) > 4) {
    warnings.push("humanSummary must be at most 4 sentences.");
  }
  if (output.humanSummary.length > 700) {
    warnings.push("humanSummary was too long for company summary display.");
  }

  return {
    ...output,
    humanSummary: truncateWithWarning(output.humanSummary, 700, "humanSummary", warnings),
    thinkingStyle: truncateWithWarning(output.thinkingStyle, 650, "thinkingStyle", warnings),
    mainRisks: sanitizeMainRiskOrder(output.mainRisks, context),
    firstVerificationPoint: truncateWithWarning(
      output.firstVerificationPoint,
      350,
      "firstVerificationPoint",
      warnings
    ),
    voiceInterviewContext: truncateWithWarning(
      output.voiceInterviewContext,
      650,
      "voiceInterviewContext",
      warnings
    ),
    segmentReasoning: {
      summary: truncateWithWarning(
        output.segmentReasoning.summary,
        700,
        "segmentReasoning.summary",
        warnings
      ),
      interpretation: truncateWithWarning(
        output.segmentReasoning.interpretation,
        700,
        "segmentReasoning.interpretation",
        warnings
      ),
    },
    selectionReasoning: {
      reason: truncateWithWarning(
        output.selectionReasoning.reason,
        700,
        "selectionReasoning.reason",
        warnings
      ),
      whyWorthReviewing: output.selectionReasoning.whyWorthReviewing
        ? truncateWithWarning(
            output.selectionReasoning.whyWorthReviewing,
            500,
            "selectionReasoning.whyWorthReviewing",
            warnings
          )
        : undefined,
    },
    finalRecommendationReasoning: truncateWithWarning(
      output.finalRecommendationReasoning,
      600,
      "finalRecommendationReasoning",
      warnings
    ),
  };
}

function isWeakOrGeneric(context: AiNarrativeInput) {
  const input = context.humanReportInput;
  return (
    input.weakMixedGenericCapApplied ||
    input.longGenericCapApplied ||
    input.shortAnswerCalibration?.evidenceDensityOverall === "low" ||
    input.segment === "C" ||
    input.segment === "D"
  );
}

function isStrongCandidate(context: AiNarrativeInput) {
  const input = context.humanReportInput;
  return (
    context.deterministicHumanReport.primaryNarrativeLens === "strong_consistent" &&
    input.segment === "A" &&
    input.shortAnswerCalibration?.evidenceDensityOverall === "high"
  );
}

function sectorLeakageWarning(text: string, context: AiNarrativeInput) {
  const sector = context.humanReportInput.sector ?? "";
  const roleFamily = context.humanReportInput.roleFamily ?? "";
  if (/saas/i.test(sector) && /CRM webhook|subscription package|telecom paket/i.test(text)) {
    return "AI narrative output leaks Telecom/CRM language into SaaS context.";
  }
  if (/fintech/i.test(sector) && /CRM|abonelik paketi|permission contract/i.test(text)) {
    return "AI narrative output leaks non-Fintech language into Fintech context.";
  }
  if (/logistics/i.test(sector) && /CRM|billing plan|permission contract|subscription/i.test(text)) {
    return "AI narrative output leaks non-Logistics language into Logistics context.";
  }
  if (
    (/gaming/i.test(sector) || /frontend/i.test(roleFamily)) &&
    /CRM|ledger|subscription/i.test(text)
  ) {
    return "AI narrative output leaks backend sector language into Frontend/Gaming context.";
  }
  if (
    /telecom/i.test(sector) &&
    /CRM|payment|ödeme|subscription|abonelik/i.test(text) &&
    !inputContainsAny(context, [/CRM/i, /payment|ödeme/i, /subscription|abonelik/i])
  ) {
    return "AI narrative output invents Telecom CRM/payment/subscription entities not present in input.";
  }
  return undefined;
}

function truncateWithWarning(
  value: string,
  maxLength: number,
  field: string,
  warnings: string[]
) {
  if (value.length <= maxLength) return value;
  warnings.push(`${field} was too long and was truncated.`);
  return `${value.slice(0, maxLength - 3)}...`;
}

function countSentences(value: string) {
  return value
    .split(/[.!?]+/)
    .map((part) => part.trim())
    .filter(Boolean).length;
}

function isAbstractPositiveSignal(value: string) {
  return (
    ABSTRACT_POSITIVE_SIGNAL.some((pattern) => pattern.test(value)) &&
    !CONCRETE_EVIDENCE_TERMS.test(value)
  );
}

function hasPoolComparisonData(_context: AiNarrativeInput) {
  return false;
}

function sanitizeMainRiskOrder(items: string[], context: AiNarrativeInput) {
  if (!isStrongCandidate(context)) return items;
  const dedupedFeedback: string[] = [];
  const sorted = [...items].sort((a, b) => riskPriority(a) - riskPriority(b));
  return sorted.filter((item) => {
    if (riskPriority(item) !== 8) return true;
    if (dedupedFeedback.length > 0) return false;
    dedupedFeedback.push(item);
    return true;
  });
}

function riskPriority(value: string) {
  const text = value.toLocaleLowerCase("tr-TR");
  if (/source of truth|doğru kabul|ana kayıt|ana servis/.test(text)) return 1;
  if (/rollback|geri alma/.test(text)) return 2;
  if (/reconciliation|kayıtları karşılaştır|tutarsızlığı düzelt/.test(text)) return 3;
  if (/idempotency|retry|duplicate/.test(text)) return 4;
  if (/production|incident|canlı ortam|gerçek proje/.test(text)) return 5;
  if (/service state|api response|db state|cache|permission state|feature flag|billing plan|yetki durumu/.test(text)) return 6;
  if (/github|proje|katkı/.test(text)) return 7;
  if (/feedback|iletişim|öğretici|junior|mid|ekip standardı/.test(text)) return 8;
  return 9;
}

function inputContainsAny(context: AiNarrativeInput, patterns: RegExp[]) {
  const inputText = JSON.stringify({
    scenario: context.humanReportInput.scenarioMetadata,
    answers: context.humanReportInput.candidateAnswers,
    strongSignals: context.humanReportInput.strongSignals,
    weakSignals: context.humanReportInput.weakSignals,
    missingSignals: context.humanReportInput.missingSignals,
  });
  return patterns.some((pattern) => pattern.test(inputText));
}

function validStringArray(value: unknown, min: number, max: number) {
  return (
    Array.isArray(value) &&
    value.length >= min &&
    value.length <= max &&
    value.every(nonEmptyString)
  );
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
