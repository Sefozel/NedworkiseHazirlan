import type {
  NedaHumanReportLayerOutput,
  NarrativeLens,
} from "@/lib/neda-human-report/types";
import {
  dedupeInterviewQuestions,
  isGenericInterviewQuestionSet,
} from "@/lib/neda-human-report/interview-questions";
import {
  sanitizeRoleSafeFirstVerificationPoint,
  sanitizeRoleSafeInterviewQuestionSet,
  sanitizeRoleSafeReportText,
  sanitizeRoleSafeQuestionStrings,
} from "@/lib/neda-human-report/role-safe-interview-pack";

export type HumanReportDisplayContext = {
  jobTitle?: string;
  roleFamily?: string;
  sector?: string;
  seniority?: string;
  scenarioTitle?: string;
  scenarioType?: string;
  candidateTask?: string;
  testedSkills?: string[];
  measuredSkillAreas?: string[];
  candidateAnswers?: string[];
};

export function formatHumanReportForCompanyDisplay(
  report: NedaHumanReportLayerOutput,
  context: HumanReportDisplayContext = {}
): NedaHumanReportLayerOutput {
  const positiveSignals = ensurePositiveSignals(
    formatVisibleItems(report.positiveSignals, context, 4).filter(
      isConcretePositiveSignal
    ),
    context
  );
  const mainRisks = prioritizeHumanReportRisks(
    formatVisibleItems(report.mainRisks, context, 8),
    report,
    context
  ).slice(0, 4);
  const supportingEvidence = formatVisibleItems(
    report.segmentReasoning.supportingEvidence,
    context,
    3
  );
  const limitingFactors = prioritizeHumanReportRisks(
    formatVisibleItems(report.segmentReasoning.limitingFactors, context, 6),
    report,
    context
  ).slice(0, 3);
  const primaryDrivers = formatVisibleItems(
    report.finalRecommendation.primaryDrivers,
    context,
    3
  );
  const finalLimitingFactors = prioritizeHumanReportRisks(
    formatVisibleItems(report.finalRecommendation.limitingFactors, context, 6),
    report,
    context
  ).slice(0, 3);

  const cleanedReport: NedaHumanReportLayerOutput = {
    ...report,
    humanSummary: polishHumanSummary(report.humanSummary, context),
    thinkingStyle: polishNarrativeText(report.thinkingStyle, context),
    positiveSignals,
    mainRisks,
    firstVerificationPoint: polishFirstVerificationPoint(
      report.firstVerificationPoint,
      context
    ),
    recommendedInterviewQuestions: formatInterviewQuestionsForDisplay(
      report.recommendedInterviewQuestions,
      context
    ),
    interviewQuestionSet: formatInterviewQuestionSetForDisplay(
      report.interviewQuestionSet,
      context
    ),
    voiceInterviewContext: polishVoiceContext(report.voiceInterviewContext, context),
    doNotOverclaim: dedupeHumanReportItems(report.doNotOverclaim)
      .map((item) => polishNarrativeText(item, context))
      .filter(isVisibleItem)
      .slice(0, 5),
    segmentReasoning: {
      ...report.segmentReasoning,
      summary: polishSegmentSummary(
        report.segmentReasoning.summary,
        report,
        context
      ),
      supportingEvidence,
      limitingFactors,
      interpretation: polishNarrativeText(
        report.segmentReasoning.interpretation,
        context
      ),
    },
    selectionReasoning: {
      ...report.selectionReasoning,
      reason: polishSelectionReasoning(
        report.selectionReasoning.reason,
        context
      ),
      comparedToCandidatePool: undefined,
      whyWorthReviewing: report.selectionReasoning.whyWorthReviewing
        ? polishSelectionReasoning(
            report.selectionReasoning.whyWorthReviewing,
            context
          )
        : undefined,
    },
    finalRecommendationReasoning: polishNarrativeText(
      report.finalRecommendationReasoning,
      context
    ),
    finalRecommendation: {
      ...report.finalRecommendation,
      reason: polishNarrativeText(report.finalRecommendation.reason, context),
      primaryDrivers,
      limitingFactors: finalLimitingFactors,
      suggestedNextAction: polishSuggestedNextAction(
        report.finalRecommendation.suggestedNextAction,
        report.finalRecommendation.interviewAction
      ),
    },
  };

  return cleanedReport;
}

