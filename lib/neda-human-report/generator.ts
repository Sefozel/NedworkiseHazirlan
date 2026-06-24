import type { CandidateApplication, Evaluation } from "@/types";
import type {
  InterviewAction,
  ListPriority,
  NarrativeLens,
  NedaHumanReportInput,
  NedaHumanReportLayerOutput,
  SelectionReasoning,
  SegmentReasoning,
} from "@/lib/neda-human-report/types";
import {
  buildCandidateSpecificInterviewQuestionSet,
  generateCandidateSpecificInterviewQuestions,
} from "@/lib/neda-human-report/interview-questions";
import { parseAiUsageDeclaration } from "@/lib/evaluation/ai-usage";

export function buildNedaHumanReportInput(
  candidate: CandidateApplication,
  rubricDebugJson?: unknown
): NedaHumanReportInput {
  const evaluation = candidate.evaluation;
  const debug = asRecord(rubricDebugJson);
  const shortAnswerCalibration = asRecord(debug.shortAnswerCalibration);
  const detectedSignals = asRecord(debug.detectedSignals);
  const skillContext = asRecord(debug.skillContext);
  const candidateSkillProfile = asRecord(debug.candidateSkillProfile);
  const insufficientTechnicalEvidence =
    booleanValue(debug.technicalScenarioMissing) ||
    booleanValue(debug.technicalScenarioInvalid) ||
    stringValue(debug.technicalScenarioInvalidReason) ===
      "insufficient_or_nonsense_evidence";
  const insufficientWeakSignals = [
    "Dinamik teknik senaryo cevabı değerlendirilebilir kanıt içermiyor.",
    "Yanıtlar boş, çok kısa veya anlamsız.",
  ];
  const motivationMissingSignals = stringArray(detectedSignals.missingSignals).filter(
    (signal) => /motivasyon/i.test(signal)
  );
  const insufficientMissingSignals = [
    "Teknik yaklaşım yazılı yanıtlardan doğrulanamadı.",
    "Görüşmede adaydan senaryoyu kendi cümleleriyle yeniden açıklaması istenmeli.",
    ...motivationMissingSignals,
  ];
  const scenarioPackage = candidate.scenarioPackage;
  const job = scenarioPackage?.jobAnalysis;
  const technicalAnswerSnippets = candidate.dynamicScenarioAnswers?.length
    ? candidate.dynamicScenarioAnswers
    : [
        { label: "Problem analizi", value: candidate.scenario.problemAnalysis },
        {
          label: "Debugging / inceleme yaklaşımı",
          value: candidate.scenario.debuggingApproach,
        },
        { label: "Önerilen çözüm", value: candidate.scenario.proposedSolution },
        {
          label: "Opsiyonel kod / pseudo-code",
          value: candidate.scenario.codeSnippet ?? "",
        },
      ];
  const followUpAnswerSnippets = candidate.dynamicFollowUpAnswers?.length
    ? candidate.dynamicFollowUpAnswers.map((answer) => ({
        label: answer.question,
        value: answer.answer,
      }))
    : [
        {
          label: "Kritik teknik karar",
          value: candidate.technicalFollowUp.criticalDecision ?? "",
        },
        {
          label: "Trade-off seçimi",
          value: candidate.technicalFollowUp.tradeoffChoice ?? "",
        },
        {
          label: "Reproduction / test planı",
          value: candidate.technicalFollowUp.reproductionPlan ?? "",
        },
        {
          label: "AI kullanım beyanı",
          value: candidate.technicalFollowUp.aiUsage ?? "",
        },
      ];

  return {
    applicationId: candidate.id,
    candidateId: candidate.id,
    candidateAnswers: [
      ...(candidate.dynamicScenarioAnswers?.map((answer) => answer.value) ?? []),
      ...(candidate.dynamicFollowUpAnswers?.map((answer) => answer.answer) ?? []),
      candidate.scenario.problemAnalysis,
      candidate.scenario.debuggingApproach,
      candidate.scenario.proposedSolution,
    ].filter(Boolean),
    technicalAnswerSnippets: technicalAnswerSnippets.filter((item) =>
      item.value?.trim()
    ),
    followUpAnswerSnippets: followUpAnswerSnippets.filter((item) =>
      item.value?.trim()
    ),
    githubProjectNote: candidate.githubProject.note,
    githubRepoUrl: candidate.githubProject.repoUrl,
    selectedCoreSkillOptionIds: stringArray(
      candidateSkillProfile.selectedCoreSkillOptionIds
    ),
    selectedSupportingSkillOptionIds: stringArray(
      candidateSkillProfile.selectedSupportingSkillOptionIds
    ),
    selectedMappedTestedSkills: stringArray(
      candidateSkillProfile.selectedMappedTestedSkills
    ),
    selectedSupportingSkills: stringArray(
      candidateSkillProfile.selectedSupportingSkills
    ),
    coreSkillMatchRatio:
      typeof candidateSkillProfile.coreSkillMatchRatio === "number"
        ? candidateSkillProfile.coreSkillMatchRatio
        : null,
    aiUsageDeclared:
      typeof debug.aiUsageDeclared === "boolean"
        ? debug.aiUsageDeclared
        : parseAiUsageDeclaration(candidate.technicalFollowUp.aiUsage),
    aiUsageExplanation: candidate.technicalFollowUp.aiUsage,
    scenarioMetadata: scenarioPackage,
    roleFamily: job?.roleFamily,
    sector: job?.sector,
    seniority: job?.seniority ?? candidate.experienceLevel,
    scenarioDifficulty: scenarioPackage?.difficulty,
    scenarioType: scenarioPackage?.scenarioType,
    analysisDepth: scenarioPackage?.variant,
    scenarioMode: scenarioPackage?.scenarioMode,
    mustHaveSkills:
      scenarioPackage?.testedSkills ?? stringArray(skillContext.testedSkills),
    niceToHaveSkills:
      scenarioPackage?.supportingSkills ?? candidate.supportingSkills,
    scoringResult: evaluation,
    overallFit: evaluation.overallFit,
    segment: evaluation.segment,
    evidenceConfidence: evaluation.evidenceConfidence,
    insufficientTechnicalEvidence,
    technicalScenarioInvalidReason: stringValue(
      debug.technicalScenarioInvalidReason
    ),
    seniorScoreBreakdown: asRecord(debug.seniorScoreBreakdown),
    skillAreaScores: evaluation.skillAreaScores,
    shortAnswerCalibration: {
      overallAnswerClass: stringValue(shortAnswerCalibration.overallAnswerClass),
      evidenceDensityOverall: stringValue(
        shortAnswerCalibration.evidenceDensityOverall
      ),
      shortButStrongDetected: booleanValue(
        shortAnswerCalibration.shortButStrongDetected
      ),
      longButGenericDetected: booleanValue(
        shortAnswerCalibration.longButGenericDetected
      ),
      hardTechnicalAnchorCount: numberValue(
        shortAnswerCalibration.hardTechnicalAnchorCount
      ),
      scoreCapsApplied: booleanValue(shortAnswerCalibration.scoreCapsApplied),
      scoreCapReason: stringValue(shortAnswerCalibration.scoreCapReason),
      followUpSeverity: stringValue(shortAnswerCalibration.followUpSeverity),
    },
    capsApplied: arrayValue(debug.capsApplied) as Array<{ reason?: string } | string>,
    longGenericCapApplied: booleanValue(debug.longGenericCapApplied),
    weakMixedGenericCapApplied: booleanValue(debug.weakMixedGenericCapApplied),
    strongSignals: insufficientTechnicalEvidence
      ? []
      : unique([
          ...evaluation.strengths,
          ...stringArray(detectedSignals.strongSignals),
          ...stringArray(debug.seniorSignals),
        ]),
    weakSignals: insufficientTechnicalEvidence
      ? insufficientWeakSignals
      : unique([
          ...stringArray(detectedSignals.weakSignals),
          ...evaluation.risks,
        ]),
    missingSignals: insufficientTechnicalEvidence
      ? insufficientMissingSignals
      : unique([
          ...stringArray(detectedSignals.missingSignals),
          ...stringArray(debug.seniorRisks),
        ]),
    detectedRisks: evaluation.risks,
    evidenceTypesDetected: evidenceTypesFrom(evaluation),
    ownershipResult: evaluation.ownershipSummary,
    motivationResult: String(evaluation.scoreBreakdown.motivationScore ?? ""),
    githubEvidenceResult: String(evaluation.scoreBreakdown.githubEvidenceScore ?? ""),
    technicalDecisionTendency: String(evaluation.scoreBreakdown.workStyleScore ?? ""),
    miniVerification: {
      required: evaluation.miniVerificationRequired,
      reason: evaluation.miniVerificationReason,
      questions: evaluation.miniVerificationQuestions,
    },
    verifyVoiceStatus: "not_available",
    expectedSeniorityStandard: job?.seniority ?? candidate.experienceLevel,
    candidateLevelExpectationMatch: evaluation.levelFit,
    overclaimGuards: [],
    doNotOverclaimRules: [],
  };
}

