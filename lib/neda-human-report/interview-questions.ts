import type {
  InterviewQuestionAnchorType,
  InterviewQuestionCard,
  InterviewQuestionSet,
  InterviewQuestionSource,
  NarrativeLens,
  NedaHumanReportInput,
} from "@/lib/neda-human-report/types";
import {
  sanitizeRoleSafeInterviewCards,
  sanitizeRoleSafeInterviewQuestionSet,
  type RoleSafeInterviewContext,
} from "@/lib/neda-human-report/role-safe-interview-pack";

export type CandidateQuestionTargetType =
  | "missing_source_of_truth"
  | "missing_evidence_chain"
  | "missing_rollback_reconciliation"
  | "missing_idempotency_retry"
  | "missing_production_risk"
  | "missing_team_standard"
  | "long_generic_needs_incident"
  | "short_precise_needs_expansion"
  | "hidden_potential_probe"
  | "strong_candidate_tradeoff"
  | "low_fit_basic_evidence"
  | "github_project_verification"
  | "sector_specific_consistency";

export type CandidateQuestionTarget = {
  type: CandidateQuestionTargetType;
  priority: number;
  reason: string;
  question: string;
};

export type CandidateQuestionContext = {
  primaryNarrativeLens: NarrativeLens;
  secondaryNarrativeLens?: NarrativeLens;
  positiveSignals?: string[];
  mainRisks?: string[];
  firstVerificationPoint?: string;
};

export function generateCandidateSpecificInterviewQuestions(
  input: NedaHumanReportInput,
  context: CandidateQuestionContext
): string[] {
  return buildCandidateSpecificInterviewQuestionSet(input, context)
    .primaryQuestions.map((question) => question.question);
}

export function buildCandidateSpecificInterviewQuestionSet(
  input: NedaHumanReportInput,
  context: CandidateQuestionContext
): InterviewQuestionSet {
  if (input.insufficientTechnicalEvidence) {
    return sanitizeRoleSafeInterviewQuestionSet(
      buildInsufficientEvidenceInterviewQuestionSet(input),
      roleSafeContextFromHumanReportInput(input)
    );
  }
  const evidence = collectCandidateEvidence(input, context);
  if (isSeniorFullStackMetricReportingInput(input, evidence)) {
    return buildSeniorFullStackMetricReportingInterviewQuestionSet(
      input,
      evidence
    );
  }
  if (isDataAnalyticsInput(input, evidence)) {
    return buildDataAnalyticsInterviewQuestionSet(input, evidence);
  }
  const targets = dedupeQuestionCards([
    buildStrongClaimQuestion(input, evidence),
    buildWeakSignalQuestion(input, evidence),
    buildSourceOfTruthCard(input, evidence, "technical_answer"),
    buildFollowUpCard(input, evidence),
    buildProductionCard(input, evidence, "technical_answer"),
    buildReconciliationCard(input, evidence, "technical_answer"),
    buildTechnicalEvidenceCard(input, evidence, "technical_answer"),
    buildGithubProjectCard(input, evidence),
    buildOwnershipCard(input, evidence),
    buildTradeoffCard(input, evidence),
    buildSkillMatchCard(input, evidence),
    buildAiUsageCard(input, evidence),
    ...buildQuestionTargets(input, context)
      .sort((a, b) => a.priority - b.priority)
      .map((target, index) => targetToCard(target, input, evidence, index)),
  ].filter((item): item is InterviewQuestionCard => Boolean(item)));

  const primaryQuestions = selectPrimaryQuestions(targets, input, evidence);
  const deepDiveQuestions = selectDeepDiveQuestions(targets, primaryQuestions);

  return sanitizeRoleSafeInterviewQuestionSet(
    {
      primaryQuestions,
      deepDiveQuestions,
    },
    roleSafeContextFromHumanReportInput(input)
  );
}

function roleSafeContextFromHumanReportInput(
  input: NedaHumanReportInput
): RoleSafeInterviewContext {
  const scenario = input.scenarioMetadata;
  return {
    jobTitle: scenario?.jobAnalysis?.jobTitle,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    sector: input.sector,
    scenarioTitle: scenario?.title,
    scenarioType: input.scenarioType ?? scenario?.scenarioType,
    candidateTask: scenario?.candidateTask,
    testedSkills: input.mustHaveSkills ?? scenario?.testedSkills,
    measuredSkillAreas: scenario?.measuredSkillAreas,
    candidateAnswers: input.candidateAnswers,
  };
}

function buildSeniorFullStackMetricReportingInterviewQuestionSet(
  input: NedaHumanReportInput,
  evidence: CandidateEvidence
): InterviewQuestionSet {
  const technicalAnchor = seniorMetricTechnicalAnchor(input, evidence);
  const missingAnchor = evidence.weakText
    ? evidence.anchors.missing_signal
    : "Metric/reporting standardı görüşmede mimari karar olarak açılmalı.";
  const projectAnchor = evidence.hasProjectNote
    ? evidence.anchors.github_project
    : "Gerçek proje veya sistem tasarımı örneği görüşmede doğrulanmalı.";

  const cards = dedupeQuestionCards([
    questionCard({
      id: "senior-metric-source-of-truth",
      category: "Doğru kaynak / kayıt kararı",
      source: "technical_answer",
      anchor: technicalAnchor,
      anchorType: "technical_answer",
      question:
        `${technicalAnchor} Dashboard query'si ile backend report API farklı sonuç verdiğinde hangi kaynağı geçici olarak esas alır, kalıcı çözüm için hangi metric dictionary veya compute standardını kurarsın?`,
      why:
        "Senior Full-stack metric/reporting senaryosunda doğru kaynak ve kalıcı standardizasyon kararı ana sinyaldir.",
    }),
    questionCard({
      id: "senior-metric-contract-versioning",
      category: "Trade-off / karar gerekçesi",
      source: "technical_answer",
      anchor: technicalAnchor,
      anchorType: "solution",
      question:
        "İşe yerleşme metriği için source of truth, metric dictionary ve versioning kararını nasıl tasarlarsın?",
      why:
        "Metrik tanımı değiştiğinde dashboard, API ve ekiplerin aynı tanımı kullanmasını nasıl sağlayacağı doğrulanmalı.",
    }),
    questionCard({
      id: "senior-metric-validation",
      category: "Test / kalite kanıtı",
      source: "technical_answer",
      anchor: technicalAnchor,
      anchorType: "debugging",
      question:
        "Event tracking, DB kaydı ve report API çıktısı arasında tutarlılığı hangi test, reconciliation veya alert kontrolüyle doğrularsın?",
      why:
        "Cevaptaki validation/reconciliation iddiası canlı sistemde hangi kontrolle güvenceye alınacağı üzerinden açılmalı.",
    }),
    questionCard({
      id: "senior-metric-migration",
      category: "Production risk / guardrail",
      source: "scenario_fallback",
      anchor: missingAnchor,
      anchorType: "missing_signal",
      question:
        "Yeni event tracking eklenince eski raporlama kırılıyorsa backward compatibility ve migration planını nasıl kurarsın?",
      why:
        "Senior seviyede raporlama standardı migration ve geriye uyumluluk riskiyle birlikte düşünülmelidir.",
    }),
    questionCard({
      id: "senior-metric-review-standard",
      category: "Ownership / cevabı sahiplenme",
      source: "scenario_fallback",
      anchor: missingAnchor,
      anchorType: "ownership",
      question:
        "Junior veya mid geliştiricinin bu alana eklediği kodu review ederken hangi mimari ve veri güvenilirliği risklerini açarsın?",
      why:
        "Senior Full-stack rolünde teknik liderlik, ekip standardı ve sürdürülebilir karar dili doğrulanmalı.",
    }),
    evidence.hasProjectNote
      ? questionCard({
          id: "senior-metric-project",
          category: "Gerçek proje / GitHub doğrulama",
          source: "github_project",
          anchor: projectAnchor,
          anchorType: "github_project",
          question:
            `${projectAnchor} Daha önce kurduğun bir report API, dashboard veya metric contract çalışmasında hangi somut çıktı ya da karar dokümanını gösterebilirsin?`,
          why:
            "GitHub/proje notu otomatik doğrulanmadı; gerçek senior mimari katkı somut çıktıyla teyit edilmeli.",
        })
      : null,
    input.aiUsageDeclared === true
      ? questionCard({
          id: "senior-metric-ai",
          category: "AI kullanım sahiplenmesi",
          source: "ownership",
          anchor: "AI desteği kullandığını belirtmişsin.",
          anchorType: "ai_usage",
          question:
            "AI desteği kullandıysan, metric/reporting mimarisi için final teknik kararını hangi kendi sistem kanıtınla verdin?",
          why:
            "AI kullanımı tek başına risk değildir; senior teknik kararın aday tarafından sahiplenildiği doğrulanmalı.",
        })
      : null,
  ].filter((item): item is InterviewQuestionCard => Boolean(item)));

  return {
    primaryQuestions: cards.slice(0, 3),
    deepDiveQuestions: cards.slice(3, 8),
  };
}