function formatInterviewQuestionSetForDisplay(
  set: NedaHumanReportLayerOutput["interviewQuestionSet"],
  context: HumanReportDisplayContext
): NedaHumanReportLayerOutput["interviewQuestionSet"] {
  if (!set) return undefined;
  const formatCards = (
    cards: NonNullable<NedaHumanReportLayerOutput["interviewQuestionSet"]>["primaryQuestions"],
    prefix: string
  ) =>
    cards.map((card, index) => ({
      id: `${prefix}-${index + 1}`,
      category: polishNarrativeText(card.category, context),
      question: polishNarrativeText(card.question, context),
      why: polishNarrativeText(card.why, context),
      signal: polishNarrativeText(card.signal, context),
      source: card.source,
    }));

  return sanitizeRoleSafeInterviewQuestionSet(
    {
    primaryQuestions: formatCards(set.primaryQuestions, "primary"),
    deepDiveQuestions: formatCards(set.deepDiveQuestions, "deep-dive"),
    },
    context
  );
}

export function dedupeHumanReportItems(items: string[]): string[] {
  const seen: string[] = [];
  const result: string[] = [];

  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = normalizeForDedupe(trimmed);
    if (seen.some((existing) => isNearDuplicate(existing, key))) continue;
    seen.push(key);
    result.push(trimmed);
  }

  return result;
}

export function companyLensLabel(value: NarrativeLens) {
  const labels: Record<NarrativeLens, string> = {
    strong_consistent: "Güçlü teknik kanıt",
    strong_but_verify: "Güçlü sinyal, görüşmede doğrulanmalı",
    general_awareness_limited_depth: "Genel farkındalık, derinlik doğrulanmalı",
    short_but_precise: "Kısa ama net teknik sinyal",
    long_but_low_evidence: "Uzun anlatım, teknik kanıt sınırlı",
    hidden_potential: "Görüşmede açılabilir potansiyel",
    low_fit: "Düşük öncelik",
  };
  return labels[value];
}

export function actionConsistencyNote(report: NedaHumanReportLayerOutput) {
  if (report.finalRecommendation.interviewAction === "verify_in_interview") {
    return `${report.segmentReasoning.segment} segment yazılı teknik performansı gösterir; görüşme aksiyonu kritik kararların nasıl doğrulanacağını belirtir.`;
  }
  if (report.finalRecommendation.interviewAction === "interview_now") {
    return `${report.segmentReasoning.segment} segment yazılı teknik performansı gösterir; adayla teknik görüşme planlanabilir.`;
  }
  return `${report.segmentReasoning.segment} segment yazılı teknik performansı gösterir; aksiyon etiketi sıradaki değerlendirme adımını açıklar.`;
}

function formatVisibleItems(
  items: string[],
  context: HumanReportDisplayContext,
  maxItems: number
) {
  return dedupeHumanReportItems(
    items.map((item) => polishNarrativeText(item, context)).filter(isVisibleItem)
  ).slice(0, maxItems);
}

function formatInterviewQuestionsForDisplay(
  items: string[],
  context: HumanReportDisplayContext
) {
  const cleaned = dedupeInterviewQuestions(
    items.map((item) => polishNarrativeText(item, context)).filter(isVisibleItem)
  );
  if (!isGenericInterviewQuestionSet(cleaned)) {
    return sanitizeRoleSafeQuestionStrings(cleaned, context).slice(0, 3);
  }
  return sanitizeRoleSafeQuestionStrings(fallbackInterviewQuestions(context), context);
}