export function generateNedaHumanReport(
  input: NedaHumanReportInput
): NedaHumanReportLayerOutput {
  const lenses = selectNarrativeLens(input);
  const positiveSignals = generatePositiveSignals(input);
  const mainRisks = generateMainRisks(input);
  const firstVerificationPoint = generateFirstVerificationPoint(input, lenses);
  const interviewQuestionSet = buildCandidateSpecificInterviewQuestionSet(input, {
    primaryNarrativeLens: lenses.primaryNarrativeLens,
    secondaryNarrativeLens: lenses.secondaryNarrativeLens,
    positiveSignals,
    mainRisks,
    firstVerificationPoint,
  });
  const recommendedInterviewQuestions = interviewQuestionSet.primaryQuestions.map(
    (question) => question.question
  );
  const fallbackRecommendedInterviewQuestions = generateRecommendedInterviewQuestions(
    input,
    lenses
  );
  const thinkingStyle = generateThinkingStyle(input, lenses);
  const humanSummary = generateHumanSummary(input, lenses);
  const doNotOverclaim = generateDoNotOverclaim(input, lenses);
  const segmentReasoning = generateSegmentReasoning(input, {
    positiveSignals,
    mainRisks,
  });
  const selectionReasoning = generateSelectionReasoning(input, lenses);
  const finalRecommendation = generateFinalRecommendation(input, lenses, {
    positiveSignals,
    mainRisks,
  });

  return {
    primaryNarrativeLens: lenses.primaryNarrativeLens,
    secondaryNarrativeLens: lenses.secondaryNarrativeLens,
    insufficientTechnicalEvidence: hasInsufficientTechnicalEvidence(input),
    humanSummary,
    thinkingStyle,
    positiveSignals,
    mainRisks,
    firstVerificationPoint,
    recommendedInterviewQuestions: recommendedInterviewQuestions.length
      ? recommendedInterviewQuestions
      : fallbackRecommendedInterviewQuestions,
    interviewQuestionSet,
    voiceInterviewContext: generateVoiceInterviewContext(input, lenses),
    doNotOverclaim,
    segmentReasoning,
    selectionReasoning,
    finalRecommendationReasoning: finalRecommendation.reason,
    finalRecommendation,
  };
}

export function generateHumanReportFromCandidate(
  candidate: CandidateApplication,
  rubricDebugJson?: unknown
) {
  return generateNedaHumanReport(
    buildNedaHumanReportInput(candidate, rubricDebugJson)
  );
}

