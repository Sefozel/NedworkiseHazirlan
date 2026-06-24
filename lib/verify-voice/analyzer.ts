import type {
  VerifyVoiceAnalysis,
  VerifyVoiceContext,
  VerifyVoiceLevel,
  VerifyVoiceQuestion,
  VerifyVoiceReport,
  VerifyVoiceTranscriptTurn,
} from "@/lib/verify-voice/types";

const HARD_EVIDENCE_TERMS = [
  /source of truth|tek kaynak|karar sahibi/i,
  /idempot|duplicate|iki kez/i,
  /audit|correlation|request id|transaction id/i,
  /reconciliation|mutabakat|backfill/i,
  /rollback|compensating/i,
  /monitoring|observability|alert|metric/i,
  /api contract|permission endpoint|contract/i,
  /ledger|transaction state/i,
  /carrier api|shipment status|route event|eta/i,
  /feature flag|billing plan/i,
];

const GENERIC_TERMS = [
  /test ederim/i,
  /kontrol ederim/i,
  /ekiplerle/i,
  /daha dikkatli/i,
  /genel olarak/i,
];

export function analyzeVerifyVoiceSession(input: {
  context: VerifyVoiceContext;
  questions: VerifyVoiceQuestion[];
  transcript: VerifyVoiceTranscriptTurn[];
  skippedQuestionIds?: string[];
  provider: "mock" | "openai_realtime" | "gemini_live";
}): { analysis: VerifyVoiceAnalysis; report: VerifyVoiceReport } {
  const candidateText = input.transcript
    .filter((turn) => turn.speaker === "candidate")
    .map((turn) => turn.text)
    .join("\n");
  const hardEvidenceCount = HARD_EVIDENCE_TERMS.filter((pattern) =>
    pattern.test(candidateText)
  ).length;
  const genericCount = GENERIC_TERMS.filter((pattern) =>
    pattern.test(candidateText)
  ).length;
  const skippedCount = input.skippedQuestionIds?.length ?? 0;

  const evidenceLevel = levelForEvidence(hardEvidenceCount, genericCount);
  const ownershipLevel =
    skippedCount > 0
      ? "needs_review"
      : hardEvidenceCount >= 3
        ? "high"
        : hardEvidenceCount >= 1
          ? "medium"
          : "low";
  const clarityLevel: VerifyVoiceLevel =
    candidateText.length > 240 && genericCount <= 2
      ? "high"
      : candidateText.length > 80
        ? "medium"
        : "needs_review";
  const consistencyLevel: VerifyVoiceLevel =
    evidenceLevel === "high"
      ? "high"
      : evidenceLevel === "medium"
        ? "medium"
        : "needs_review";

  const openQuestions = buildOpenQuestions({
    questions: input.questions,
    skippedQuestionIds: input.skippedQuestionIds ?? [],
    hardEvidenceCount,
    genericCount,
    context: input.context,
  });
  const recommendedInterviewQuestions = buildRecommendedQuestions(
    input.context,
    openQuestions
  );
  const verifiedStrengths = buildVerifiedStrengths(hardEvidenceCount, candidateText);
  const summary = summaryFor({
    evidenceLevel,
    ownershipLevel,
    skippedCount,
    genericCount,
  });

  const analysis: VerifyVoiceAnalysis = {
    writtenSpokenConsistency: {
      level: consistencyLevel,
      reason:
        consistencyLevel === "high"
          ? "Sözlü cevap yazılı teknik kararları somut kanıtlarla destekliyor."
          : "Sözlü cevap yazılı cevaptaki bazı kararları açıyor; kalan noktalar görüşmede doğrulanmalı.",
    },
    ownershipConfidence: {
      level: ownershipLevel,
      reason:
        ownershipLevel === "high"
          ? "Aday yazılı kararlarını sözlü olarak sahiplenebiliyor."
          : "Adayın bazı kararları sözlü olarak daha somut açıklaması gerekiyor.",
    },
    evidenceExplanation: {
      level: evidenceLevel,
      reason:
        evidenceLevel === "high"
          ? "Sözlü cevapta birden fazla somut teknik kanıt yer alıyor."
          : "Sözlü cevapta teknik kanıt yoğunluğu sınırlı veya genel kalıyor.",
    },
    followupHandling: {
      level: skippedCount > 0 ? "needs_review" : hardEvidenceCount >= 2 ? "medium" : "low",
      reason:
        skippedCount > 0
          ? "En az bir soru geçildi; görüşmede bu alan tekrar açılmalı."
          : "Follow-up cevapları ana kararları sınırlı da olsa açıklıyor.",
    },
    communicationClarity: {
      level: clarityLevel,
      reason:
        clarityLevel === "high"
          ? "Cevaplar anlaşılır ve karar akışı takip edilebilir."
          : "Cevaplar anlaşılır olsa da teknik gerekçe daha net yapılandırılmalı.",
    },
    verifiedStrengths,
    openQuestions,
    recommendedInterviewQuestions,
    summary,
  };

  return {
    analysis,
    report: buildReport({
      analysis,
      provider: input.provider,
      context: input.context,
      candidateText,
    }),
  };
}

function levelForEvidence(
  hardEvidenceCount: number,
  genericCount: number
): VerifyVoiceLevel {
  if (hardEvidenceCount >= 4 && genericCount <= 2) return "high";
  if (hardEvidenceCount >= 2) return "medium";
  if (hardEvidenceCount >= 1 && genericCount <= 2) return "medium";
  return "low";
}