function fallbackInterviewQuestions(context: HumanReportDisplayContext) {
  if (/logistics/i.test(context.sector ?? "")) {
    return [
      "Carrier API response ile internal shipment status farklıysa ilk hangi kayıtları karşılaştırırsın?",
      "Route event veya ETA güncellemesi eski veriyle çelişirse kök nedeni hangi kanıtla ayırırsın?",
      "Bu hatanın tekrar etmemesi için hangi job/retry guardrail’ini eklersin?",
    ];
  }
  if (/fintech/i.test(context.sector ?? "")) {
    return [
      "Payment callback tekrar gelirse transaction state ve ledger kaydını idempotent şekilde nasıl korursun?",
      "Ledger tutarsızlığını hangi audit veya correlation id kaydıyla doğrularsın?",
      "Rollback yerine compensating action seçmen gereken durum ne olurdu?",
    ];
  }
  if (/frontend|gaming/i.test(`${context.roleFamily} ${context.sector}`)) {
    return [
      "Dashboard kartı ile tablo aynı filtreye rağmen farklı veri gösteriyorsa state’in nerede stale kaldığını hangi kanıtla doğrularsın?",
      "Request sırası ve component state çeliştiğinde hangi response’u doğru kabul edersin?",
      "Bu hatanın tekrar etmemesi için hangi loading/error veya stale request guardrail’ini eklersin?",
    ];
  }
  return [
    "Permission state, feature flag ve billing plan birbirini tutmuyorsa hangi kaydı doğru kabul eder ve bunu hangi log/API/DB kaydıyla doğrularsın?",
    "Hangi durumda değişikliği geri alır, hangi durumda kayıtları karşılaştırıp tutarsızlığı düzeltirsin?",
    "Bu çözümü canlıya almadan önce hangi production riskini kapatır, hangi monitoring veya guardrail’i zorunlu görürdün?",
  ];
}

function polishHumanSummary(value: string, context: HumanReportDisplayContext) {
  return limitHumanSummary(
    polishNarrativeText(value, context)
    .replace(
      /güçlü teknik sinyaller veriyor; özellikle cevap uzunluğundan bağımsız olarak rol bağlamıyla uyumlu teknik kararlar güçlü\.?/gi,
      "yazılı cevapta anlamlı teknik karar sinyalleri veriyor."
    )
    .replace(
      /güçlü teknik sinyaller veriyor; özellikle cevap uzunluğundan bağımsız olarak rol bağlamıyla uyumlu teknik karar sinyalleri güçlü\.?/gi,
      "yazılı cevapta anlamlı teknik karar sinyalleri veriyor."
    )
    .replace(
      /rol bağlamıyla uyumlu teknik kararlar güçlü/gi,
      "rol bağlamıyla uyumlu teknik kararlar kurabiliyor"
    )
    .replace(
      /güçlü teknik sinyaller veriyor; özellikle ([^.]+)\./gi,
      "yazılı cevapta anlamlı teknik karar sinyalleri veriyor. $1 olumlu görünüyor."
    )
  );
}

function polishNarrativeText(
  value: string,
  context: HumanReportDisplayContext
) {
  const polished = softenFormalLanguage(
    removePoolComparisonLanguage(
      expandTechnicalTerms(hideInternalJargon(naturalizeContext(value, context)))
    )
  )
    .replace(/\s+/g, " ")
    .trim();
  return sanitizeRoleSafeReportText(polished, context);
}

function hideInternalJargon(value: string) {
  return value
    .replace(
      /Aday tamamen elenmemeli,?\s*fakat görüşmede doğrulanmadan güçlü aday olarak değerlendirilmemelidir\.?/gi,
      "Aday yedek havuzda tutulabilir; güçlü aday olarak değerlendirilmeden önce teknik kararlarını somut kanıtlarla açıklaması gerekir."
    )
    .replace(
      /tamamen elenmemeli/gi,
      "öncelikli görüşme adayı olarak önerilmez"
    )
    .replace(/Narrative lens:?/gi, "")
    .replace(/bağlamsal senior anchor sinyalleri/gi, "bağlamsal teknik karar sinyalleri")
    .replace(/bağlamsal teknik karar sinyalleri güçlü/gi, "rol bağlamıyla uyumlu teknik kararlar kurabiliyor")
    .replace(/bağlamsal teknik karar sinyalleri/gi, "rol bağlamıyla uyumlu teknik kararlar")
    .replace(/senior anchor/gi, "teknik karar")
    .replace(/anchor sinyali/gi, "teknik karar sinyali")
    .replace(/\banchor\b/gi, "teknik karar sinyali")
    .replace(/evidence density/gi, "kanıt yoğunluğu")
    .replace(/cap applied/gi, "")
    .replace(/weak mixed generic/gi, "genel ve düşük kanıtlı yanıt")
    .replace(/long generic/gi, "uzun ama düşük kanıtlı yanıt")
    .replace(/score pipeline/gi, "değerlendirme akışı")
    .replace(/rubric internals/gi, "iç değerlendirme notları");
}