export function selectNarrativeLens(input: NedaHumanReportInput): {
  primaryNarrativeLens: NarrativeLens;
  secondaryNarrativeLens?: NarrativeLens;
} {
  if (hasInsufficientTechnicalEvidence(input)) {
    return { primaryNarrativeLens: "low_fit" };
  }
  const calibration = input.shortAnswerCalibration;
  const density = calibration?.evidenceDensityOverall;
  const hasLongGeneric =
    calibration?.longButGenericDetected ||
    calibration?.overallAnswerClass === "long_generic" ||
    input.longGenericCapApplied ||
    hasCap(input, /LONG_GENERIC/i);
  const hasWeakMixed =
    input.weakMixedGenericCapApplied ||
    hasCap(input, /WEAK_MIXED_GENERIC/i) ||
    calibration?.scoreCapReason === "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP";
  const shortPrecise = Boolean(calibration?.shortButStrongDetected) && !hasLongGeneric;
  const strongSignalCount = input.strongSignals.length;
  const highEvidence =
    density === "high" ||
    (calibration?.hardTechnicalAnchorCount ?? 0) >= 3 ||
    (input.overallFit >= 85 && input.evidenceConfidence !== "LOW");

  if (hasLongGeneric) {
    return {
      primaryNarrativeLens: "long_but_low_evidence",
      secondaryNarrativeLens:
        strongSignalCount > 0 ? "general_awareness_limited_depth" : undefined,
    };
  }
  if (shortPrecise) {
    return {
      primaryNarrativeLens: "short_but_precise",
      secondaryNarrativeLens:
        input.evidenceConfidence === "HIGH" ? "strong_consistent" : "strong_but_verify",
    };
  }
  if (input.segment === "A" || (input.segment === "B" && input.overallFit >= 78)) {
    return {
      primaryNarrativeLens:
        highEvidence && input.evidenceConfidence === "HIGH" && !input.miniVerification?.required
          ? "strong_consistent"
          : "strong_but_verify",
    };
  }
  if (hasWeakMixed || input.segment === "C" || (input.segment === "B" && input.overallFit < 78)) {
    return {
      primaryNarrativeLens: "general_awareness_limited_depth",
      secondaryNarrativeLens:
        strongSignalCount > 0 && input.overallFit >= 45
          ? "hidden_potential"
          : undefined,
    };
  }
  if (input.segment === "D" && strongSignalCount > 0 && input.overallFit >= 40) {
    return {
      primaryNarrativeLens: "hidden_potential",
      secondaryNarrativeLens: "low_fit",
    };
  }
  return { primaryNarrativeLens: "low_fit" };
}

export function generateHumanSummary(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens; secondaryNarrativeLens?: NarrativeLens }
) {
  if (hasInsufficientTechnicalEvidence(input)) {
    return "Adayın yazılı teknik yanıtları değerlendirilebilir kanıt içermiyor. Bu başvuru mevcut haliyle teknik yeterlilik değerlendirmesi için uygun kanıt sağlamıyor; aday senaryoyu anlamış veya çözüm yaklaşımı kurmuş gibi yorumlanmamalıdır.";
  }
  const context = contextLabel(input);
  const verification = firstVerificationPhrase(input);
  const strong = bestSignal(input);
  const risk = bestRisk(input);

  if (lenses.primaryNarrativeLens === "strong_consistent") {
    return `Mevcut cevaplara göre aday ${context} bağlamında problemi sistem ilişkisi üzerinden okuyabiliyor. ${strong} Bu, kararlarını somut teknik kanıtlarla desteklediğine işaret ediyor. ${verification}`;
  }
  if (lenses.primaryNarrativeLens === "strong_but_verify") {
    return `Aday ${context} için güçlü teknik sinyaller veriyor; özellikle ${strong.toLocaleLowerCase("tr-TR")} Görüşmede bu kararların gerçek proje veya incident örneğiyle doğrulanması değerli olur. ${verification}`;
  }
  if (lenses.primaryNarrativeLens === "short_but_precise") {
    return `Cevap kısa olmasına rağmen aday ${context} içinde kritik teknik ayrımı doğru noktadan yakalıyor. ${strong} Kısa yanıt otomatik olarak düşük sinyal sayılmamalı; yine de ${verification.toLocaleLowerCase("tr-TR")}`;
  }
  if (lenses.primaryNarrativeLens === "long_but_low_evidence") {
    return `Aday uzun ve yapıcı bir anlatım kuruyor; ancak ${context} için teknik kanıt yoğunluğu sınırlı kalıyor. ${risk} Cevap uzunluğu kapsamlı teknik karar kanıtı olarak yorumlanmamalı. ${verification}`;
  }
  if (lenses.primaryNarrativeLens === "general_awareness_limited_depth") {
    return `Aday problemi genel düzeyde fark ediyor ve ${context} etkisini birlikte düşünmeye çalışıyor. Ancak cevaplar rol beklentisi için gereken karar derinliğine henüz ulaşmıyor. ${risk} Görüşmeye alınırsa bu alanların özellikle doğrulanması gerekir.`;
  }
  if (lenses.primaryNarrativeLens === "hidden_potential") {
    return `Yazılı cevap sınırlı görünse de adayda doğru sorularla açılabilecek bazı problem farkındalığı sinyalleri var. ${strong} Bu aday üst öncelikli gibi sunulmamalı; fakat ${verification.toLocaleLowerCase("tr-TR")}`;
  }
  return `Mevcut cevaplar ${context} rol beklentisi için yeterli teknik kanıt üretmiyor. ${risk} Bu kanıt setiyle güçlü aday yorumu yapılmamalı; karar gerekçesi görüşmede netleşmeden öncelik yükseltilmemelidir.`;
}