function buildOpenQuestions(input: {
  questions: VerifyVoiceQuestion[];
  skippedQuestionIds: string[];
  hardEvidenceCount: number;
  genericCount: number;
  context: VerifyVoiceContext;
}) {
  const open: string[] = [];
  for (const questionId of input.skippedQuestionIds) {
    const question = input.questions.find((item) => item.id === questionId);
    open.push(
      question?.targetEvidenceArea
        ? `${question.targetEvidenceArea} sözlü doğrulamada geçildi.`
        : "Geçilen soru görüşmede tekrar doğrulanmalı."
    );
  }
  if (input.hardEvidenceCount < 2) {
    open.push("Somut teknik kanıt ve karar kriteri görüşmede açılmalı.");
  }
  if (input.genericCount >= 2) {
    open.push("Genel ifadeler tekrarlandı; yeni teknik kanıt eklenip eklenemediği doğrulanmalı.");
  }
  return unique(open);
}

function buildRecommendedQuestions(
  context: VerifyVoiceContext,
  openQuestions: string[]
) {
  const base =
    /saas|billing|permission/i.test(context.sector ?? context.templateId ?? "")
      ? [
          "Billing plan ile permission endpoint arasında source of truth neresi olmalı?",
          "Rollback gerektiğinde hangi migration/backfill adımını durdururdun?",
        ]
      : /fintech|ledger|transaction/i.test(context.sector ?? context.templateId ?? "")
        ? [
            "Duplicate payment callback geldiğinde ledger tutarlılığını nasıl korurdun?",
            "Audit/correlation id ile hangi kayıtları bağlardın?",
          ]
        : /logistics|shipment|carrier/i.test(context.sector ?? context.templateId ?? "")
          ? [
              "Carrier API response ile internal shipment status kaydını nasıl karşılaştırırdın?",
              "Eski route event yeni ETA’yı ezmesin diye hangi guardrail’i koyardın?",
            ]
          : [
              "Bu kararı doğrulamak için ilk iki teknik kanıt ne olurdu?",
              "Hızlı fix ile kalıcı çözüm arasında hangi kriterle karar verirdin?",
            ];
  return unique([...base, ...openQuestions]).slice(0, 5);
}

function buildVerifiedStrengths(hardEvidenceCount: number, text: string) {
  const strengths: string[] = [];
  if (/source of truth|karar sahibi/i.test(text)) {
    strengths.push("Yazılı karardaki source of truth fikrini sözlü olarak açabiliyor.");
  }
  if (/rollback|reconciliation|audit|correlation|idempot/i.test(text)) {
    strengths.push("Production doğrulaması için somut teknik kanıt ve kontrol alanı söylüyor.");
  }
  if (hardEvidenceCount >= 3) {
    strengths.push("Sözlü cevapta birden fazla bağlamsal teknik kanıt var.");
  }
  return unique(strengths);
}

function summaryFor(input: {
  evidenceLevel: VerifyVoiceLevel;
  ownershipLevel: VerifyVoiceLevel;
  skippedCount: number;
  genericCount: number;
}) {
  if (input.skippedCount > 0) {
    return "Aday bazı noktaları sözlü doğrulamada geçmeyi seçti; açık kalan alanlar görüşmede tekrar doğrulanmalı.";
  }
  if (input.evidenceLevel === "high" && input.ownershipLevel === "high") {
    return "Aday yazılı cevabındaki teknik kararları sözlü olarak somut kanıtlarla sahiplenebiliyor.";
  }
  if (input.genericCount >= 2) {
    return "Aday bazı sorularda genel ifadeleri tekrar etti; yeni teknik kanıt veya karar kriteri görüşmede açılmalı.";
  }
  return "Aday yazılı cevabının bir bölümünü sözlü olarak açıklıyor; bazı kararlar görüşmede derinleştirilmeli.";
}

function buildReport(input: {
  analysis: VerifyVoiceAnalysis;
  provider: "mock" | "openai_realtime" | "gemini_live";
  context: VerifyVoiceContext;
  candidateText: string;
}): VerifyVoiceReport {
  const evidenceLevel = input.analysis.evidenceExplanation.level;
  const ownershipLevel = input.analysis.ownershipConfidence.level;
  const impact =
    evidenceLevel === "high" && ownershipLevel === "high"
      ? "supports_current_recommendation"
      : evidenceLevel === "low" || ownershipLevel === "low"
        ? "adds_verification_need"
        : "not_available";

  return {
    status: "completed",
    provider: input.provider,
    finalRecommendationImpact: impact,
    summary: input.analysis.summary,
    comparisonRows: [
      {
        area: "Yazılı teknik karar",
        writtenSignal: input.context.writtenEvaluationSnapshot?.summary ?? "Yazılı değerlendirme özeti yok.",
        spokenSignal: spokenSignal(input.candidateText),
        nedaComment:
          "Verify Voice ana teknik skoru değiştirmez; karar sahiplenme ve görüşmede doğrulanacak alanları görünür kılar.",
      },
      {
        area: "Kanıt açıklama",
        writtenSignal: "Yazılı cevapta belirtilen teknik kanıtlar.",
        spokenSignal: input.analysis.evidenceExplanation.reason,
        nedaComment: input.analysis.writtenSpokenConsistency.reason,
      },
    ],
    verifiedStrengths: input.analysis.verifiedStrengths,
    openQuestions: input.analysis.openQuestions,
    recommendedInterviewQuestions: input.analysis.recommendedInterviewQuestions,
  };
}

function spokenSignal(text: string) {
  if (!text.trim()) return "Sözlü cevap yok.";
  return text.replace(/\s+/g, " ").trim().slice(0, 220);
}

function unique(items: string[]) {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}