function removePoolComparisonLanguage(value: string) {
  return value
    .split(/(?<=[.!?])\s+/)
    .map((sentence) =>
      /benzer puandaki adaylara göre|benzer puandaki adaylara kıyasla|diğer adaylara kıyasla|aday havuzuna göre|havuzdaki adaylara göre|shortlist içindeki diğer adaylara göre|diğer adaylardan daha|benzer adaylara göre|benzer segmentteki adaylardan daha|puan bandındaki adaylara göre/i.test(sentence)
        ? "Bu değerlendirme mevcut yazılı cevap kanıtlarına göre yapılmıştır."
        : sentence
    )
    .join(" ");
}

function softenFormalLanguage(value: string) {
  return value
    .replace(/güçlü teknik sinyaller göstermektedir/gi, "yazılı cevapta güçlü teknik sinyaller görülüyor")
    .replace(/güçlü şekilde mevcut/gi, "mevcut cevaplarda görülüyor")
    .replace(/uygun teknik kanıtlar bulunmakta/gi, "mevcut cevaplarda teknik kanıt görülüyor")
    .replace(/anlamlı teknik sinyaller güçlü şekilde mevcut/gi, "mevcut cevaplarda anlamlı teknik sinyaller var");
}

function naturalizeContext(value: string, context: HumanReportDisplayContext) {
  const roleLabel = [context.seniority, normalizedRoleFamily(context.roleFamily)]
    .filter(Boolean)
    .join(" ");
  const sector = context.sector;
  if (!roleLabel && !sector) return value;

  const naturalContext = roleLabel
    ? `${roleLabel} rolü`
    : sector
      ? `${sector} bağlamı`
      : "bu rol";

  return value
    .replace(
      /Aday\s+([A-Za-zÇĞİÖŞÜçğıöşü-]+)\s*\/\s*([A-Za-zÇĞİÖŞÜçğıöşü-]+)\s*\/\s*([A-Za-zÇĞİÖŞÜçğıöşü-]+)\s+için/gi,
      `Aday, ${naturalContext} için`
    )
    .replace(
      /Aday\s+([A-Za-zÇĞİÖŞÜçğıöşü-]+)\s*\/\s*([A-Za-zÇĞİÖŞÜçğıöşü-]+)\s*\/\s*([A-Za-zÇĞİÖŞÜçğıöşü-]+)\s+bağlamında/gi,
      `Aday, ${naturalContext} bağlamında`
    );
}