function buildInsufficientEvidenceInterviewQuestionSet(
  input: NedaHumanReportInput
): InterviewQuestionSet {
  const dataContext = isDataAnalyticsInput(input);
  const cards = [
    questionCard({
      id: "insufficient-basic-restatement",
      category: "Temel doğrulama",
      source: "missing_signal",
      anchor: "Yazılı teknik yanıtlar değerlendirilebilir kanıt içermiyor.",
      anchorType: "missing_signal",
      question: "Bu senaryoda yaşanan problemi kendi cümlelerinle açıklar mısın?",
      why:
        "Adayın senaryoyu gerçekten anlayıp anlamadığı yazılı yanıtlardan doğrulanamadı.",
    }),
    questionCard({
      id: "insufficient-basic-evidence",
      category: dataContext ? "Senaryoyu yeniden açıklama" : "Temel doğrulama",
      source: "missing_signal",
      anchor: "Teknik yaklaşım yazılı yanıtlardan doğrulanamadı.",
      anchorType: "missing_signal",
      question: dataContext
        ? "Funnel'ın 2. adımında düşüş olup olmadığını hangi temel veriyle kontrol ederdin?"
        : "Bu senaryoda problemi doğrulamak için ilk hangi temel veri veya kaydı kontrol ederdin?",
      why:
        "Teknik yaklaşım kurulmadığı için önce en temel doğrulama adımı canlı olarak görülmeli.",
    }),
    questionCard({
      id: "insufficient-source-check",
      category: "Kanıt eksikliği",
      source: "missing_signal",
      anchor: "Yanıtlar boş, çok kısa veya anlamsız.",
      anchorType: "missing_signal",
      question: dataContext
        ? "Dashboard'daki metrik ile ham event verisi farklı çıkarsa neyi kontrol ederdin?"
        : "Ekrandaki sonuç ile kaynak veri farklı çıkarsa neyi kontrol ederdin?",
      why:
        "Adaydan teknik kanıt sırasını baştan ve basit seviyede açıklaması istenmeli.",
    }),
    questionCard({
      id: "insufficient-work-sample",
      category: "Örnek çalışma iste",
      source: "missing_signal",
      anchor: "GitHub/proje veya teknik çıktı kanıtı yazılı yanıtlarda yeterli değil.",
      anchorType: "missing_signal",
      question: dataContext
        ? "Daha önce yaptığın bir SQL, dashboard veya veri analizi çalışmasından somut bir örnek gösterebilir misin?"
        : "Daha önce yaptığın benzer bir teknik çalışmadan somut bir örnek gösterebilir misin?",
      why:
        "Yazılı senaryo kanıtı yoksa adaydan gerçek çalışma örneği veya somut çıktı istenmeli.",
    }),
    questionCard({
      id: "insufficient-step-by-step",
      category: "Canlı doğrulama",
      source: "missing_signal",
      anchor: "Bu başvuruda teknik cevap kısa veya değerlendirilemez kaldı.",
      anchorType: "missing_signal",
      question:
        "Bu başvuruda teknik cevabın kısa kaldı; görüşmede çözüm yaklaşımını adım adım anlatabilir misin?",
      why:
        "Adayın teknik yaklaşımı ancak canlı açıklama veya ek kanıtla değerlendirilebilir.",
    }),
  ];

  return {
    primaryQuestions: cards.slice(0, 3),
    deepDiveQuestions: cards.slice(3, 8),
  };
}

function buildDataAnalyticsInterviewQuestionSet(
  input: NedaHumanReportInput,
  evidence: CandidateEvidence
): InterviewQuestionSet {
  const technicalAnchor = dataTechnicalAnchor(evidence);
  const followUpAnchor = evidence.followUpText
    ? evidence.anchors.follow_up
    : "Cevabında funnel/event/metrik kontrolüne temas ediyorsun.";
  const missingAnchor = evidence.weakText
    ? evidence.anchors.missing_signal
    : "Data validation ve metrik tanımı görüşmede netleşmeli.";
  const projectAnchor = evidence.hasProjectNote
    ? evidence.anchors.github_project
    : "Proje örneği görüşmede canlı doğrulanmalı.";
  const aiAnchor = "AI desteği kullandığını belirtmişsin.";

  const cards = dedupeQuestionCards([
    questionCard({
      id: "data-primary-funnel-vs-tracking",
      category: "Teknik kanıt sırası",
      source: "technical_answer",
      anchor: technicalAnchor,
      anchorType: "technical_answer",
      question:
        `${technicalAnchor} Funnel'ın 2. adımındaki düşüşün gerçek kullanıcı davranışı mı yoksa event tracking hatası mı olduğunu hangi iki kanıtla ayırırsın?`,
      why:
        "Adayın funnel/event farkındalığı var; teknik ekip bu düşüşü hangi SQL/event kanıtıyla ayıracağını duymalı.",
    }),
    questionCard({
      id: "data-primary-source-metric",
      category: "Doğru kaynak / kayıt kararı",
      source: evidence.followUpText ? "follow_up" : "missing_signal",
      anchor: followUpAnchor,
      anchorType: evidence.followUpText ? "follow_up" : "missing_signal",
      question:
        `${followUpAnchor} Dashboard metriği ile SQL/event tablosu farklı sonuç verirse hangi kaydı doğru kaynak kabul edersin; bu kararı hangi metrik tanımı, filtre veya event kaydıyla doğrularsın?`,
      why:
        "Data/Analytics senaryosunda doğru kaynak kararı dashboard değil, metrik tanımı ve ham event kanıtıyla netleşmeli.",
    }),
    questionCard({
      id: "data-primary-segment-duplicate",
      category: "Test / kalite kanıtı",
      source: "missing_signal",
      anchor: missingAnchor,
      anchorType: "missing_signal",
      question:
        `${missingAnchor} Segment filtresi, duplicate user veya event parametresi değişikliği funnel düşüşünü nasıl yanlış gösterebilir; bunu hangi SQL kontrolüyle test edersin?`,
      why:
        "Adayın data validation derinliği sınırlıysa segment, duplicate user ve event parametresi kontrolleri görüşmede açılmalı.",
    }),
    questionCard({
      id: "data-deep-event-order",
      category: "Teknik kanıt sırası",
      source: "technical_answer",
      anchor: technicalAnchor,
      anchorType: "debugging",
      question:
        `${technicalAnchor} Event adlarını ve unique user sayısını kontrol ederken event sıralaması, event_timestamp veya session/user_id eşleşmesini nasıl kontrol ederdin?`,
      why:
        "Event tracking iddiası varsa zaman, kullanıcı ve oturum eşleşmesi teknik görüşmede somutlaştırılmalı.",
    }),
    questionCard({
      id: "data-deep-segment-breakdown",
      category: "Reconciliation / kalıcı doğrulama",
      source: "scenario_fallback",
      anchor: missingAnchor,
      anchorType: "weak_signal",
      question:
        `${missingAnchor} Funnel düşüşünün sadece bir segmentte olup olmadığını hangi kırılımlarla incelerdin?`,
      why:
        "Segment/cohort kırılımı adayın yüzeysel dashboard okumasından çıkıp veri analizi yapabildiğini gösterir.",
    }),
    questionCard({
      id: "data-deep-stakeholder",
      category: "Trade-off / karar gerekçesi",
      source: "scenario_fallback",
      anchor: "Bulguyu ürün veya growth ekibinin kararına bağlaman beklenir.",
      anchorType: "ownership",
      question:
        "Bulguyu ürün veya growth ekibinin kararına bağlaman beklenir. Metrik tanımı değişmişse dashboard ve ham event kaynağı arasındaki farkı teknik olmayan ekibe nasıl açıklarsın?",
      why:
        "Data rolünde teknik doğrulamanın yanında bulgunun ürün kararına etkisini açık anlatma sinyali gerekir.",
    }),
    evidence.hasProjectNote
      ? questionCard({
          id: "data-deep-project",
          category: "Gerçek proje / GitHub doğrulama",
          source: "github_project",
          anchor: projectAnchor,
          anchorType: "github_project",
          question:
            `${projectAnchor} Funnel veya dashboard çalışmanda hangi tablo, event veya query çıktısını görüşmede gösterebilirsin?`,
          why:
            "GitHub/proje notu otomatik doğrulanmadı; gerçek proje katkısı SQL/event çıktısıyla teyit edilmeli.",
        })
      : null,
    input.aiUsageDeclared === true
      ? questionCard({
          id: "data-deep-ai",
          category: "AI kullanım sahiplenmesi",
          source: "ownership",
          anchor: aiAnchor,
          anchorType: "ai_usage",
          question:
            `${aiAnchor} Final teknik kararını AI önerisinden bağımsız olarak hangi SQL/event/dashboard kanıtıyla verdin?`,
          why:
            "AI kullanımı tek başına risk değildir; adayın nihai veri kararını kendi kanıtıyla savunması gerekir.",
        })
      : null,
  ].filter((item): item is InterviewQuestionCard => Boolean(item)));

  const filledCards = [...cards];
  const dataFallbackDeepDiveQuestions: InterviewQuestionCard[] = [
    questionCard({
      id: "data-deep-metric-definition",
      category: "Skill match doğrulama",
      source: "skill_profile",
      anchor: "Metrik tanımı, filtre ve zaman aralığı kararı rolün ana sinyali.",
      anchorType: "skill_profile",
      question:
        "Metrik tanımı, filtre ve zaman aralığı kararı rolün ana sinyali. Aktif kullanıcı veya funnel metriği değiştiğinde hangi tanım değişikliğini önce kontrol edersin?",
      why:
        "Data/Analytics rolünde adayın SQL sonucunu metrik tanımıyla birlikte okuyup okumadığı doğrulanmalı.",
    }),
    questionCard({
      id: "data-deep-quality-monitoring",
      category: "Production risk / guardrail",
      source: "missing_signal",
      anchor: "Data quality kontrolü yazılı cevapta sınırlıysa görüşmede açılmalı.",
      anchorType: "missing_signal",
      question:
        "Data quality kontrolü yazılı cevapta sınırlıysa görüşmede açılmalı. Event sayısı veya dashboard metriği aniden değiştiğinde hangi kontrol veya alarmı kurarsın?",
      why:
        "Funnel/event senaryosunda kalıcı güvence, sadece tek seferlik SQL kontrolünden değil veri kalite izleme yaklaşımından gelir.",
    }),
  ];
  for (const card of dataFallbackDeepDiveQuestions) {
    if (filledCards.length >= 8) break;
    if (!filledCards.some((item) => item.id === card.id)) filledCards.push(card);
  }

  const primaryQuestions = filledCards.slice(0, 3);
  const deepDiveQuestions = filledCards
    .slice(3)
    .filter((card) => !primaryQuestions.some((item) => item.id === card.id))
    .slice(0, 5);

  return { primaryQuestions, deepDiveQuestions };
}