export function generateThinkingStyle(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens }
) {
  if (hasInsufficientTechnicalEvidence(input)) {
    return "Yazılı yanıtlardan adayın düşünme biçimi veya teknik yaklaşımı güvenilir şekilde okunamıyor. Görüşme yapılacaksa önce senaryoyu kendi cümleleriyle açıklaması istenmelidir.";
  }
  if (["strong_consistent", "strong_but_verify", "short_but_precise"].includes(lenses.primaryNarrativeLens)) {
    return `Aday problemi tek bir semptom olarak değil, ${contextTerms(input).join(", ")} ilişkisi üzerinden okumaya çalışıyor. Kanıt sırası ve karar gerekçesi yazılı cevapta görünür; görüşmede gerçek örnekle pekiştirilmesi yeterli olabilir.`;
  }
  if (lenses.primaryNarrativeLens === "long_but_low_evidence") {
    return "Aday düzenli ve yapıcı bir anlatım kuruyor; ancak analiz teknik kanıt sırasına yeterince bağlanmıyor. Hangi kayıttan başlayacağı ve hangi durumda kök nedeni ayıracağı netleşmiyor.";
  }
  return `Aday problemi tamamen kaçırmıyor; ancak analiz daha çok genel kontrol ve ekipçe inceleme seviyesinde kalıyor. ${contextTerms(input)[0]} tarafında karar verdirici kanıtın ne olacağı görüşmede açılmalı.`;
}

export function generatePositiveSignals(input: NedaHumanReportInput) {
  if (hasInsufficientTechnicalEvidence(input)) return [];

  const weak = isWeakGeneric(input);
  const signals = input.strongSignals
    .filter((signal) => !/uzunluk skor|güçlü senior|hemen görüş/i.test(signal))
    .slice(0, weak ? 2 : 4)
    .map((signal) => humanizeSignal(signal, input));

  if (signals.length) return unique(signals);
  if (isWeakGeneric(input)) {
    return [`Aday ${contextTerms(input)[0]} tarafında genel problem farkındalığı gösteriyor.`];
  }
  return ["Aday başvuru senaryosunda değerlendirilebilir başlangıç kanıtı sunuyor."];
}

export function generateMainRisks(input: NedaHumanReportInput) {
  if (hasInsufficientTechnicalEvidence(input)) {
    return unique([
      "Adayın yazılı teknik yanıtları değerlendirilebilir kanıt içermiyor.",
      "Yanıtlar boş, çok kısa veya anlamsız.",
      "Teknik yaklaşım yazılı yanıtlardan doğrulanamadı.",
      "Görüşmede adaydan senaryoyu kendi cümleleriyle yeniden açıklaması istenmeli.",
      ...input.missingSignals.filter((signal) => /motivasyon/i.test(signal)),
    ]);
  }
  const risks = unique([
    ...input.weakSignals,
    ...input.missingSignals,
    ...input.detectedRisks,
  ])
    .filter((risk) => !/hemen görüş|güçlü sinyal/i.test(risk))
    .slice(0, 4)
    .map((risk) => humanizeRisk(risk, input));

  if (risks.length) return risks;
  if (input.evidenceConfidence !== "HIGH") {
    return ["Kanıt güveni sınırlı olduğu için karar gerekçesi görüşmede doğrulanmalı."];
  }
  return ["Production kararlarının gerçek proje veya incident örneğiyle doğrulanması değerli olur."];
}

export function generateFirstVerificationPoint(
  input: NedaHumanReportInput,
  _lenses: { primaryNarrativeLens: NarrativeLens }
) {
  if (hasInsufficientTechnicalEvidence(input)) {
    return "Bu senaryoda yaşanan problemi kendi cümlelerinle açıklar mısın?";
  }
  if (isDataAnalyticsReport(input)) {
    return "Dashboard metriği ile ham event tablosu farklı sonuç verdiğinde hangi kaynağın esas alınacağı ve bunun SQL/event kontrolüyle nasıl doğrulanacağı ilk doğrulama noktası olmalı.";
  }
  if (/fintech/i.test(input.sector ?? "")) {
    return "Payment callback tekrarlandığında transaction ve ledger kaydının nasıl idempotent korunacağı ilk doğrulama noktası olmalı.";
  }
  if (/logistics/i.test(input.sector ?? "")) {
    return "Carrier API response ile internal shipment status kaydının hangi sırayla karşılaştırılacağı ilk doğrulama noktası olmalı.";
  }
  if (/gaming/i.test(input.sector ?? "") || /frontend/i.test(input.roleFamily ?? "")) {
    return "Stale response veya cache durumunda hangi request/state kanıtının karar verdirici olacağı ilk doğrulama noktası olmalı.";
  }
  if (/saas/i.test(input.sector ?? "") || /permission|billing/i.test(contextLabel(input))) {
    return "Permission state tutarsızlığında hangi kaydın source of truth kabul edileceği ilk doğrulama noktası olmalı.";
  }
  return "Bu problemi ilk doğrulamak için hangi iki teknik kanıtın karar verdirici olacağı açılmalı.";
}

export function generateRecommendedInterviewQuestions(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens; secondaryNarrativeLens?: NarrativeLens }
) {
  return generateCandidateSpecificInterviewQuestions(input, {
    primaryNarrativeLens: lenses.primaryNarrativeLens,
    secondaryNarrativeLens: lenses.secondaryNarrativeLens,
    positiveSignals: generatePositiveSignals(input),
    mainRisks: generateMainRisks(input),
    firstVerificationPoint: generateFirstVerificationPoint(input, lenses),
  });
}