function expandTechnicalTerms(value: string) {
  let result = value;
  result = replaceFirstTerm(result, /\bsource of truth\b(?!\s*\()/i, "source of truth (doğru kabul edilecek ana kayıt veya servis)");
  result = replaceFirstTerm(result, /\brollback\b(?!\s*\()/i, "rollback (değişikliği geri alma)");
  result = replaceFirstTerm(result, /\breconciliation\b(?!\s*\()/i, "reconciliation (kayıtları karşılaştırıp tutarsızlığı düzeltme)");
  result = replaceFirstTerm(result, /\bfeature flag\b(?!\s*\()/i, "feature flag (özelliği açıp kapatan kontrol)");
  result = replaceFirstTerm(result, /\bpermission state\b(?!\s*\()/i, "permission state (kullanıcının yetki durumu)");
  return result;
}

function replaceFirstTerm(value: string, pattern: RegExp, replacement: string) {
  return value.replace(pattern, replacement);
}

function polishSegmentSummary(
  value: string,
  report: NedaHumanReportLayerOutput,
  context: HumanReportDisplayContext
) {
  const base = polishNarrativeText(value, context);
  if (report.segmentReasoning.segment === "A") {
    return base.replace(
      /güçlü teknik kanıt ve rol bağlamıyla uyumlu karar sırası görülüyor/i,
      "yazılı cevapta rol bağlamıyla uyumlu teknik karar sinyalleri görüldü"
    );
  }
  return base;
}

function polishSelectionReasoning(
  value: string,
  context: HumanReportDisplayContext
) {
  return polishNarrativeText(value, context)
    .replace(
      /Aday havuzu dağılımı gelmediği için karşılaştırma sınırlı tutuldu\.?/gi,
      "Bu değerlendirme mevcut yazılı cevap kanıtlarına göre yapılmıştır."
    )
    .replace(
      /Benzer puan bandındaki adaylara göre görüşmede doğrulanmaya değer teknik sinyal taşıyor\./gi,
      "Mevcut yazılı cevap kanıtlarına göre görüşmede doğrulanmaya değer teknik sinyal taşıyor."
    )
    .replace(
      /Bu alan aday havuzu sıralaması bağlamı geldiğinde daha net yorumlanır\./gi,
      "Bu yorum, mevcut yazılı cevap kanıtlarına göre yapılmıştır."
    );
}

function polishSuggestedNextAction(value: string, action: string) {
  if (action === "verify_in_interview") {
    return "Görüşmede kritik teknik kararları örnek üzerinden doğrulayın.";
  }
  if (action === "interview_now") {
    return "Adayla teknik görüşme planlayın ve güçlü karar sinyallerini örnekle pekiştirin.";
  }
  if (action === "request_more_evidence") {
    return "İlerleme öncesi adaydan kısa proje/incident örneği veya ek teknik kanıt isteyin.";
  }
  if (action === "hold") {
    return "Bu kanıt setiyle adayın önceliğini düşük tutun ve daha güçlü kanıtlı adayları önceleyin.";
  }
  return value;
}

function polishVoiceContext(
  value: string,
  context: HumanReportDisplayContext
) {
  const cleaned = polishNarrativeText(value, context)
    .replace(
      /Adayın yazılı cevabındaki ana teknik karar sözlüde açtırılmalı\. İlk soru şu alandan başlamalı:/gi,
      "Sesli doğrulamada ilk soru şu alana odaklanmalı:"
    )
    .replace(
      /Aday genel konuşursa trade-off ve production riski somut örnekle sorulmalı\./gi,
      "Aday genel cevap verirse, hızlı düzeltme ile kalıcı çözüm arasındaki karar kriteri somut örnekle açtırılabilir."
    )
    .replace(
      /İlk soru şu alandan başlamalı:/gi,
      "Sesli doğrulamada ilk soru şu alana odaklanmalı:"
    )
    .replace(
      /Sesli doğrulamada ilk soru şu alana odaklanmalı: Permission state \(kullanıcının yetki durumu\) tutarsızlığında hangi kaydın source of truth \(doğru kabul edilecek ana kayıt veya servis\) kabul edileceği ilk doğrulama noktası olmalı\./gi,
      "Sesli doğrulamada ilk soru, adayın yetki durumu tutarsızlığında hangi kaydı doğru kabul edeceğini açıklamasına odaklanmalı."
    );

  return cleaned;
}

function polishFirstVerificationPoint(
  value: string,
  context: HumanReportDisplayContext
) {
  const polished = polishNarrativeText(value, context)
    .replace(
      /Permission state \(kullanıcının yetki durumu\) tutarsızlığında hangi kaydın source of truth \(doğru kabul edilecek ana kayıt veya servis\) kabul edileceği ilk doğrulama noktası olmalı\./gi,
      "İlk doğrulama, tutarsızlık durumunda hangi kaydın veya servisin doğru kabul edileceği üzerine olmalı."
    )
    .replace(
      /hangi kaydın source of truth \(doğru kabul edilecek ana kayıt veya servis\) kabul edileceği ilk doğrulama noktası olmalı/gi,
      "hangi kaydın veya servisin doğru kabul edileceği üzerine olmalı"
    );
  return sanitizeRoleSafeFirstVerificationPoint(polished, context);
}

function prioritizeHumanReportRisks(
  items: string[],
  report: NedaHumanReportLayerOutput,
  context: HumanReportDisplayContext
) {
  const strongCandidate =
    ["strong_consistent", "strong_but_verify", "short_but_precise"].includes(
      report.primaryNarrativeLens
    ) && ["A", "B"].includes(report.segmentReasoning.segment);

  if (!strongCandidate) return items;

  const sorted = [...items].sort((a, b) => {
    const priorityA = strongRiskPriority(a, context);
    const priorityB = strongRiskPriority(b, context);
    return priorityA - priorityB;
  });

  const technicalItems = sorted.filter((item) => strongRiskPriority(item, context) <= 5);
  const feedbackItems = sorted.filter((item) => strongRiskPriority(item, context) === 6);
  const otherItems = sorted.filter((item) => strongRiskPriority(item, context) > 6);

  if (technicalItems.length >= 2) {
    return [...technicalItems, ...otherItems, ...feedbackItems.slice(0, 1)];
  }

  return [...technicalItems, ...feedbackItems.slice(0, 1), ...otherItems];
}

function strongRiskPriority(item: string, context: HumanReportDisplayContext) {
  const text = item.toLocaleLowerCase("tr-TR");
  const sectorContext = `${context.sector ?? ""} ${context.roleFamily ?? ""}`.toLocaleLowerCase("tr-TR");
  if (/source of truth|doğru kabul|ana kayıt|ana servis/.test(text)) return 1;
  if (/rollback|geri alma|reconciliation|tutarsızlığı düzelt/.test(text)) return 2;
  if (/production|incident|gerçek proje|canlı ortam/.test(text)) return 3;
  if (
    /permission state|feature flag|billing plan|yetki durumu/.test(text) ||
    (/saas|fullstack/.test(sectorContext) && /permission|feature|billing/.test(text))
  ) {
    return 4;
  }
  if (/github|proje|katkı/.test(text)) return 5;
  if (/feedback|iletişim|öğretici|junior|mid|ekip standardı/.test(text)) return 6;
  return 7;
}

function isVisibleItem(item: string) {
  const text = item.trim();
  if (text.length < 4) return false;
  return !/cap applied|weak mixed generic|long generic|evidence density|narrative lens|rubric internals|score pipeline/i.test(text);
}

function isConcretePositiveSignal(item: string) {
  const text = item.toLocaleLowerCase("tr-TR");
  const abstractOnly =
    /rol bağlamıyla uyumlu teknik kararlar|anlamlı teknik sinyaller|uygun teknik kanıtlar|güçlü şekilde mevcut/.test(text);
  const concreteEvidence =
    /source of truth|doğru kabul|rollback|reconciliation|idempotency|retry|duplicate|log|api|db|veri modeli|service state|permission state|yetki durumu|feature flag|billing plan|transaction|ledger|payment callback|shipment|carrier|eta|route|cache|stale|component|loading|error|monitoring|audit|correlation|contract|event/.test(text);
  return !abstractOnly || concreteEvidence;
}

function ensurePositiveSignals(
  items: string[],
  context: HumanReportDisplayContext
) {
  if (items.length > 0) return items;
  if (/fintech/i.test(context.sector ?? "")) {
    return ["Transaction, ledger veya payment callback kanıtları görüşmede somutlaştırılmalı."];
  }
  if (/logistics/i.test(context.sector ?? "")) {
    return ["Shipment status, carrier API veya route event kanıtları görüşmede somutlaştırılmalı."];
  }
  if (/saas/i.test(context.sector ?? "")) {
    return ["Permission state, feature flag veya API yanıtı ilişkisi görüşmede somutlaştırılmalı."];
  }
  return ["Mevcut yazılı cevapta görülen teknik kanıt görüşmede somut örnekle açılmalı."];
}

function limitHumanSummary(value: string) {
  const sentences = value
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .slice(0, 4);
  let result = sentences.join(" ");
  if (result.length <= 650) return result;
  const shortened = sentences.slice(0, 3).join(" ");
  if (shortened && shortened.length <= 650) return shortened;
  return `${result.slice(0, 647).replace(/\s+\S*$/, "")}...`;
}

function normalizeForDedupe(value: string) {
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
    .replace(/\s+ancak\s+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isNearDuplicate(existing: string, candidate: string) {
  if (existing === candidate) return true;
  const shorter = existing.length <= candidate.length ? existing : candidate;
  const longer = existing.length > candidate.length ? existing : candidate;
  if (shorter.length < 24) return false;
  return longer.includes(shorter) && shorter.length / longer.length >= 0.72;
}

function normalizedRoleFamily(roleFamily?: string) {
  if (!roleFamily) return undefined;
  return roleFamily.replace(/full[-\s]?stack/gi, "Fullstack");
}