export function buildQuestionTargets(
  input: NedaHumanReportInput,
  context: CandidateQuestionContext
): CandidateQuestionTarget[] {
  const text = signalText(input, context);
  const targets: CandidateQuestionTarget[] = [];
  const add = (target: CandidateQuestionTarget) => {
    if (!targets.some((item) => item.type === target.type)) targets.push(target);
  };

  add({
    type: "sector_specific_consistency",
    priority: 30,
    reason: "Sektör ve rol bağlamında ana state tutarlılığı doğrulanmalı.",
    question: sectorConsistencyQuestion(input),
  });

  if (
    /source of truth|doğru kaynak|doğru kabul|ana kayıt|ana servis/i.test(text) ||
    isWeakEvidence(input) ||
    context.primaryNarrativeLens === "strong_but_verify"
  ) {
    add({
      type: "missing_source_of_truth",
      priority: isStrongLens(context.primaryNarrativeLens) ? 12 : 8,
      reason: "Doğru kabul edilecek kayıt/servis kararı görüşmede açılmalı.",
      question: sourceOfTruthQuestion(input),
    });
  }

  if (
    /kanıt|log|api|db|veri|evidence|request|response|kayıt/i.test(text) ||
    isWeakEvidence(input)
  ) {
    add({
      type: "missing_evidence_chain",
      priority: isWeakEvidence(input) ? 5 : 16,
      reason: "Adayın kanıt toplama sırası aday özelinde netleşmeli.",
      question: evidenceChainQuestion(input),
    });
  }

  if (/rollback|reconciliation|geri al|tutarsızlığı düzelt/i.test(text)) {
    add({
      type: "missing_rollback_reconciliation",
      priority: isStrongLens(context.primaryNarrativeLens) ? 6 : 14,
      reason: "Rollback/reconciliation kararı yazılı cevapta görüldü veya eksik kaldı.",
      question: rollbackReconciliationQuestion(input),
    });
  }

  if (
    /idempot|retry|duplicate|tekrar|webhook|event/i.test(text) ||
    /fintech|backend/i.test(`${input.sector} ${input.roleFamily}`)
  ) {
    add({
      type: "missing_idempotency_retry",
      priority: /fintech/i.test(input.sector ?? "") ? 7 : 18,
      reason: "Tekrarlanan olay/retry durumunda state bozulmamalı.",
      question: idempotencyRetryQuestion(input),
    });
  }

  if (
    /production|canlı|monitoring|observability|guardrail|risk|incident/i.test(text) ||
    /senior/i.test(input.seniority ?? "")
  ) {
    add({
      type: "missing_production_risk",
      priority: isStrongLens(context.primaryNarrativeLens) ? 9 : 17,
      reason: "Production riski ve guardrail kararı doğrulanmalı.",
      question: productionRiskQuestion(input),
    });
  }

  if (/team|ekip|standard|guardrail|checklist|feedback|junior|mid/i.test(text)) {
    add({
      type: "missing_team_standard",
      priority: isStrongLens(context.primaryNarrativeLens) ? 24 : 19,
      reason: "Ekip standardı veya tekrar önleme yaklaşımı netleşmeli.",
      question: teamStandardQuestion(input),
    });
  }

  if (context.primaryNarrativeLens === "long_but_low_evidence" || input.longGenericCapApplied) {
    add({
      type: "long_generic_needs_incident",
      priority: 1,
      reason: "Uzun anlatım gerçek teknik kanıta indirilmeli.",
      question: incidentEvidenceQuestion(input),
    });
  }

  if (
    context.primaryNarrativeLens === "short_but_precise" ||
    input.shortAnswerCalibration?.shortButStrongDetected
  ) {
    add({
      type: "short_precise_needs_expansion",
      priority: 1,
      reason: "Kısa ama doğru teknik ayrım kendi verisiyle açtırılmalı.",
      question: shortPreciseExpansionQuestion(input, context),
    });
  }

  if (
    context.primaryNarrativeLens === "hidden_potential" ||
    context.secondaryNarrativeLens === "hidden_potential"
  ) {
    add({
      type: "hidden_potential_probe",
      priority: 3,
      reason: "Sınırlı ama anlamlı problem farkındalığı somutlaştırılmalı.",
      question: hiddenPotentialQuestion(input),
    });
  }

  if (context.primaryNarrativeLens === "low_fit" || input.segment === "D") {
    add({
      type: "low_fit_basic_evidence",
      priority: 2,
      reason: "Düşük kanıtlı cevapta temel problem framing doğrulanmalı.",
      question: lowFitQuestion(input),
    });
  }

  if (isStrongLens(context.primaryNarrativeLens)) {
    add({
      type: "strong_candidate_tradeoff",
      priority: 2,
      reason: "Güçlü adayda temel bilgi yerine trade-off ve karar savunması sorulmalı.",
      question: strongTradeoffQuestion(input, context),
    });
  }

  if (/github|proje|repo|katkı/i.test(text)) {
    add({
      type: "github_project_verification",
      priority: 20,
      reason: "Proje/GitHub kanıtı otomatik doğrulanmadıysa görüşmede teyit edilmeli.",
      question: "Yazılı cevabındaki teknik kararı daha önceki bir proje veya GitHub katkısında nasıl uyguladın; hangi somut çıktıyla gösterebilirsin?",
    });
  }

  if (targets.length < 3) {
    add({
      type: "missing_evidence_chain",
      priority: 40,
      reason: "Varsayılan aday özelinde kanıt sırası doğrulaması.",
      question: evidenceChainQuestion(input),
    });
    add({
      type: "missing_production_risk",
      priority: 41,
      reason: "Varsayılan production/doğrulama sorusu.",
      question: productionRiskQuestion(input),
    });
  }

  return sanitizeRoleSafeInterviewCards(
    targets.slice(0, 8),
    roleSafeContextFromHumanReportInput(input)
  );
}

type CandidateEvidence = {
  text: string;
  scenarioText: string;
  technicalText: string;
  followUpText: string;
  githubText: string;
  skillText: string;
  strongText: string;
  weakText: string;
  hasStateConsistency: boolean;
  hasPayment: boolean;
  hasPermission: boolean;
  hasCacheEndpoint: boolean;
  hasIdempotency: boolean;
  hasReconciliation: boolean;
  hasTechnicalCacheEndpoint: boolean;
  hasTechnicalIdempotency: boolean;
  hasTechnicalReconciliation: boolean;
  hasMonitoring: boolean;
  hasProjectNote: boolean;
  hasAiUsage: boolean;
  primaryAnchor: string;
  weakAnchor: string;
  productionAnchor: string;
  anchors: Record<InterviewQuestionAnchorType, string>;
  sourceContext: string;
};

const CATEGORY_SIGNAL: Record<string, string> = {
  "Doğru kaynak / kayıt kararı": "Doğru kaynak kararı",
  "Teknik kanıt sırası": "Teknik kanıt sırası",
  "Production risk / guardrail": "Production risk sahiplenmesi",
  "Reconciliation / kalıcı doğrulama": "Kalıcı doğrulama",
  "Gerçek proje / GitHub doğrulama": "Gerçek proje kanıtı",
  "Trade-off / karar gerekçesi": "Trade-off kararı",
  "Ownership / cevabı sahiplenme": "Karar sahiplenme",
  "Test / kalite kanıtı": "Test/kalite kanıtı",
  "AI kullanım sahiplenmesi": "AI kullanım sahiplenmesi",
  "Skill match doğrulama": "Skill match doğrulama",
};

function collectCandidateEvidence(
  input: NedaHumanReportInput,
  context: CandidateQuestionContext
): CandidateEvidence {
  const scenarioText = [
    input.scenarioMetadata?.title,
    input.scenarioMetadata?.scenarioType,
    input.scenarioMetadata?.companyContext,
    input.scenarioMetadata?.problemContext,
    ...(input.scenarioMetadata?.reportedProblems ?? []),
    input.scenarioMetadata?.candidateTask,
  ]
    .filter(Boolean)
    .join(" ");
  const technicalText = [
    ...(input.technicalAnswerSnippets?.map((item) => item.value) ?? []),
    ...(input.candidateAnswers ?? []),
  ].join(" ");
  const followUpText = input.followUpAnswerSnippets
    ?.map((item) => `${item.label}: ${item.value}`)
    .join(" ") ?? "";
  const githubText = [input.githubRepoUrl, input.githubProjectNote]
    .filter(Boolean)
    .join(" ");
  const skillText = [
    ...(input.selectedMappedTestedSkills ?? []),
    ...(input.selectedSupportingSkills ?? []),
    ...(input.mustHaveSkills ?? []),
    ...(input.niceToHaveSkills ?? []),
  ].join(" ");
  const strongText = [
    ...input.strongSignals,
    ...(context.positiveSignals ?? []),
  ].join(" ");
  const weakText = [
    ...input.weakSignals,
    ...input.missingSignals,
    ...input.detectedRisks,
    ...(context.mainRisks ?? []),
  ].join(" ");
  const text = [
    scenarioText,
    technicalText,
    followUpText,
    githubText,
    skillText,
    strongText,
    weakText,
    context.firstVerificationPoint,
  ].join(" ");
  const normalized = normalizeQuestion(text);
  const positiveNormalized = normalizeQuestion(`${technicalText} ${strongText}`);
  const hasPayment = /payment|odeme|abonelik|subscription|paket|order|siparis|inventory|stok/.test(
    normalized
  );
  const hasPermission = /permission|yetki|feature flag|billing plan|entitlement/.test(
    normalized
  );
  const hasCacheEndpoint = /cache|endpoint|api response|request|response/.test(
    normalized
  );
  const hasIdempotency = /idempot|retry|duplicate|webhook|event/.test(normalized);
  const hasReconciliation = /reconciliation|reconcile|kalici|karsilastir|monitoring|alert/.test(
    normalized
  );
  const hasMonitoring = /monitoring|alert|observability|test|guardrail|production|canli/.test(
    normalized
  );
  const hasStateConsistency =
    hasPayment ||
    hasPermission ||
    /state|status|veri tutarl|data consist|source of truth|dogru kaynak|dogru kayit|db|log|event/.test(
      normalized
    );

  const sourceContext = sourceContextLabel(input, normalized);
  const anchors = buildCandidateAnchorPool(input, {
    normalizedText: normalized,
    technicalText,
    followUpText,
    githubText,
    skillText,
    weakText,
    sourceContext,
  });

  return {
    text,
    scenarioText,
    technicalText,
    followUpText,
    githubText,
    skillText,
    strongText,
    weakText,
    hasStateConsistency,
    hasPayment,
    hasPermission,
    hasCacheEndpoint,
    hasIdempotency,
    hasReconciliation,
    hasTechnicalCacheEndpoint: /cache|endpoint|api response|request|response/.test(
      positiveNormalized
    ),
    hasTechnicalIdempotency: /idempot|retry|duplicate|webhook|event/.test(
      positiveNormalized
    ),
    hasTechnicalReconciliation: /reconciliation|reconcile|monitoring|alert/.test(
      positiveNormalized
    ),
    hasMonitoring,
    hasProjectNote: githubText.trim().length > 20,
    hasAiUsage:
      input.aiUsageDeclared === true ||
      /ai|chatgpt|yapay zeka|kullandim|kullandım/.test(
          normalizeQuestion(input.aiUsageExplanation ?? "")
      ),
    primaryAnchor: anchors.technical_answer,
    weakAnchor: anchors.weak_signal,
    productionAnchor: anchors.solution,
    anchors,
    sourceContext,
  };
}