export function generateVoiceInterviewContext(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens }
) {
  const first = generateFirstVerificationPoint(input, lenses);
  if (hasInsufficientTechnicalEvidence(input)) {
    return `Adayın yazılı teknik yanıtları değerlendirilebilir kanıt içermiyor. İlk soru şu alandan başlamalı: ${first} Adaydan temel problem tanımı, ilk kontrol edeceği veri/kayıt ve daha önce yaptığı somut çalışma örneği istenmelidir.`;
  }
  if (isDataAnalyticsReport(input)) {
    return `Adayın funnel, event ve metrik tanımı kararını sözlüde açtırın. İlk soru şu alandan başlamalı: ${first} Aday genel konuşursa dashboard metriği, SQL sorgusu, event adı, segment filtresi ve zaman aralığını somutlaştırın.`;
  }
  if (isWeakGeneric(input)) {
    return `Aday genel sistem farkındalığı gösteriyor ama kanıt sırası sınırlı. İlk soru şu alandan başlamalı: ${first} Aday genel cevap verirse karar sahibi kayıt ve somut log/API/DB kanıtı örnekle açtırılmalı.`;
  }
  if (lenses.primaryNarrativeLens === "short_but_precise") {
    return `Aday kısa ama bağlamsal teknik sinyal veriyor. İlk soru bu teknik ayrımı kendi cümleleriyle açtırmalı: ${first}`;
  }
  return `Adayın yazılı cevabındaki ana teknik karar sözlüde açtırılmalı. İlk soru şu alandan başlamalı: ${first} Aday genel konuşursa trade-off ve production riski somut örnekle sorulmalı.`;
}

export function generateDoNotOverclaim(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens }
) {
  const guards: string[] = [
    "NEDA karar vermez; bu rapor açıklanabilir aday kanıtı sunar.",
    "Adayın AI kullanıp kullanmadığı hakkında iddia üretme.",
  ];
  if (lenses.primaryNarrativeLens === "long_but_low_evidence") {
    guards.push("Cevap uzun olduğu için kapsamlı teknik kanıt varmış gibi yorumlama.");
  }
  if (hasInsufficientTechnicalEvidence(input)) {
    guards.push("Adayın senaryoyu anladığını veya teknik çözüm yaklaşımı kurduğunu varsayma.");
    guards.push("Senaryo paketindeki beklenen sinyalleri aday kanıtı gibi sunma.");
  }
  if (lenses.primaryNarrativeLens === "short_but_precise") {
    guards.push("Kısa cevabı otomatik düşük kanıtlı sayma; bağlamsal teknik anchor var.");
  }
  if (isWeakGeneric(input)) {
    guards.push("Adayı güçlü teknik profil olarak sunma; yapıcı iletişim var ama teknik karar kanıtı sınırlı.");
  }
  if (input.verifyVoiceStatus !== "completed") {
    guards.push("Verify Voice yoksa sözlü sahiplenme doğrulanmış gibi konuşma.");
  }
  return unique(guards);
}

export function generateSegmentReasoning(
  input: NedaHumanReportInput,
  evidence: { positiveSignals: string[]; mainRisks: string[] }
): SegmentReasoning {
  if (hasInsufficientTechnicalEvidence(input)) {
    return {
      segment: input.segment,
      summary:
        "Aday D segmentinde değerlendirildi çünkü yazılı teknik yanıtlar değerlendirilebilir kanıt içermiyor.",
      supportingEvidence: [],
      limitingFactors: evidence.mainRisks.slice(0, 3),
      interpretation:
        "Bu kanıt setiyle adayın teknik yeterliliği hakkında olumlu çıkarım yapılmamalı; ilerleme olacaksa önce ek teknik kanıt veya canlı temel doğrulama istenmelidir.",
    };
  }
  const summary = `Aday ${input.segment} segmentinde değerlendirildi çünkü mevcut cevaplarda ${segmentSupportPhrase(input)} görülüyor; ancak ${segmentLimitPhrase(input)}.`;
  return {
    segment: input.segment,
    summary,
    supportingEvidence: evidence.positiveSignals.slice(0, 3),
    limitingFactors: evidence.mainRisks.slice(0, 3),
    interpretation:
      input.segment === "A"
        ? "Firma açısından güçlü aday havuzunda değerlendirilebilir; yine de kritik production kararları görüşmede örnekle doğrulanmalıdır."
        : input.segment === "B"
          ? "Firma açısından görüşmeye değer bir adaydır; bazı karar gerekçeleri mülakatta netleştirilmelidir."
          : input.segment === "C"
            ? "Aday yedek havuzda tutulabilir; ilerleme öncesi teknik kararlarını somut kanıtlarla açıklaması gerekir."
            : "Bu kanıt setiyle adayın önceliği düşük tutulmalı veya ek kanıt istenmelidir.",
  };
}

