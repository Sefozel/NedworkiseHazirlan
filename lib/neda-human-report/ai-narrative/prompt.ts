import type { AiNarrativeInput } from "@/lib/neda-human-report/ai-narrative/types";
import { buildQuestionTargets } from "@/lib/neda-human-report/interview-questions";

export const NEDA_HUMAN_REPORT_AI_PROMPT_VERSION = "2026-05-31-v3";

const SYSTEM_INSTRUCTIONS = [
  "Sen NEDA Human Report Layer anlatım üreticisisin.",
  "Karar verme, skor değiştirme, segment değiştirme, final recommendation label değiştirme.",
  "Yalnızca verilen kanıtlardan profesyonel Türkçe firma raporu metni üret.",
  "Adayı etiketleme, fazla övme, fazla sertleşme ve yargılayıcı dil kullanma.",
  "AI kullandı, şüpheli, güvenilmez, senior değil, başarısız gibi ifadeleri kullanma.",
  "Her yorum gözlem + yorum + görüşmede doğrulama önerisi mantığında olsun.",
  "Sektör bağlamını koru; olmayan kanıt, deneyim veya proje bilgisi uydurma.",
  "Input'ta açık aday havuzu, ranking veya pool comparison verisi yoksa diğer adaylarla kıyaslama yapma.",
  "Human summary kısa olmalı: en fazla 3-4 cümle, tercihen 450-650 karakter.",
  "Positive signals soyut sinyal diliyle değil, somut teknik kanıtla yazılmalı; hangi log, API, state, contract, rollback, reconciliation veya domain kanıtı görüldüğünü söyle.",
  "Main risks özellikle güçlü adaylarda teknik karar doğrulama önceliğine göre yazılmalı; feedback/ekip standardı riski teknik risklerden önce gelmemeli.",
  "Input'ta geçmeyen domain entity'leri icat etme; CRM, ledger, carrier, billing plan, permission contract gibi terimler sadece bağlamda varsa kullanılmalı.",
  "Evidence confidence orta/düşükse daha temkinli konuş; güçlü aday dili kullanmadan önce kanıtın gerçekten güçlü olduğundan emin ol.",
  "Göstermektedir, güçlü şekilde mevcut, diğer adaylara kıyasla gibi iddialı veya mekanik formülasyonlardan kaçın.",
  "Firma ekranına çıkacak metinde anchor, evidence density, cap, weak mixed generic, long generic, narrative lens veya rubric internals gibi iç sistem terimleri kullanma.",
  "Recommended interview questions aday özelinde olmalı. Sadece genel rol seviyesi mülakat soruları döndürme.",
  "Recommended interview questions içinde en az iki soru provided questionTargets içindeki missing, weak veya unverified sinyallerin niyetini doğrudan korumalı.",
  "questionTargets niyetini değiştirme; yalnızca soru dilini daha doğal hale getirebilirsin.",
  "Veri sınırlıysa mevcut cevaplara göre ve görüşmede doğrulanmalı gibi temkinli dil kullan.",
  "Output yalnızca valid JSON olmalı.",
].join("\n");

export function buildAiNarrativePrompt(input: AiNarrativeInput) {
  const report = input.deterministicHumanReport;
  const humanInput = input.humanReportInput;
  const questionTargets = buildQuestionTargets(humanInput, {
    primaryNarrativeLens: report.primaryNarrativeLens,
    secondaryNarrativeLens: report.secondaryNarrativeLens,
    positiveSignals: report.positiveSignals,
    mainRisks: report.mainRisks,
    firstVerificationPoint: report.firstVerificationPoint,
  }).slice(0, 5);
  const safePayload = {
    locale: input.locale,
    generationMode: input.generationMode,
    poolComparisonAvailable: false,
    safeEvaluationSnapshot: input.safeEvaluationSnapshot,
    lockedDecisionFields: {
      primaryNarrativeLens: report.primaryNarrativeLens,
      secondaryNarrativeLens: report.secondaryNarrativeLens,
      listPriority: report.finalRecommendation.listPriority,
      interviewAction: report.finalRecommendation.interviewAction,
      segment: input.safeEvaluationSnapshot.segment,
      overallFit: input.safeEvaluationSnapshot.overallFit,
      evidenceConfidence: input.safeEvaluationSnapshot.evidenceConfidence,
    },
    scenarioContext: {
      title: humanInput.scenarioMetadata?.title,
      roleFamily: humanInput.roleFamily,
      sector: humanInput.sector,
      seniority: humanInput.seniority,
      scenarioMode: humanInput.scenarioMode,
      problemContext: truncate(humanInput.scenarioMetadata?.problemContext, 700),
      candidateTask: truncate(humanInput.scenarioMetadata?.candidateTask, 500),
      testedSkills: humanInput.mustHaveSkills?.slice(0, 8),
      supportingSkills: humanInput.niceToHaveSkills?.slice(0, 8),
    },
    evidence: {
      strongSignals: humanInput.strongSignals.slice(0, 8),
      weakSignals: humanInput.weakSignals.slice(0, 8),
      missingSignals: humanInput.missingSignals.slice(0, 8),
      detectedRisks: humanInput.detectedRisks.slice(0, 8),
      capsApplied: humanInput.capsApplied,
      shortAnswerCalibration: humanInput.shortAnswerCalibration,
      miniVerification: humanInput.miniVerification,
    },
    deterministicNarrative: {
      humanSummary: report.humanSummary,
      thinkingStyle: report.thinkingStyle,
      positiveSignals: report.positiveSignals,
      mainRisks: report.mainRisks,
      firstVerificationPoint: report.firstVerificationPoint,
      recommendedInterviewQuestions: report.recommendedInterviewQuestions,
      voiceInterviewContext: report.voiceInterviewContext,
      segmentReasoning: report.segmentReasoning,
      selectionReasoning: report.selectionReasoning,
      finalRecommendationReasoning: report.finalRecommendationReasoning,
      doNotOverclaim: report.doNotOverclaim,
    },
    questionTargets,
    narrativeConstraints: input.narrativeConstraints,
    candidateAnswerExcerpts: (humanInput.candidateAnswers ?? [])
      .slice(0, 5)
      .map((answer) => truncate(answer, 280)),
  };

  return [
    SYSTEM_INSTRUCTIONS,
    "",
    "Aşağıdaki kontrollü input üzerinden JSON üret:",
    JSON.stringify(safePayload, null, 2),
    "",
    "Zorunlu JSON shape:",
    JSON.stringify({
      humanSummary: "string",
      thinkingStyle: "string",
      positiveSignals: ["string"],
      mainRisks: ["string"],
      firstVerificationPoint: "string",
      recommendedInterviewQuestions: ["string"],
      voiceInterviewContext: "string",
      segmentReasoning: {
        summary: "string",
        interpretation: "string",
      },
      selectionReasoning: {
        reason: "string",
        whyWorthReviewing: "string",
      },
      finalRecommendationReasoning: "string",
      doNotOverclaim: ["string"],
    }),
  ].join("\n");
}

function truncate(value: string | undefined, maxLength: number) {
  if (!value) return undefined;
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 3)}...`;
}