function isDataAnalyticsInput(
  input: NedaHumanReportInput,
  evidence?: CandidateEvidence
) {
  if (isSeniorFullStackMetricReportingInput(input, evidence)) return false;
  return /data|analytics|analyst|metric|metrik|dashboard|funnel|sql|event tracking/i.test(
    [
      input.roleFamily,
      input.scenarioType,
      input.scenarioMetadata?.scenarioType,
      input.scenarioMetadata?.title,
      input.scenarioMetadata?.candidateTask,
      input.mustHaveSkills?.join(" "),
      evidence?.scenarioText,
    ]
      .filter(Boolean)
      .join(" ")
  );
}

function isSeniorFullStackMetricReportingInput(
  input: NedaHumanReportInput,
  evidence?: CandidateEvidence
) {
  const text = normalizeQuestion(
    [
      input.roleFamily,
      input.seniority,
      input.sector,
      input.scenarioType,
      input.scenarioMetadata?.scenarioType,
      input.scenarioMetadata?.title,
      input.scenarioMetadata?.candidateTask,
      input.mustHaveSkills?.join(" "),
      input.strongSignals.join(" "),
      evidence?.scenarioText,
      evidence?.technicalText,
    ]
      .filter(Boolean)
      .join(" ")
  );
  return (
    /full.?stack|fullstack/.test(text) &&
    /senior/.test(text) &&
    /metric|metrik|report|rapor|dashboard|reporting/.test(text) &&
    /architecture|mimari|standard|standart|dictionary|contract|api|edtech|education|learning/.test(
      text
    )
  );
}

function seniorMetricTechnicalAnchor(
  input: NedaHumanReportInput,
  evidence: CandidateEvidence
) {
  const text = normalizeQuestion(`${evidence.technicalText} ${input.strongSignals.join(" ")}`);
  if (/metric dictionary|metric contract|metrik sozluk|metrik sözlük|source of truth|dogru kaynak|doğru kaynak/.test(text)) {
    return "Cevabında metric dictionary, source of truth veya metrik standardı öneriyorsun.";
  }
  if (/report api|backend api|dashboard|query|sorgu/.test(text)) {
    return "Cevabında dashboard query'si ile backend report API tutarlılığını ele alıyorsun.";
  }
  if (/reconciliation|alert|monitor|validation|dogrul|doğrul/.test(text)) {
    return "Cevabında validation, reconciliation veya alert kontrolü öneriyorsun.";
  }
  return "Yazılı cevabında metric/reporting mimarisi için senior düzeyde karar alanları kuruyorsun.";
}

function dataTechnicalAnchor(evidence: CandidateEvidence) {
  const text = normalizeQuestion(evidence.technicalText);
  if (/count distinct|user_id|unique user|tekil kullanici|tekil kullanıcı/.test(text)) {
    return "Cevabında unique user veya user_id sayımıyla SQL kontrolüne temas ediyorsun.";
  }
  if (/event|funnel|dashboard|metric|metrik|sql|segment/.test(text)) {
    return "Cevabında funnel, event veya dashboard metriği üzerinden kontrol yapacağını söylüyorsun.";
  }
  return "Yazılı cevabında data senaryosuna temel bir kontrol yaklaşımı kuruyorsun.";
}

function buildStrongClaimQuestion(
  input: NedaHumanReportInput,
  evidence: CandidateEvidence
): InterviewQuestionCard {
  if (input.longGenericCapApplied || input.shortAnswerCalibration?.longButGenericDetected) {
    return questionCard({
      id: "primary-long-generic-incident",
      category: "Gerçek proje / GitHub doğrulama",
      source: "missing_signal",
      anchor: "Yazılı cevabın geniş ama teknik kanıt yoğunluğu sınırlı görünüyor.",
      anchorType: "missing_signal",
      question:
        `Yazılı cevabın geniş ama teknik kanıt yoğunluğu sınırlı görünüyor. Benzer bir proje veya incident örneğinde hangi log/API/DB kanıtıyla karar verdiğini anlatır mısın?`,
      why:
        "Uzun anlatım gerçek teknik kanıta indirilmeli; adayın deneyim derinliği somut örnekle doğrulanmalı.",
    });
  }
  if (input.segment === "D" || input.evidenceConfidence === "LOW") {
    return questionCard({
      id: "primary-low-fit-evidence",
      category: "Teknik kanıt sırası",
      source: "missing_signal",
      anchor: "Yazılı cevabında temel teknik kanıtlar sınırlı kalıyor.",
      anchorType: "missing_signal",
      question:
        `Yazılı cevabında temel teknik kanıtlar sınırlı kalıyor. ${evidence.sourceContext} için ilk hangi log/API/DB kaydına bakar ve ne görürsen kök nedeni anlarsın?`,
      why:
        "Düşük kanıtlı cevapta temel problem framing ve ilk kanıt sırası doğrulanmalı.",
    });
  }
  if (evidence.hasTechnicalIdempotency) {
    return questionCard({
      id: "primary-idempotency",
      category: "Production risk / guardrail",
      source: "technical_answer",
      anchor: evidence.primaryAnchor,
      anchorType: "technical_answer",
      question:
        `${evidence.primaryAnchor} Duplicate callback veya retry geldiğinde aynı event'in ikinci kez işlenmediğini hangi teknik kontrolle garanti edersin?`,
      why:
        "Aday retry/idempotency tarafında güçlü sinyal veriyor; bu iddianın canlı sistemde nasıl garanti edildiği netleşmeli.",
    });
  }
  if (evidence.hasTechnicalReconciliation) {
    return questionCard({
      id: "primary-reconciliation",
      category: "Reconciliation / kalıcı doğrulama",
      source: "technical_answer",
      anchor: evidence.primaryAnchor,
      anchorType: "technical_answer",
      question:
        `${evidence.primaryAnchor} Reconciliation akışında hangi kayıtları karşılaştırır, hangisini karar verici kabul edersin?`,
      why:
        "Aday kalıcı doğrulama öneriyor; teknik ekip hangi kayıtları karşılaştıracağını duymalı.",
    });
  }
  if (evidence.hasTechnicalCacheEndpoint) {
    return questionCard({
      id: "primary-cache-endpoint",
      category: "Teknik kanıt sırası",
      source: "technical_answer",
      anchor: evidence.primaryAnchor,
      anchorType: "technical_answer",
      question:
        `${evidence.primaryAnchor} ${evidence.sourceContext} eski kaldığında bunun cache problemi mi, update problemi mi, yoksa event gecikmesi mi olduğunu hangi sırayla ayırırsın?`,
      why:
        "Aday cache/endpoint farkını fark etmiş; kalıcı veri tutarlılığı kararını hangi kanıt sırasıyla verdiği netleşmeli.",
    });
  }
  return buildSourceOfTruthCard(input, evidence, "technical_answer");
}

function buildWeakSignalQuestion(
  input: NedaHumanReportInput,
  evidence: CandidateEvidence
): InterviewQuestionCard {
  const weak = normalizeQuestion(evidence.weakText);
  if (/idempot|retry|duplicate|webhook|event/.test(weak) && !evidence.hasIdempotency) {
    return questionCard({
      id: "weak-idempotency-gap",
      category: "Production risk / guardrail",
      source: "weak_signal",
      anchor: evidence.weakAnchor,
      anchorType: "weak_signal",
      question:
        `${evidence.weakAnchor} Duplicate callback veya retry kaynaklı state bozulmasını engellemek için hangi kontrolü eklersin?`,
      why:
        "Adayın cevabında retry/idempotency derinliği sınırlı; canlı sistemde state bozulmasını nasıl önleyeceği açılmalı.",
    });
  }
  if (/kanit|log|api|db|request|response/.test(weak)) {
    return questionCard({
      id: "weak-evidence-chain",
      category: "Teknik kanıt sırası",
      source: "weak_signal",
      anchor: evidence.weakAnchor,
      anchorType: "weak_signal",
      question:
        `${evidence.weakAnchor} İlk iki teknik kanıtın ne olur: log/API/DB kayıtlarından hangisini hangi sırayla karşılaştırırsın?`,
      why:
        "Aday doğru başlıklara temas ediyor; ancak kanıt sırasını daha somut anlatması gerekiyor.",
    });
  }
  return buildSourceOfTruthCard(input, evidence, "missing_signal");
}

function buildSourceOfTruthCard(
  input: NedaHumanReportInput,
  evidence: CandidateEvidence,
  source: InterviewQuestionSource
): InterviewQuestionCard {
  const anchorType: InterviewQuestionAnchorType =
    evidence.followUpText ? "follow_up" : source === "missing_signal" ? "missing_signal" : "technical_answer";
  const anchor = evidence.anchors[anchorType] || evidence.primaryAnchor;
  const context = evidence.hasPermission
    ? "Yetki durumu, feature flag ve billing plan çeliştiğinde"
    : evidence.hasPayment
      ? "Ödeme başarılı ama abonelik/paket veya sipariş state'i eski kaldığında"
      : `${evidence.sourceContext} farklı kayıtlar arasında çeliştiğinde`;
  return questionCard({
    id: "source-of-truth",
    category: "Doğru kaynak / kayıt kararı",
    source,
    anchor,
    anchorType,
    question:
      `${anchor} ${context} hangi kaydı doğru kaynak kabul edersin ve kararını hangi kayıtla doğrularsın?`,
    why:
      "Aday veri tutarsızlığını fark ediyor; çelişki durumunda hangi kaydı karar verici kabul edeceği netleşmeli.",
  });
}