export function generateSelectionReasoning(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens; secondaryNarrativeLens?: NarrativeLens }
): SelectionReasoning {
  if (hasInsufficientTechnicalEvidence(input)) {
    return {
      selectedForShortlist: undefined,
      reason:
        "Mevcut yazılı cevaplar değerlendirilebilir teknik kanıt üretmediği için aday öncelikli görüşme adayı olarak önerilmez.",
      comparedToCandidatePool: undefined,
      whyWorthReviewing:
        "Firma ilerlemek isterse adaydan senaryoyu kendi cümleleriyle yeniden açıklaması ve somut teknik örnek göstermesi istenmelidir.",
    };
  }
  const worthReviewing =
    input.overallFit >= 70 ||
    lenses.secondaryNarrativeLens === "hidden_potential" ||
    ["strong_consistent", "strong_but_verify", "short_but_precise"].includes(
      lenses.primaryNarrativeLens
    );
  if (isLowPriorityGuarded(input, lenses)) {
    return {
      selectedForShortlist: undefined,
      reason:
        hasMeaningfulTechnicalAnchor(input)
          ? `Mevcut yazılı cevaplar öncelikli görüşme için yeterli teknik kanıt üretmiyor. ${bestSignal(input)} Bu sınırlı sinyal ek teknik kanıtla yeniden değerlendirilebilir.`
          : "Mevcut yazılı cevaplar rol beklentisi için yeterli teknik kanıt üretmediği için aday öncelikli görüşme adayı olarak önerilmez.",
      comparedToCandidatePool: undefined,
      whyWorthReviewing:
        hasMeaningfulTechnicalAnchor(input)
          ? "Firma isterse adaydan kısa proje/incident örneği veya ek teknik kanıt isteyerek yeniden değerlendirme yapabilir."
          : "Ek teknik kanıt oluşmadan adayın önceliği düşük tutulmalıdır.",
    };
  }
  if (input.segment === "C" && hasLongGeneric(input)) {
    return {
      selectedForShortlist: undefined,
      reason:
        "Aday problemi yapıcı biçimde ele alıyor; ancak uzun anlatım teknik kanıt yoğunluğu ile desteklenmiyor.",
      comparedToCandidatePool: undefined,
      whyWorthReviewing:
        "Aday yedek havuzda tutulabilir ve ilerleme öncesi gerçek proje veya incident örneği istenebilir.",
    };
  }
  return {
    selectedForShortlist: worthReviewing || undefined,
    reason: worthReviewing
      ? `Bu aday yazılı cevapta ${bestSignal(input).toLocaleLowerCase("tr-TR")} Benzer puan bandındaki adaylara göre görüşmede doğrulanmaya değer teknik sinyal taşıyor.`
      : "Bu alan aday havuzu sıralaması bağlamı geldiğinde daha net yorumlanır.",
    comparedToCandidatePool: "Aday havuzu dağılımı gelmediği için karşılaştırma sınırlı tutuldu.",
    whyWorthReviewing:
      lenses.secondaryNarrativeLens === "hidden_potential"
        ? "Bazı problem farkındalığı sinyalleri doğru sorularla görüşmede açılabilir."
        : worthReviewing
          ? "Mevcut cevaplarda role ilişkin değerlendirilebilir teknik kanıt var."
          : undefined,
  };
}

export function generateFinalRecommendation(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens; secondaryNarrativeLens?: NarrativeLens },
  evidence: { positiveSignals: string[]; mainRisks: string[] }
) {
  if (hasInsufficientTechnicalEvidence(input)) {
    return {
      listPriority: "low_priority" as const,
      interviewAction: "hold" as const,
      reason:
        "Liste önceliği Düşük Öncelik olarak belirlendi; yazılı teknik yanıtlar değerlendirilebilir kanıt içermiyor.",
      primaryDrivers: [],
      limitingFactors: evidence.mainRisks.slice(0, 3),
      suggestedNextAction:
        "Adayı şimdilik bekletin veya ek teknik kanıt isteyin.",
    };
  }
  const listPriority = listPriorityFor(input, lenses);
  const interviewAction = interviewActionFor(input, lenses);
  return {
    listPriority,
    interviewAction,
    reason: `Liste önceliği ${listPriorityLabel(listPriority)} olarak belirlendi; sıradaki aksiyon ${interviewActionLabel(interviewAction)}. ${segmentLimitPhrase(input)}.`,
    primaryDrivers: evidence.positiveSignals.slice(0, 3),
    limitingFactors: evidence.mainRisks.slice(0, 3),
    suggestedNextAction: suggestedNextAction(interviewAction),
  };
}

function listPriorityFor(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens; secondaryNarrativeLens?: NarrativeLens }
): ListPriority {
  if (isLowPriorityGuarded(input, lenses)) {
    return hasMeaningfulTechnicalAnchor(input) ? "reserve_pool" : "low_priority";
  }
  if (input.segment === "C") {
    if (hasLongGeneric(input)) return "reserve_pool";
    if (isWeakGeneric(input) && !hasMeaningfulTechnicalAnchor(input)) return "reserve_pool";
    if (
      lenses.primaryNarrativeLens === "short_but_precise" ||
      lenses.secondaryNarrativeLens === "hidden_potential" ||
      (hasMeaningfulTechnicalAnchor(input) && input.overallFit >= 50)
    ) {
      return "worth_reviewing";
    }
    return "reserve_pool";
  }
  if (lenses.primaryNarrativeLens === "strong_consistent" && input.overallFit >= 90) {
    return "very_strong_candidate";
  }
  if (["strong_consistent", "strong_but_verify", "short_but_precise"].includes(lenses.primaryNarrativeLens)) {
    return "priority_candidate";
  }
  if (lenses.secondaryNarrativeLens === "hidden_potential" || lenses.primaryNarrativeLens === "hidden_potential") {
    return "worth_reviewing";
  }
  if (input.segment === "D") return "low_priority";
  return "worth_reviewing";
}

function interviewActionFor(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens; secondaryNarrativeLens?: NarrativeLens }
): InterviewAction {
  if (input.verifyVoiceStatus === "pending" || input.verifyVoiceStatus === "ready") {
    return "verify_voice_pending";
  }
  if (isLowPriorityGuarded(input, lenses)) {
    return hasMeaningfulTechnicalAnchor(input) ? "request_more_evidence" : "hold";
  }
  if (input.segment === "C") {
    if (hasLongGeneric(input)) return "request_more_evidence";
    if (isWeakGeneric(input) && !hasMeaningfulTechnicalAnchor(input)) return "request_more_evidence";
    if (
      lenses.primaryNarrativeLens === "short_but_precise" ||
      lenses.secondaryNarrativeLens === "hidden_potential" ||
      hasMeaningfulTechnicalAnchor(input)
    ) {
      return "verify_in_interview";
    }
    return "request_more_evidence";
  }
  if (lenses.primaryNarrativeLens === "strong_consistent" && !input.miniVerification?.required) {
    return "interview_now";
  }
  if (["strong_but_verify", "short_but_precise", "general_awareness_limited_depth", "hidden_potential"].includes(lenses.primaryNarrativeLens)) {
    return "verify_in_interview";
  }
  if (lenses.primaryNarrativeLens === "long_but_low_evidence") return "request_more_evidence";
  return input.segment === "D" ? "hold" : "verify_in_interview";
}