function buildFollowUpCard(
  _input: NedaHumanReportInput,
  evidence: CandidateEvidence
): InterviewQuestionCard | null {
  if (!evidence.followUpText.trim()) return null;
  return questionCard({
    id: "follow-up-field-check",
    category: "Production risk / guardrail",
    source: "follow_up",
    anchor: evidence.anchors.follow_up,
    anchorType: "follow_up",
    question:
      `${evidence.anchors.follow_up} Aynı payment callback veya state güncellemesi iki kez gelirse tekrar işlenmeyi hangi alan veya kayıtla ayırt edersin?`,
    why:
      "Follow-up cevabı adayın karar alanlarını gösteriyor; tekrar işleme veya state bozulması riskini hangi kayıtla ayıracağı netleşmeli.",
  });
}

function buildProductionCard(
  _input: NedaHumanReportInput,
  evidence: CandidateEvidence,
  source: InterviewQuestionSource
): InterviewQuestionCard {
  const anchor = evidence.anchors.solution;
  return questionCard({
    id: "production-risk",
    category: "Production risk / guardrail",
    source,
    anchor,
    anchorType: "solution",
    question:
      `${anchor} Canlıya almadan önce retry, cache veya state güncelleme sırasını hangi test/kontrol ile güvenceye alırsın?`,
    why:
      "Aday çözüm öneriyor; canlıya almadan önce hangi riski nasıl kapatacağını açıklamalı.",
  });
}

function buildReconciliationCard(
  _input: NedaHumanReportInput,
  evidence: CandidateEvidence,
  source: InterviewQuestionSource
): InterviewQuestionCard {
  const anchorType: InterviewQuestionAnchorType = evidence.hasReconciliation
    ? "solution"
    : "missing_signal";
  const anchor = evidence.anchors[anchorType];
  return questionCard({
    id: "reconciliation",
    category: "Reconciliation / kalıcı doğrulama",
    source,
    anchor,
    anchorType,
    question:
      `${anchor} Bu tutarsızlığın tekrar etmediğini hangi monitoring, reconciliation veya düzeltme job'ı ile kanıtlarsın?`,
    why:
      "Kalıcı çözüm yalnızca fix değildir; tekrar eden tutarsızlıkları yakalayacak kontrol akışı gerekir.",
  });
}

function buildTechnicalEvidenceCard(
  _input: NedaHumanReportInput,
  evidence: CandidateEvidence,
  source: InterviewQuestionSource
): InterviewQuestionCard {
  const anchor = evidence.anchors.debugging;
  return questionCard({
    id: "technical-evidence-order",
    category: "Teknik kanıt sırası",
    source,
    anchor,
    anchorType: "debugging",
    question:
      `${anchor} İlk bakacağın iki teknik kanıt ne olurdu: log, API response, DB kaydı veya event akışı içinde nasıl sıralarsın?`,
    why:
      "Aday teknik analiz yapıyor; ilk bakacağı log/API/DB kanıtlarını hangi sırayla kullanacağı somutlaşmalı.",
  });
}

function buildGithubProjectCard(
  _input: NedaHumanReportInput,
  evidence: CandidateEvidence
): InterviewQuestionCard | null {
  if (!evidence.hasProjectNote) return null;
  return questionCard({
    id: "github-project",
    category: "Gerçek proje / GitHub doğrulama",
    source: "github_project",
    anchor: evidence.anchors.github_project,
    anchorType: "github_project",
    question:
      `${evidence.anchors.github_project} Bu projede state tutarlılığı veya hata analizi gerektiren bir akışı hangi endpoint/log/tablo çıktısıyla gösterebilirsin?`,
    why:
      "Aday proje bağlamı veriyor; yazılı teknik kararlarını gerçek katkı veya proje çıktısıyla desteklemesi gerekiyor.",
  });
}

function buildOwnershipCard(
  _input: NedaHumanReportInput,
  evidence: CandidateEvidence
): InterviewQuestionCard {
  const anchor = evidence.followUpText
    ? evidence.anchors.ownership
    : evidence.primaryAnchor;
  return questionCard({
    id: "ownership",
    category: "Ownership / cevabı sahiplenme",
    source: evidence.followUpText ? "follow_up" : "ownership",
    anchor,
    anchorType: evidence.followUpText ? "ownership" : "technical_answer",
    question:
      `${anchor} Bu teknik kararı hangi varsayımla aldığını ve yanlış çıkarsa hangi kanıtla geri döneceğini nasıl açıklarsın?`,
    why:
      "Adayın teknik kararı kendi deneyimi ve kanıtlarıyla sahiplenip sahiplenmediği görüşmede netleşmeli.",
  });
}

function buildTradeoffCard(
  _input: NedaHumanReportInput,
  evidence: CandidateEvidence
): InterviewQuestionCard {
  const anchor = evidence.anchors.solution;
  return questionCard({
    id: "tradeoff",
    category: "Trade-off / karar gerekçesi",
    source: "technical_answer",
    anchor,
    anchorType: "solution",
    question:
      `${anchor} Hızlı düzeltme ile kalıcı çözüm arasında hangi koşulda hangi yaklaşımı seçerdin?`,
    why:
      "Aday çözüm öneriyor; hızlı düzeltme ile kalıcı çözüm arasındaki karar kriteri netleşmeli.",
  });
}

function buildSkillMatchCard(
  input: NedaHumanReportInput,
  evidence: CandidateEvidence
): InterviewQuestionCard | null {
  const skills = input.selectedMappedTestedSkills?.length
    ? input.selectedMappedTestedSkills.slice(0, 2).join(" ve ")
    : input.mustHaveSkills?.slice(0, 2).join(" ve ");
  if (!skills) return null;
  return questionCard({
    id: "skill-match",
    category: "Skill match doğrulama",
    source: "skill_profile",
    anchor: evidence.anchors.skill_profile,
    anchorType: "skill_profile",
    question:
      `${evidence.anchors.skill_profile} Yazılı cevabındaki hangi teknik karar bu alanları gerçekten kullandığını gösteriyor?`,
    why:
      "Ana yetenek beyanı rol uyumu sinyalidir; teknik cevapla nasıl desteklendiği doğrulanmalı.",
  });
}

function buildAiUsageCard(
  input: NedaHumanReportInput,
  _evidence: CandidateEvidence
): InterviewQuestionCard | null {
  if (input.aiUsageDeclared !== true) return null;
  return questionCard({
    id: "ai-usage",
    category: "AI kullanım sahiplenmesi",
    source: "ownership",
    anchor: "AI desteği kullandığını belirtmişsin.",
    anchorType: "ai_usage",
    question:
      "AI desteği kullandığını belirtmişsin. Nihai teknik kararı kendi analizinde hangi log/API/DB kanıtıyla verdin?",
    why:
      "AI kullanımı tek başına risk değildir; adayın nihai teknik kararı sahiplenmesi ve kanıtla savunması gerekir.",
  });
}

function targetToCard(
  target: CandidateQuestionTarget,
  input: NedaHumanReportInput,
  evidence: CandidateEvidence,
  index: number
): InterviewQuestionCard {
  const category = categoryForTarget(target.type);
  const anchorType = anchorTypeForTarget(target.type);
  const anchor = evidence.anchors[anchorType] || evidence.primaryAnchor || scenarioAnchor(input);
  return questionCard({
    id: `fallback-${target.type}-${index}`,
    category,
    source: "scenario_fallback",
    anchor,
    anchorType,
    question: `${anchor} ${contextualizeQuestion(target.question, evidence)}`,
    why: target.reason,
  });
}

function selectPrimaryQuestions(
  targets: InterviewQuestionCard[],
  input: NedaHumanReportInput,
  evidence: CandidateEvidence
) {
  const selected: InterviewQuestionCard[] = [];
  const add = (card: InterviewQuestionCard | undefined) => {
    if (!card) return;
    if (selected.some((item) => item.category === card.category)) return;
    const anchorType = cardAnchorType(card);
    if (selected.some((item) => cardAnchorType(item) === anchorType)) return;
    const opening = openingPhrase(card.question);
    if (opening && selected.some((item) => openingPhrase(item.question) === opening)) return;
    selected.push(card);
  };

  add(targets.find((item) => item.id.startsWith("primary-")) ?? targets[0]);

  const sourceCard = targets.find(
    (item) => item.category === "Doğru kaynak / kayıt kararı"
  );
  if (evidence.hasStateConsistency) add(sourceCard);

  const followUpCard = targets.find((item) => item.source === "follow_up");
  add(followUpCard);

  const weakCard = targets.find(
    (item) =>
      item.source === "weak_signal" ||
      item.source === "missing_signal" ||
      item.id.startsWith("weak-")
  );
  add(weakCard);

  const productionCard = targets.find((item) =>
    [
      "Production risk / guardrail",
      "Reconciliation / kalıcı doğrulama",
      "Test / kalite kanıtı",
      "Gerçek proje / GitHub doğrulama",
    ].includes(item.category)
  );
  add(productionCard);

  for (const card of targets) {
    if (selected.length >= 3) break;
    add(card);
  }

  const fallback = buildQuestionTargets(input, {
    primaryNarrativeLens: contextLens(input),
  }).map((target, index) => targetToCard(target, input, evidence, index));
  for (const card of fallback) {
    if (selected.length >= 3) break;
    add(card);
  }

  return selected.slice(0, 3);
}

function selectDeepDiveQuestions(
  targets: InterviewQuestionCard[],
  primaryQuestions: InterviewQuestionCard[]
) {
  const primaryKeys = new Set(primaryQuestions.map((item) => normalizeQuestion(item.question)));
  const anchorUseCount = new Map<InterviewQuestionAnchorType, number>();
  for (const card of primaryQuestions) {
    const type = cardAnchorType(card);
    anchorUseCount.set(type, (anchorUseCount.get(type) ?? 0) + 1);
  }
  const result: InterviewQuestionCard[] = [];
  let previousCategory = "";
  let previousOpening = "";

  const canUse = (card: InterviewQuestionCard) => {
    const key = normalizeQuestion(card.question);
    if (primaryKeys.has(key)) return false;
    if (result.some((item) => normalizeQuestion(item.question) === key)) return false;
    if (previousCategory && previousCategory === card.category) return false;
    const opening = openingPhrase(card.question);
    if (previousOpening && opening && previousOpening === opening) return false;
    const anchorType = cardAnchorType(card);
    return (anchorUseCount.get(anchorType) ?? 0) < 2;
  };

  const push = (card: InterviewQuestionCard) => {
    result.push(card);
    previousCategory = card.category;
    previousOpening = openingPhrase(card.question);
    const anchorType = cardAnchorType(card);
    anchorUseCount.set(anchorType, (anchorUseCount.get(anchorType) ?? 0) + 1);
  };

  for (const card of targets) {
    if (result.length >= 5) break;
    if (!canUse(card)) continue;
    push(card);
  }

  for (const category of [
    "Gerçek proje / GitHub doğrulama",
    "AI kullanım sahiplenmesi",
  ]) {
    const required = targets.find((card) => card.category === category);
    if (!required) continue;
    const key = normalizeQuestion(required.question);
    if (primaryKeys.has(key)) continue;
    if (result.some((card) => normalizeQuestion(card.question) === key)) continue;
    const anchorType = cardAnchorType(required);
    if ((anchorUseCount.get(anchorType) ?? 0) >= 2) continue;
    if (result.length < 5 && (!previousCategory || previousCategory !== required.category)) {
      push(required);
    } else if (result.length > 0) {
      const replaced = result[result.length - 1];
      anchorUseCount.set(cardAnchorType(replaced), Math.max(0, (anchorUseCount.get(cardAnchorType(replaced)) ?? 1) - 1));
      result[result.length - 1] = required;
      previousCategory = required.category;
      previousOpening = openingPhrase(required.question);
      anchorUseCount.set(anchorType, (anchorUseCount.get(anchorType) ?? 0) + 1);
    }
  }

  return result.slice(0, 5);
}

function dedupeQuestionCards(cards: InterviewQuestionCard[]) {
  const seenQuestion: string[] = [];
  const result: InterviewQuestionCard[] = [];
  for (const card of cards) {
    const question = removeVagueQuestionStart(ensureQuestion(card.question));
    const key = normalizeQuestion(question);
    if (!key || seenQuestion.some((existing) => isNearDuplicate(existing, key))) {
      continue;
    }
    seenQuestion.push(key);
    result.push({ ...card, question });
  }
  return result;
}

function questionCard({
  id,
  category,
  question,
  why,
  source,
  anchor,
  anchorType,
}: {
  id: string;
  category: string;
  question: string;
  why: string;
  source: InterviewQuestionSource;
  anchor?: string;
  anchorType?: InterviewQuestionAnchorType;
}): InterviewQuestionCard {
  return {
    id,
    category,
    question: removeVagueQuestionStart(ensureQuestion(question)),
    why,
    signal: CATEGORY_SIGNAL[category] ?? category,
    anchor,
    anchorType,
    source,
  };
}

function buildCandidateAnchorPool(
  input: NedaHumanReportInput,
  evidence: {
    normalizedText: string;
    technicalText: string;
    followUpText: string;
    githubText: string;
    skillText: string;
    weakText: string;
    sourceContext: string;
  }
): Record<InterviewQuestionAnchorType, string> {
  const technicalText = normalizeQuestion(evidence.technicalText);
  const followUpText = normalizeQuestion(evidence.followUpText);
  const weakText = normalizeQuestion(evidence.weakText);
  const positiveText = normalizeQuestion(
    `${evidence.technicalText} ${input.strongSignals.join(" ")}`
  );
  const skillText = evidence.skillText.trim();
  const scenario = scenarioAnchor(input);

  const technical = /idempot|retry|duplicate|webhook|event/.test(positiveText)
    ? "Cevabında retry/idempotency ve event akışına temas ediyorsun."
    : /reconciliation|reconcile|monitoring|alert/.test(positiveText)
      ? "Cevabında reconciliation veya monitoring kontrolü öneriyorsun."
      : /cache|endpoint|api response|request|response/.test(positiveText)
        ? "Cevabında cache ve endpoint response farkına değindin."
        : /payment|odeme|abonelik|subscription|paket|order|siparis/.test(positiveText)
          ? "Cevabında ödeme, paket ve servis state tutarlılığını birlikte ele alıyorsun."
          : scenario;

  const debugging = /mobil|mobile|operasyon|panel/.test(technicalText) &&
    /response|endpoint|api/.test(technicalText)
    ? "Debugging yaklaşımında mobil uygulama response'u ile operasyon paneli response'unu karşılaştıracağını söylüyorsun."
    : /cache|endpoint|response/.test(technicalText)
      ? "İnceleme yaklaşımında cache ve endpoint response farkını ayırmaya çalışıyorsun."
      : /log|api|db|veri|kayit|kayıt/.test(technicalText)
        ? "Debugging yaklaşımında log, API veya DB kayıtlarıyla iz süreceğini söylüyorsun."
        : "İnceleme yaklaşımında teknik kanıt sırasını kurmaya çalışıyorsun.";

  const solution = /cache|temiz|invalidation|paket|package update/.test(technicalText)
    ? "Çözüm önerinde cache temizliği ve paket/state güncellemesini öne çıkarıyorsun."
    : /idempot|retry|duplicate|webhook|event/.test(technicalText)
      ? "Çözüm önerinde retry/idempotency kontrolünü öne çıkarıyorsun."
      : /reconciliation|reconcile|monitoring|alert/.test(technicalText)
        ? "Çözüm önerinde reconciliation veya monitoring akışı öneriyorsun."
        : "Çözüm önerinde servis state'ini düzeltmeye odaklanıyorsun.";

  const followUp = /useri?d|packagei?d|paymentstatus|updatedat|transaction|eventi?d/.test(
    followUpText
  )
    ? "Follow-up cevabında userId, packageId, paymentStatus veya updatedAt gibi karar alanlarını kritik gördün."
    : followUpText
      ? "Follow-up cevabında teknik kararını aday özelinde açıyorsun."
      : "Follow-up cevabı sınırlı; karar gerekçesi görüşmede açılmalı.";

  const github = isSeniorFullStackMetricReportingInput(input)
    ? /report|dashboard|metric|metrik|api|architecture|mimari/i.test(evidence.githubText)
      ? "GitHub/proje notunda report API, dashboard veya metric architecture çalışmasından bahsediyorsun."
      : "GitHub/proje notunda senior full-stack mimari katkı görüşmede netleşmeli."
    : isDataAnalyticsInput(input)
    ? /sql|event|dashboard|funnel|metric|metrik|query/i.test(evidence.githubText)
      ? "GitHub/proje notunda funnel, dashboard veya SQL çıktısı içeren bir data çalışmasından bahsediyorsun."
      : "GitHub/proje notunda data analiziyle ilişkili katkı görüşmede netleşmeli."
    : /rest api|crud|endpoint|backend|frontend|repo|github/i.test(evidence.githubText)
      ? "GitHub/proje notunda REST API, endpoint veya CRUD ağırlıklı bir katkıdan bahsediyorsun."
      : "GitHub/proje notunda benzer teknik bağlamdan bahsediyorsun.";

  const weak = /idempot|retry|duplicate|event|webhook/.test(weakText)
    ? "Cevabında idempotency ve tekrar işleme kontrolü sınırlı kalıyor."
    : /log|api|db|kanit|kanıt|request|response/.test(weakText)
      ? "Cevabında teknik kanıt sırası hâlâ netleşmiyor."
      : "Yazılı cevabında bazı teknik kanıtlar açık kalıyor.";

  const missing = /test|quality|kalite|reconciliation|monitoring|guardrail/.test(weakText)
    ? "Test, monitoring veya reconciliation kanıtı sınırlı görünüyor."
    : "Kalıcı doğrulama ve eksik sinyaller görüşmede açılmalı.";

  const skill = skillText
    ? `Ana yetenek profilinde ${skillText.split(/\s*,\s*|\s+ve\s+/).slice(0, 2).join(" ve ")} öne çıkıyor.`
    : "Ana yetenek profilindeki seçimler teknik cevapla birlikte okunmalı.";

  return {
    technical_answer: technical,
    debugging,
    solution,
    follow_up: followUp,
    github_project: github,
    weak_signal: weak,
    missing_signal: missing,
    ownership: followUpText
      ? "Follow-up cevaplarında teknik kararını kendi cümlelerinle gerekçelendiriyorsun."
      : "Teknik kararını görüşmede kendi kanıtlarınla sahiplenmen beklenir.",
    skill_profile: skill,
    ai_usage: "AI desteği kullandığını belirtmişsin.",
    scenario_context: scenario,
  };
}

function scenarioAnchor(input: NedaHumanReportInput) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "Metric/reporting mimarisi ve dashboard/report API tutarlılığı senaryosunda karar veriyorsun.";
  }
  if (/fintech/i.test(input.sector ?? "")) {
    return "Transaction ve ledger tutarlılığı senaryosunda karar veriyorsun.";
  }
  if (/logistics/i.test(input.sector ?? "")) {
    return "Shipment ve carrier status tutarlılığı senaryosunda karar veriyorsun.";
  }
  if (/frontend|gaming/i.test(`${input.roleFamily} ${input.sector}`)) {
    return "Dashboard/API state tutarlılığı senaryosunda karar veriyorsun.";
  }
  if (/saas|fullstack/i.test(`${input.sector} ${input.roleFamily}`)) {
    return "Permission, feature flag ve billing ilişkisini değerlendiriyorsun.";
  }
  return "Servis state ve veri tutarlılığı bağlamında karar veriyorsun.";
}

function sourceContextLabel(input: NedaHumanReportInput, normalizedText: string) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "dashboard query, backend report API ve metric definition standardı";
  }
  if (/payment|odeme|abonelik|subscription|paket|order|siparis|inventory|stok/.test(normalizedText)) {
    return "ödeme, abonelik/paket veya sipariş state'i";
  }
  if (/permission|yetki|feature flag|billing plan/.test(normalizedText)) {
    return "yetki, feature flag veya billing plan kaydı";
  }
  if (/frontend|gaming/i.test(`${input.roleFamily} ${input.sector}`)) {
    return "API response, cache veya component state";
  }
  if (/fintech/i.test(input.sector ?? "")) return "transaction veya ledger kaydı";
  if (/logistics/i.test(input.sector ?? "")) return "carrier event veya shipment status";
  return "servis state, API response veya DB kaydı";
}