function contextLabel(input: NedaHumanReportInput) {
  return [input.sector, input.roleFamily, input.seniority]
    .filter(Boolean)
    .join(" / ") || "bu rol";
}

function contextTerms(input: NedaHumanReportInput) {
  if (/fintech/i.test(input.sector ?? "")) {
    return ["transaction state", "ledger tutarlılığı", "payment callback"];
  }
  if (/logistics/i.test(input.sector ?? "")) {
    return ["shipment status", "carrier API", "ETA/route event"];
  }
  if (/gaming/i.test(input.sector ?? "")) {
    return ["dashboard state", "stale response", "metric freshness"];
  }
  if (/frontend/i.test(input.roleFamily ?? "")) {
    return ["API response", "component state", "loading/error state"];
  }
  if (/saas/i.test(input.sector ?? "")) {
    return ["billing plan", "permission state", "feature flag"];
  }
  return ["API", "state", "veri tutarlılığı"];
}

function bestSignal(input: NedaHumanReportInput) {
  return (
    generatePositiveSignals(input)[0] ??
    `${contextTerms(input)[0]} tarafında değerlendirilebilir teknik sinyal veriyor.`
  );
}

function bestRisk(input: NedaHumanReportInput) {
  return (
    generateMainRisks(input)[0] ??
    "Karar gerekçesi görüşmede doğrulanmalı."
  );
}

function firstVerificationPhrase(input: NedaHumanReportInput) {
  return generateFirstVerificationPoint(input, {
    primaryNarrativeLens: "strong_but_verify",
  });
}

function segmentSupportPhrase(input: NedaHumanReportInput) {
  if (input.segment === "A") return "güçlü teknik kanıt ve rol bağlamıyla uyumlu karar sırası";
  if (input.segment === "B") return "anlamlı teknik sinyaller ve görüşmeye değer problem farkındalığı";
  if (input.segment === "C") return "temel problem farkındalığı";
  return "sınırlı teknik kanıt";
}

function segmentLimitPhrase(input: NedaHumanReportInput) {
  if (input.segment === "A") return "bazı iddiaların gerçek proje örneğiyle doğrulanması faydalı olur";
  if (input.segment === "B") return "bazı production ve trade-off kararları görüşmede netleşmeli";
  if (input.segment === "C") return "rol/kıdem beklentisi için gereken teknik kanıt yoğunluğu sınırlı kaldı";
  return "rol beklentisi için yeterli teknik kanıt oluşmadı";
}

function humanizeSignal(signal: string, input: NedaHumanReportInput) {
  const formatted = formatSectorLanguage(signal, input);
  if (/güçlü senior|hemen görüş/i.test(formatted) && isWeakGeneric(input)) {
    return `${contextTerms(input)[0]} tarafında olumlu ama doğrulanması gereken sinyal var.`;
  }
  return formatted.endsWith(".") ? formatted : `${formatted}.`;
}

function humanizeRisk(risk: string, input: NedaHumanReportInput) {
  const formatted = formatSectorLanguage(risk, input)
    .replace(/zayıf aday/gi, "teknik kanıt sınırlı")
    .replace(/yetersiz/gi, "ek doğrulama gerekir")
    .replace(/başarısız/gi, "sınırlı kaldı");
  return formatted.endsWith(".") ? formatted : `${formatted}.`;
}

function formatSectorLanguage(value: string, input: NedaHumanReportInput) {
  let result = value;
  if (isDataAnalyticsReport(input)) {
    result = result
      .replace(/permission state|feature flag|billing plan|entitlement state/gi, "dashboard metriği / event kaynağı")
      .replace(/source of truth/gi, "doğru veri kaynağı")
      .replace(/log\/API\/DB|log, API veya DB|API\/DB|API|DB/gi, "SQL/event/dashboard")
      .replace(/frontend\/backend veri akışı/gi, "dashboard/event/metrik veri akışı")
      .replace(/retry|idempotency|duplicate callback|webhook/gi, "duplicate user / event tracking kontrolü");
  }
  if (/saas|fullstack/i.test(`${input.sector} ${input.roleFamily}`)) {
    result = result
      .replace(/subscription state and CRM webhook check/gi, "billing plan / permission state consistency")
      .replace(/CRM webhook/gi, "permission endpoint")
      .replace(/subscription/gi, "billing plan");
  }
  if (/fintech/i.test(input.sector ?? "")) {
    result = result
      .replace(/subscription state and CRM webhook check/gi, "transaction / ledger state consistency")
      .replace(/CRM webhook/gi, "payment callback")
      .replace(/subscription/gi, "transaction");
  }
  if (/logistics/i.test(input.sector ?? "")) {
    result = result
      .replace(/subscription state and CRM webhook check/gi, "shipment / carrier status consistency")
      .replace(/CRM webhook/gi, "carrier status update")
      .replace(/billing plan|permission contract/gi, "shipment status contract")
      .replace(/subscription/gi, "shipment");
  }
  return result;
}