function categoryForTarget(type: CandidateQuestionTargetType) {
  const map: Record<CandidateQuestionTargetType, string> = {
    missing_source_of_truth: "Doğru kaynak / kayıt kararı",
    missing_evidence_chain: "Teknik kanıt sırası",
    missing_rollback_reconciliation: "Reconciliation / kalıcı doğrulama",
    missing_idempotency_retry: "Production risk / guardrail",
    missing_production_risk: "Production risk / guardrail",
    missing_team_standard: "Test / kalite kanıtı",
    long_generic_needs_incident: "Gerçek proje / GitHub doğrulama",
    short_precise_needs_expansion: "Teknik kanıt sırası",
    hidden_potential_probe: "Teknik kanıt sırası",
    strong_candidate_tradeoff: "Trade-off / karar gerekçesi",
    low_fit_basic_evidence: "Teknik kanıt sırası",
    github_project_verification: "Gerçek proje / GitHub doğrulama",
    sector_specific_consistency: "Doğru kaynak / kayıt kararı",
  };
  return map[type];
}

function anchorTypeForTarget(type: CandidateQuestionTargetType): InterviewQuestionAnchorType {
  const map: Record<CandidateQuestionTargetType, InterviewQuestionAnchorType> = {
    missing_source_of_truth: "follow_up",
    missing_evidence_chain: "debugging",
    missing_rollback_reconciliation: "missing_signal",
    missing_idempotency_retry: "weak_signal",
    missing_production_risk: "solution",
    missing_team_standard: "missing_signal",
    long_generic_needs_incident: "missing_signal",
    short_precise_needs_expansion: "technical_answer",
    hidden_potential_probe: "debugging",
    strong_candidate_tradeoff: "solution",
    low_fit_basic_evidence: "missing_signal",
    github_project_verification: "github_project",
    sector_specific_consistency: "scenario_context",
  };
  return map[type];
}

function cardAnchorType(card: InterviewQuestionCard): InterviewQuestionAnchorType {
  if (card.anchorType) return card.anchorType;
  switch (card.source) {
    case "follow_up":
      return "follow_up";
    case "github_project":
      return "github_project";
    case "skill_profile":
      return "skill_profile";
    case "missing_signal":
      return "missing_signal";
    case "weak_signal":
      return "weak_signal";
    case "ownership":
      return "ownership";
    case "scenario_fallback":
      return "scenario_context";
    case "technical_answer":
    default:
      return "technical_answer";
  }
}

function openingPhrase(question: string) {
  const firstSentence = question.split(/[.!?]/)[0] ?? "";
  return normalizeQuestion(firstSentence).slice(0, 90);
}

function contextualizeQuestion(question: string, evidence: CandidateEvidence) {
  const cleaned = removeVagueQuestionStart(question);
  if (!/^bu\b/i.test(cleaned.trim())) return cleaned;
  return `${evidence.sourceContext} için ${cleaned.replace(/^bu\s+/i, "")}`;
}

function removeVagueQuestionStart(question: string) {
  return question
    .replace(/^Bu problemi doğrulamak için/i, "Somut teknik kararını doğrulamak için")
    .replace(/^Bu problemi hangi/i, "Bu teknik tutarsızlığı hangi")
    .replace(/^Bu çözümü doğrulamak için/i, "Canlıya almadan önce bu teknik akışı doğrulamak için")
    .replace(/^Bu çözümü canlıya almadan önce/i, "Canlıya almadan önce bu teknik akışta")
    .replace(/^Bu senaryoda hangi/i, "Bu teknik akışta hangi")
    .replace(/^Hangi teknik kanıtları/i, "Hangi log/API/DB kanıtlarını")
    .trim();
}

function contextLens(input: NedaHumanReportInput): NarrativeLens {
  if (input.segment === "D") return "low_fit";
  if (input.longGenericCapApplied) return "long_but_low_evidence";
  if (input.shortAnswerCalibration?.shortButStrongDetected) return "short_but_precise";
  if (input.evidenceConfidence === "HIGH") return "strong_consistent";
  return "strong_but_verify";
}

export function dedupeInterviewQuestions(questions: string[]): string[] {
  const seen: string[] = [];
  const result: string[] = [];
  for (const question of questions) {
    const cleaned = ensureQuestion(question.trim());
    if (!cleaned) continue;
    const key = normalizeQuestion(cleaned);
    if (seen.some((existing) => isNearDuplicate(existing, key))) continue;
    seen.push(key);
    result.push(cleaned);
  }
  return result;
}

export function isGenericInterviewQuestionSet(questions: string[]) {
  const text = questions.map(normalizeQuestion).join(" | ");
  return (
    /bu problemi dogrulamak icin hangi iki teknik kanita bakarsin/.test(text) &&
    /hizli fix kalici cozum arasinda/.test(text) &&
    /hatanin tekrar etmemesi icin hangi ekip standardini onerirsin/.test(text)
  );
}

export function questionMatchesTarget(
  question: string,
  target: CandidateQuestionTarget
) {
  return targetKeywords(target.type).some((pattern) => pattern.test(question));
}

function signalText(input: NedaHumanReportInput, context: CandidateQuestionContext) {
  return [
    input.strongSignals,
    input.weakSignals,
    input.missingSignals,
    input.detectedRisks,
    context.positiveSignals,
    context.mainRisks,
    context.firstVerificationPoint,
    input.shortAnswerCalibration?.overallAnswerClass,
    input.shortAnswerCalibration?.scoreCapReason,
    input.answerCompleteness,
    JSON.stringify(input.questionLevelAnalyses ?? []),
  ]
    .flat()
    .filter(Boolean)
    .join(" ");
}

function sourceOfTruthQuestion(input: NedaHumanReportInput) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "Dashboard query'si ile backend report API çelişirse geçici karar kaynağını ne seçer, kalıcı çözüm için hangi metric dictionary veya compute standardını kurarsın?";
  }
  if (isDataAnalyticsInput(input)) {
    return "Dashboard metriği ile SQL/event tablosu çelişirse hangi veri kaynağını esas alır ve bunu hangi metrik tanımı, filtre veya event kaydıyla doğrularsın?";
  }
  if (/fintech/i.test(input.sector ?? "")) {
    return "Transaction state ile ledger kaydı çelişirse hangisini doğru kabul eder ve bunu hangi payment callback, audit veya DB kaydıyla doğrularsın?";
  }
  if (/logistics/i.test(input.sector ?? "")) {
    return "Carrier API response ile internal shipment status farklıysa hangi kaydı doğru kabul eder ve bunu hangi event veya DB kaydıyla doğrularsın?";
  }
  if (/gaming/i.test(input.sector ?? "") || /frontend/i.test(input.roleFamily ?? "")) {
    return "Dashboard verisi ile component state çelişirse hangi request/response veya state kaydını doğru kabul edersin?";
  }
  if (/saas|fullstack/i.test(`${input.sector} ${input.roleFamily}`)) {
    return "Permission state, feature flag ve billing plan birbirini tutmuyorsa hangi kaydı doğru kabul eder ve bunu hangi log/API/DB kaydıyla doğrularsın?";
  }
  return "Bu senaryoda hangi kayıt veya servisi doğru kabul eder ve bunu hangi log/API/DB kaydıyla doğrularsın?";
}

function evidenceChainQuestion(input: NedaHumanReportInput) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "Bu metric/reporting tutarsızlığını doğrulamak için dashboard query, backend report API ve DB/event kaydı içinde ilk hangi iki kanıtı karşılaştırırsın?";
  }
  if (isDataAnalyticsInput(input)) {
    return "Funnel düşüşünü doğrulamak için dashboard metriği, SQL sorgusu ve ham event kaynağı içinde ilk hangi iki kanıtı karşılaştırırsın?";
  }
  if (/logistics/i.test(input.sector ?? "")) {
    return "Bu problemi doğrulamak için carrier API response, route event ve internal shipment status içinde ilk hangi iki kaydı karşılaştırırsın?";
  }
  if (/frontend|gaming/i.test(`${input.roleFamily} ${input.sector}`)) {
    return "Bu problemi doğrulamak için request sırası, API response ve component state içinde ilk hangi iki kanıta bakarsın?";
  }
  if (/fintech/i.test(input.sector ?? "")) {
    return "Bu problemi doğrulamak için payment callback, transaction state ve ledger kaydı içinde ilk hangi iki teknik kanıtı karşılaştırırsın?";
  }
  return "Bu problemi doğrulamak için ilk iki teknik kanıtın ne olurdu ve hangi bulgu seni kök nedene götürürdü?";
}

function rollbackReconciliationQuestion(input: NedaHumanReportInput) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "Dashboard ve report API farklı hesaplıyorsa metric definition, shared compute standardı ve reconciliation kontrolünü hangi sırayla kurarsın?";
  }
  if (isDataAnalyticsInput(input)) {
    return "Dashboard sonucu ile ham event kaynağı farklıysa metrik tanımı, segment filtresi ve zaman aralığını hangi sırayla doğrularsın?";
  }
  if (/fintech/i.test(input.sector ?? "")) {
    return "Hangi durumda transaction değişikliğini geri alır, hangi durumda ledger kayıtlarını karşılaştırıp compensating action uygularsın?";
  }
  if (/saas|fullstack/i.test(`${input.sector} ${input.roleFamily}`)) {
    return "Hangi durumda permission veya billing değişikliğini geri alır, hangi durumda kayıtları karşılaştırıp tutarsızlığı düzeltirsin?";
  }
  return "Hangi durumda değişikliği geri alır, hangi durumda kayıtları karşılaştırıp tutarsızlığı düzeltirsin?";
}

function idempotencyRetryQuestion(input: NedaHumanReportInput) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "Event/API verisi tekrar veya eksik geldiğinde report API sonucunun bozulmaması için hangi validation veya reconciliation kontrolünü kurarsın?";
  }
  if (isDataAnalyticsInput(input)) {
    return "Funnel düşüşü duplicate user, event parametresi veya tracking değişikliğinden kaynaklanıyorsa bunu hangi SQL kontrolüyle ayırırsın?";
  }
  if (/fintech/i.test(input.sector ?? "")) {
    return "Payment callback tekrar gelirse transaction state ve ledger kaydını idempotent şekilde nasıl korursun?";
  }
  if (/logistics/i.test(input.sector ?? "")) {
    return "Aynı route event veya carrier update tekrar gelirse shipment status’un eski event ile bozulmaması için nasıl bir retry/idempotency kontrolü kurarsın?";
  }
  return "Aynı olay tekrar gelirse sistem state’inin bozulmaması için nasıl bir idempotency veya retry kontrolü kurardın?";
}

function productionRiskQuestion(input: NedaHumanReportInput) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "Metric/reporting standardını canlıya almadan önce hangi migration, versioning veya monitoring guardrail'ini zorunlu görürdün?";
  }
  if (isDataAnalyticsInput(input)) {
    return "Bu metrik kararını paylaşmadan önce dashboard sonucunu hangi SQL/event doğrulamasıyla güvenceye alırdın?";
  }
  if (/senior/i.test(input.seniority ?? "")) {
    return "Bu çözümü canlıya almadan önce hangi production riskini kapatır, hangi monitoring veya guardrail’i zorunlu görürdün?";
  }
  return "Bu çözümü doğrulamak için hangi test veya guardrail’i eklerdin?";
}

function teamStandardQuestion(_input: NedaHumanReportInput) {
  return "Bu hatanın tekrar etmemesi için ekip standardı olarak hangi kontrolü, checklist’i veya otomasyonu değiştirirdin?";
}

function incidentEvidenceQuestion(input: NedaHumanReportInput) {
  const terms = domainEvidenceTerms(input);
  return `Anlattığın çözümü gerçek bir proje veya incident örneği üzerinden hangi ${terms} kanıtıyla doğrulardın?`;
}

function shortPreciseExpansionQuestion(
  input: NedaHumanReportInput,
  context: CandidateQuestionContext
) {
  const anchor = firstSpecificSignal(input, context);
  return `Kısa cevabında değindiğin ${anchor} kararını biraz açar mısın; bunu hangi veriyle doğrularsın?`;
}

function hiddenPotentialQuestion(input: NedaHumanReportInput) {
  return `Cevabında doğru bir problem farkındalığı var; bunu somutlaştırmak için ilk hangi ${domainEvidenceTerms(input)} kaydına bakardın?`;
}

function lowFitQuestion(input: NedaHumanReportInput) {
  return `Bu problemde ilk hangi ${domainEvidenceTerms(input)} kaydına bakardın ve ne görürsen sorunun kaynağını anlamış olurdun?`;
}

function strongTradeoffQuestion(
  input: NedaHumanReportInput,
  context: CandidateQuestionContext
) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "Yazılı cevabında metric/reporting standardı kuruyorsun; dashboard query ile report API farklılaştığında geçici çözüm ile kalıcı shared compute standardı arasında nasıl karar verirsin?";
  }
  if (/saas|fullstack/i.test(`${input.sector} ${input.roleFamily}`)) {
    return "Yazılı cevabında permission state, feature flag ve billing plan ilişkisini birlikte ele almışsın; bu sinyaller çeliştiğinde hangi kaydı doğru kabul eder ve kararını nasıl savunursun?";
  }
  if (/fintech/i.test(input.sector ?? "")) {
    return "Yazılı cevabında transaction ve ledger tutarlılığına temas etmişsin; transaction state ile ledger çeliştiğinde kararını hangi kanıtla savunursun?";
  }
  if (/logistics/i.test(input.sector ?? "")) {
    return "Yazılı cevabındaki shipment status ve carrier event ilişkisi çeliştiğinde hangi kaydı doğru kabul eder ve operasyon etkisini nasıl yönetirsin?";
  }
  const anchor = firstSpecificSignal(input, context);
  return `Yazılı cevabında ${anchor} ilişkisine temas etmişsin; iki teknik sinyal çeliştiğinde hangi kaydı doğru kabul eder ve kararını nasıl savunursun?`;
}

function sectorConsistencyQuestion(input: NedaHumanReportInput) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "Dashboard query, backend report API ve DB/event modeli farklı görünüyorsa kök nedeni hangi mimari ve validation kanıtıyla ayırırsın?";
  }
  if (isDataAnalyticsInput(input)) {
    return "Dashboard metriği, SQL sonucu ve event tablosu farklı görünüyorsa funnel düşüşünün gerçek davranış mı tracking hatası mı olduğunu nasıl ayırırsın?";
  }
  if (/fintech/i.test(input.sector ?? "")) {
    return "Payment callback, transaction state ve ledger kaydı aynı sonucu göstermiyorsa önce hangi tutarlılık kontrolünü yaparsın?";
  }
  if (/logistics/i.test(input.sector ?? "")) {
    return "Carrier API response, route event ve müşteri takip ekranı farklı görünüyorsa kök nedeni nasıl ayırırsın?";
  }
  if (/gaming/i.test(input.sector ?? "")) {
    return "Gaming dashboard metriği stale görünüyorsa cache, request sırası ve component state arasındaki farkı hangi kanıtla ayırırsın?";
  }
  if (/frontend/i.test(input.roleFamily ?? "")) {
    return "Dashboard kartı ile tablo aynı filtreye rağmen farklı veri gösteriyorsa state’in nerede stale kaldığını hangi kanıtla doğrularsın?";
  }
  if (/saas|fullstack/i.test(`${input.sector} ${input.roleFamily}`)) {
    return "Permission state, feature flag ve billing plan tutarsız görünüyorsa hangi API contract veya DB state kontrolüyle kök nedeni ayırırsın?";
  }
  return "Servis state ile veri modeli farklı görünüyorsa hangi iki teknik kanıtı önce karşılaştırırsın?";
}

function domainEvidenceTerms(input: NedaHumanReportInput) {
  if (isSeniorFullStackMetricReportingInput(input)) {
    return "dashboard query, report API veya DB/event validation";
  }
  if (isDataAnalyticsInput(input)) return "SQL sorgusu, dashboard metriği veya ham event";
  if (/fintech/i.test(input.sector ?? "")) return "payment callback, transaction veya ledger";
  if (/logistics/i.test(input.sector ?? "")) return "carrier API, shipment status veya route event";
  if (/gaming/i.test(input.sector ?? "")) return "dashboard metric, cache veya request";
  if (/frontend/i.test(input.roleFamily ?? "")) return "API response, component state veya request order";
  if (/saas|fullstack/i.test(`${input.sector} ${input.roleFamily}`)) return "permission state, feature flag veya API";
  return "log, API veya veri modeli";
}

function firstSpecificSignal(
  input: NedaHumanReportInput,
  context: CandidateQuestionContext
) {
  const text = signalText(input, context).toLocaleLowerCase("tr-TR");
  if (isSeniorFullStackMetricReportingInput(input)) return "metric/reporting standardı";
  if (/permission|feature|billing|yetki/.test(text)) return "permission state / feature flag";
  if (/dashboard|metric|metrik|funnel|sql|event/.test(text)) return "dashboard metriği / event kaynağı";
  if (/source of truth|doğru kabul|ana kayıt/.test(text)) return "source of truth";
  if (/rollback|reconciliation/.test(text)) return "rollback / reconciliation";
  if (/idempot|retry|duplicate/.test(text)) return "idempotency / retry";
  if (/transaction|ledger|payment/.test(text)) return "transaction / ledger";
  if (/shipment|carrier|eta|route/.test(text)) return "shipment / carrier status";
  if (/cache|stale|component|request/.test(text)) return "state / cache";
  return domainEvidenceTerms(input);
}

function isWeakEvidence(input: NedaHumanReportInput) {
  return (
    input.evidenceConfidence === "LOW" ||
    input.segment === "C" ||
    input.segment === "D" ||
    input.weakMixedGenericCapApplied ||
    input.shortAnswerCalibration?.evidenceDensityOverall === "low"
  );
}

function isStrongLens(lens: NarrativeLens) {
  return lens === "strong_consistent" || lens === "strong_but_verify";
}

function ensureQuestion(value: string) {
  if (!value) return "";
  return /[?？]$/.test(value) ? value : `${value.replace(/[.。]+$/, "")}?`;
}

function normalizeQuestion(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[ıİ]/g, "i")
    .replace(/[ğĞ]/g, "g")
    .replace(/[üÜ]/g, "u")
    .replace(/[şŞ]/g, "s")
    .replace(/[öÖ]/g, "o")
    .replace(/[çÇ]/g, "c")
    .replace(/[.,;:!?'"“”‘’()[\]{}]/g, "")
    .replace(/\s+ve\s+/g, " ")
    .replace(/\s+ile\s+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isNearDuplicate(existing: string, candidate: string) {
  if (existing === candidate) return true;
  const shorter = existing.length <= candidate.length ? existing : candidate;
  const longer = existing.length > candidate.length ? existing : candidate;
  return shorter.length >= 28 && longer.includes(shorter) && shorter.length / longer.length >= 0.7;
}

function targetKeywords(type: CandidateQuestionTargetType) {
  const map: Record<CandidateQuestionTargetType, RegExp[]> = {
    missing_source_of_truth: [/source of truth|doğru kabul|hangi kaydı doğru|hangi kayıt/i],
    missing_evidence_chain: [/ilk iki|kanıt|log|API|DB|request|response|kayıt/i],
    missing_rollback_reconciliation: [/rollback|geri al|reconciliation|tutarsızlığı düzelt|kayıtları karşılaştır/i],
    missing_idempotency_retry: [/idempot|retry|duplicate|tekrar|aynı olay/i],
    missing_production_risk: [/production|canlı|monitoring|guardrail|risk/i],
    missing_team_standard: [/ekip standard|checklist|otomasyon|tekrar etmemesi/i],
    long_generic_needs_incident: [/gerçek.*incident|proje.*incident|hangi.*kanıt/i],
    short_precise_needs_expansion: [/kısa cevabında|biraz açar mısın|hangi veriyle/i],
    hidden_potential_probe: [/problem farkındalığı|somutlaştır|ilk hangi/i],
    strong_candidate_tradeoff: [/çeliştiğinde|kararını nasıl savunursun|trade-off/i],
    low_fit_basic_evidence: [/ilk hangi|temel|sorunun kaynağını/i],
    github_project_verification: [/github|proje|katkı|somut çıktı/i],
    sector_specific_consistency: [/tutarsız|farklı görün|state|status|ledger|shipment|dashboard|permission/i],
  };
  return map[type];
}