function isDataAnalyticsReport(input: NedaHumanReportInput) {
  if (isSeniorFullStackMetricReportingReport(input)) return false;
  return /data|analytics|analyst|metric|metrik|dashboard|funnel|sql|event tracking/i.test(
    [
      input.roleFamily,
      input.scenarioType,
      input.scenarioMetadata?.scenarioType,
      input.scenarioMetadata?.title,
      input.scenarioMetadata?.candidateTask,
      input.mustHaveSkills?.join(" "),
      input.strongSignals.join(" "),
      input.weakSignals.join(" "),
    ]
      .filter(Boolean)
      .join(" ")
  );
}

function isSeniorFullStackMetricReportingReport(input: NedaHumanReportInput) {
  const text = [
    input.roleFamily,
    input.seniority,
    input.sector,
    input.scenarioType,
    input.scenarioMetadata?.scenarioType,
    input.scenarioMetadata?.title,
    input.scenarioMetadata?.candidateTask,
    input.mustHaveSkills?.join(" "),
    input.strongSignals.join(" "),
    input.weakSignals.join(" "),
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  return (
    /full.?stack|fullstack/.test(text) &&
    /senior/.test(text) &&
    /metric|metrik|report|rapor|dashboard|reporting/.test(text) &&
    /architecture|mimari|standard|standart|dictionary|contract|api|edtech|education|learning/.test(
      text
    )
  );
}

function hasInsufficientTechnicalEvidence(input: NedaHumanReportInput) {
  return (
    input.insufficientTechnicalEvidence === true ||
    input.technicalScenarioInvalidReason === "insufficient_or_nonsense_evidence"
  );
}

function isWeakGeneric(input: NedaHumanReportInput) {
  return (
    input.weakMixedGenericCapApplied ||
    hasCap(input, /WEAK_MIXED_GENERIC/i) ||
    input.shortAnswerCalibration?.scoreCapReason ===
      "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP" ||
    (input.shortAnswerCalibration?.evidenceDensityOverall === "low" &&
      input.shortAnswerCalibration?.followUpSeverity === "required")
  );
}

function isLowPriorityGuarded(
  input: NedaHumanReportInput,
  lenses: { primaryNarrativeLens: NarrativeLens; secondaryNarrativeLens?: NarrativeLens }
) {
  const lowScoreOrSegment = input.segment === "D" || input.overallFit < 50;
  if (!lowScoreOrSegment) return false;
  if (
    lenses.primaryNarrativeLens === "short_but_precise" ||
    lenses.secondaryNarrativeLens === "hidden_potential"
  ) {
    return input.segment === "D" || input.overallFit < 45;
  }
  return true;
}

function hasLongGeneric(input: NedaHumanReportInput) {
  return (
    input.longGenericCapApplied ||
    input.shortAnswerCalibration?.longButGenericDetected ||
    input.shortAnswerCalibration?.overallAnswerClass === "long_generic" ||
    hasCap(input, /LONG_GENERIC/i)
  );
}

function hasMeaningfulTechnicalAnchor(input: NedaHumanReportInput) {
  if (input.shortAnswerCalibration?.shortButStrongDetected) return true;
  if ((input.shortAnswerCalibration?.hardTechnicalAnchorCount ?? 0) >= 2) return true;
  const text = [...input.strongSignals, ...input.weakSignals].join(" ");
  return /source of truth|idempot|retry|rollback|reconciliation|log|API|DB|data model|veri modeli|service state|permission state|feature flag|billing plan|transaction|ledger|shipment|carrier|cache|stale|audit|correlation/i.test(text);
}

function hasCap(input: NedaHumanReportInput, pattern: RegExp) {
  return (input.capsApplied ?? []).some((cap) => {
    const reason = typeof cap === "string" ? cap : cap.reason ?? "";
    return pattern.test(reason);
  });
}

function evidenceTypesFrom(evaluation: Evaluation) {
  const text = [...evaluation.strengths, ...evaluation.risks].join(" ");
  const types: string[] = [];
  if (/log|api|db|state|source of truth|idempot/i.test(text)) types.push("teknik kanıt");
  if (/müşteri|operasyon|customer|operation|ürün/i.test(text)) types.push("ürün/operasyon etkisi");
  if (/test|verify|doğrula/i.test(text)) types.push("test/doğrulama kanıtı");
  if (/production|rollback|monitoring|reconciliation/i.test(text)) types.push("production risk");
  if (/standard|guardrail|checklist|feedback/i.test(text)) types.push("ekip standardı");
  return types;
}

function listPriorityLabel(value: ListPriority) {
  const labels: Record<ListPriority, string> = {
    very_strong_candidate: "Çok Güçlü Aday",
    priority_candidate: "Öncelikli Aday",
    worth_reviewing: "İncelenmeye Değer",
    reserve_pool: "Yedek Havuz",
    low_priority: "Düşük Öncelik",
  };
  return labels[value];
}

function interviewActionLabel(value: InterviewAction) {
  const labels: Record<InterviewAction, string> = {
    interview_now: "Hemen Görüş",
    verify_in_interview: "Görüşmede Doğrula",
    verify_voice_pending: "Verify Voice Bekleniyor",
    request_more_evidence: "Ek Kanıt İste",
    hold: "Beklet",
  };
  return labels[value];
}

function suggestedNextAction(value: InterviewAction) {
  if (value === "interview_now") return "Adayla teknik görüşme planlayın.";
  if (value === "verify_in_interview") return "Görüşmede ilk doğrulama noktasını doğrudan açın.";
  if (value === "verify_voice_pending") return "Verify Voice tamamlandıktan sonra karar verin.";
  if (value === "request_more_evidence") return "Adaydan proje/incident örneği veya ek teknik kanıt isteyin.";
  return "Adayı şimdilik bekletin veya daha güçlü kanıtlı adayları önceleyin.";
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return asRecord(parsed);
    } catch {
      return {};
    }
  }

  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function booleanValue(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function unique(items: string[]) {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}
