import type {
  AiScenarioInputSnapshot,
  AiScenarioOutput,
  AiScenarioOptionOutput,
} from "@/lib/ai-scenario-generation/types";
import type { SavedJobAnalysis } from "@/lib/job-analysis-db";
import type {
  ScenarioSuggestionDraft,
  ScenarioVariant,
} from "@/lib/scenario-engine";
import {
  deriveScenarioDomains,
  deriveScenarioTaxonomy,
} from "@/lib/scenario-taxonomy";

export function normalizeAiScenarioSuggestions(
  output: AiScenarioOutput,
  analysis: SavedJobAnalysis
): ScenarioSuggestionDraft[] {
  const sorted = [...output.scenarioOptions].sort(
    (a, b) => levelOrder(a.level) - levelOrder(b.level)
  );
  return sorted.map((option) => normalizeOption(option, output, analysis));
}

export function normalizeAiScenarioOutputSignals(
  value: unknown,
  input?: AiScenarioInputSnapshot
): { output: unknown; warnings: string[] } {
  if (!isRecord(value) || !Array.isArray(value.scenarioOptions)) {
    return { output: value, warnings: [] };
  }
  const warnings: string[] = [];
  return {
    output: {
      ...value,
      scenarioOptions: value.scenarioOptions.map((option) => {
        if (!isRecord(option)) return option;
        const level = typeof option.level === "string" ? option.level : "unknown";
        const strong = enrichSignalList({
          value: option.expectedStrongSignals,
          kind: "strong",
          option,
          input,
        });
        const weak = enrichSignalList({
          value: option.expectedWeakSignals,
          kind: "weak",
          option,
          input,
        });

        if (strong.changed) {
          warnings.push(`${level}: expectedStrongSignals were enriched by normalizer.`);
        }
        if (weak.changed) {
          warnings.push(`${level}: expectedWeakSignals were enriched by normalizer.`);
        }

        return {
          ...option,
          expectedStrongSignals: strong.items,
          expectedWeakSignals: weak.items,
        };
      }),
    },
    warnings,
  };
}

function enrichSignalList({
  value,
  kind,
  option,
  input,
}: {
  value: unknown;
  kind: "strong" | "weak";
  option: Record<string, unknown>;
  input?: AiScenarioInputSnapshot;
}) {
  if (!Array.isArray(value)) return { items: value, changed: false };

  const rawItems = value.filter((item): item is string => typeof item === "string");
  const shouldEnrich = rawItems.length >= 2;
  const pool = signalPoolFor(kind, input, option);
  const items = rawItems.map((item, index) => {
    const normalized = normalizeScenarioSignalText(item);
    if (!shouldEnrich) return normalized;
    if (isObservableSignal(normalized) && !isGenericScenarioSignal(normalized)) {
      return normalized;
    }
    return pool[index % pool.length] ?? normalized;
  });

  if (shouldEnrich) {
    for (const candidate of pool) {
      if (items.length >= 4) break;
      items.push(candidate);
    }
  }

  const uniqueItems = unique(items).slice(0, 8);
  return {
    items: uniqueItems,
    changed:
      uniqueItems.length !== rawItems.length ||
      uniqueItems.some((item, index) => item !== rawItems[index]),
  };
}

function signalPoolFor(
  kind: "strong" | "weak",
  input: AiScenarioInputSnapshot | undefined,
  option: Record<string, unknown>
) {
  const context = [
    input?.roleFamily,
    input?.sector,
    input?.productType,
    input?.scenarioPreference,
    asText(option.scenarioType),
    asText(option.reportedProblem),
    asText(option.candidateTask),
    asStringArray(option.testedSkills).join(" "),
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");

  if (isAiEvaluationContextText(context)) {
    return kind === "strong"
      ? aiEvaluationStrongSignals()
      : aiEvaluationWeakSignals();
  }

  if (/data|analytics|analyst|metric|metrik|dashboard|funnel|sql|event/.test(context)) {
    return kind === "strong" ? dataAnalyticsStrongSignals() : dataAnalyticsWeakSignals();
  }

  return kind === "strong" ? defaultStrongSignals(input, option) : defaultWeakSignals(input, option);
}

function dataAnalyticsStrongSignals() {
  return [
    "Aday, dashboard'daki aktif kullanıcı sayısını event tablosundaki user_id ve event_timestamp kayıtlarıyla karşılaştırır.",
    "Aday, metriğin hangi event adı, zaman aralığı ve segment filtresiyle hesaplandığını açıklar.",
    "Aday, funnel adımındaki düşüşü event parametresi, tracking değişikliği veya filtre farkıyla ilişkilendirir.",
    "Aday, duplicate user veya segment çakışmasının metriği nasıl bozabileceğini belirtir.",
    "Aday, SQL doğrulamasını ürün kararına etkisiyle birlikte açıklar.",
    "Aday, dashboard sonucu ile ham event kaynağı arasındaki farkı kanıta dayalı şekilde yorumlar.",
  ];
}

function dataAnalyticsWeakSignals() {
  return [
    "Aday, sadece dashboard ekranındaki sayıya bakıp ham event kaynağını doğrulamaz.",
    "Aday, metrik tanımını belirtmeden SQL sonucunu yeterli kanıt sayar.",
    "Aday, zaman aralığı, segment filtresi veya duplicate user ihtimalini kontrol etmez.",
    "Aday, funnel düşüşünü kullanıcı davranışı ile tracking hatası arasında ayırmaz.",
    "Aday, event adı veya event parametresi değişikliklerinin metriği nasıl etkileyebileceğini açıklamaz.",
    "Aday, bulgusunu ürün/growth ekibinin karar etkisine bağlamaz.",
  ];
}

function aiEvaluationStrongSignals() {
  return [
    "Aday, yanıt içindeki iddiayı metin kanıtı veya verilen bağlamla karşılaştırır.",
    "Aday, problemli ifadeyi yanıt referansı ya da mesaj referansıyla işaretler.",
    "Aday, riskli yanıt örüntüsünü yeniden test etmek için net prompt varyasyonu veya kontrol sorusu önerir.",
    "Aday, hata türünü kullanıcı etkisi ve önerilen düzeltmeyle birlikte açıklar.",
  ];
}

function aiEvaluationWeakSignals() {
  return [
    "Aday, problemli iddianın hangi mesaj veya yanıt parçasından geldiğini belirtmez.",
    "Aday, verilen bağlamda olmayan bilgiyi ayırmadan genel yorum yapar.",
    "Aday, riskli yanıt örüntüsünü doğrulamak için prompt varyasyonu veya kontrol sorusu önermez.",
    "Aday, önerilen düzeltmeyi kanıt ve kullanıcı etkisine bağlamaz.",
  ];
}

function defaultStrongSignals(
  input: AiScenarioInputSnapshot | undefined,
  option: Record<string, unknown>
) {
  const technicalObject = primaryTechnicalObject(input, option);
  return [
    `Aday, ${technicalObject} üzerindeki çelişkiyi somut kayıt veya response kanıtıyla karşılaştırır.`,
    "Aday, log/API/DB kayıtlarını hangi sırayla kontrol edeceğini açıklar.",
    "Aday, canlı sistem riskini test, monitoring veya doğrulama kontrolüyle kapatmayı önerir.",
    "Aday, geçici düzeltme ile kalıcı veri tutarlılığı çözümünü ayırır.",
  ];
}

function defaultWeakSignals(
  input: AiScenarioInputSnapshot | undefined,
  option: Record<string, unknown>
) {
  const technicalObject = primaryTechnicalObject(input, option);
  return [
    `Aday, ${technicalObject} için hangi kayıt veya response'un doğru kaynak olduğunu belirtmez.`,
    "Aday, log/API/DB kanıt sırasını açıklamadan genel kontrol adımları yazar.",
    "Aday, test veya monitoring kanıtı önermeden çözümün çalıştığını varsayar.",
    "Aday, retry, cache, state veya veri tutarlılığı riskini somut kontrolle ayırmaz.",
  ];
}

function primaryTechnicalObject(
  input: AiScenarioInputSnapshot | undefined,
  option: Record<string, unknown>
) {
  const context = [
    input?.productType,
    input?.realBusinessProblems,
    asText(option.reportedProblem),
    asStringArray(option.testedSkills).join(" "),
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");

  if (/payment|order|inventory|ödeme|sipariş|stok/.test(context)) {
    return "payment/order/inventory state";
  }
  if (/permission|feature flag|billing|tenant/.test(context)) {
    return "tenant, permission veya billing kaydı";
  }
  if (/ledger|transaction|fintech|settlement/.test(context)) {
    return "transaction ve ledger kaydı";
  }
  if (/subscriber|telecom|provisioning|sla/.test(context)) {
    return "subscriber state ve provisioning kaydı";
  }
  return "senaryo verisi";
}

function isObservableSignal(item: string) {
  return /sql|query|sorgu|event|event_name|event_timestamp|user_id|tracking|metric|metrik|dashboard|funnel|retention|segment|cohort|filter|filtre|parametre|parameter|tablo|table|timestamp|time range|zaman aralığı|zaman araligi|duplicate user|active user|aktif kullanıcı|aktif kullanici|data quality|veri kalite|log|api|db|database|request|response|test|monitor|alert|idempot|retry|kanıt|kanit|kayıt|kayit|state|reconciliation|transaction|doğrula|dogrula|validation|kontrol/i.test(
    item
  );
}

function isGenericScenarioSignal(item: string) {
  const text = item.toLocaleLowerCase("tr-TR").trim();
  return (
    /iyi analiz eder|mantıklı düşünür|mantikli dusunur|metrikleri yorumlar|veriyi inceler|zayıf analiz yapar|zayif analiz yapar|eksik kalır|eksik kalir|teknik iletişimi iyidir|teknik iletisimi iyidir/.test(
      text
    ) ||
    /^(aday,\s*)?(iyi|mantıklı|mantikli|detaylı|detayli|güçlü|guclu|zayıf|zayif|yüzeysel|yuzeysel)\s+/.test(
      text
    )
  );
}

function asText(value: unknown) {
  return typeof value === "string" ? value : "";
}

function asStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function isAiEvaluationContextText(value: string) {
  return /ai evaluation|ai chatbot|chatbot tester|llm|yanıt değerlendirme|response evaluation|response review|failure mode|structured feedback/i.test(
    value
  );
}

function normalizeAiEvaluationList(items: string[]) {
  return unique(
    items.map((item) => {
      if (/problem çözme ve algoritmik düşünme/i.test(item)) {
        return "Hata türü ayrıştırma";
      }
      if (/teknik iletişim ve karar açıklama/i.test(item)) {
        return "Yapılandırılmış geri bildirim ve karar açıklama";
      }
      if (/test ve kalite farkındalığı/i.test(item)) {
        return "Yanıt kalite kontrolü";
      }
      return sanitizeAiEvaluationText(item);
    })
  );
}

function normalizeAiEvaluationSignals(
  items: string[],
  kind: "strong" | "weak"
) {
  const sanitized = unique(items.map(sanitizeAiEvaluationText));
  const forbiddenPattern =
    /log\/api\/db|monitoring|metric|event|source api|retry\/cache\/state|canlı sistem riski|backend/i;
  const filtered = sanitized.filter((item) => !forbiddenPattern.test(item));
  const pool = kind === "strong" ? aiEvaluationStrongSignals() : aiEvaluationWeakSignals();
  return unique([...filtered, ...pool]).slice(0, 8);
}

function normalizeAiEvaluationFollowUps(items: string[]) {
  const replacements = [
    "Hangi yanıt veya mesaj referansı kararınızı en güçlü destekliyor?",
    "Riskli yanıt örüntüsünü doğrulamak için hangi prompt varyasyonunu denersiniz?",
    "Verilen bağlamda olmayan iddiayı daha güvenli nasıl yeniden yazarsınız?",
  ];
  const forbiddenPattern =
    /log\/api\/db|monitoring|metric|event|source api|retry\/cache\/state|canlı sistem riski|backend/i;
  return unique([
    ...items
      .map(sanitizeAiEvaluationText)
      .filter((item) => !forbiddenPattern.test(item)),
    ...replacements,
  ]).slice(0, 6);
}

function sanitizeAiEvaluationText(item: string) {
  return item
    .replace(/log\/API\/DB kayıtlarını hangi sırayla kontrol edeceğini açıklar\./gi, "yanıt içindeki iddiayı metin kanıtı veya verilen bağlamla karşılaştırır.")
    .replace(/canlı sistem riskini test, monitoring veya doğrulama kontrolüyle kapatmayı önerir\./gi, "riskli yanıt örüntüsünü yeniden test etmek için net prompt varyasyonu veya kontrol sorusu önerir.")
    .replace(/log\/API\/DB kanıt sırasını açıklamadan genel kontrol adımları yazar\./gi, "problemli iddianın hangi mesaj veya yanıt parçasından geldiğini belirtmez.")
    .replace(/test veya monitoring kanıtı önermeden çözümün çalıştığını varsayar\./gi, "prompt varyasyonu veya ek kontrol sorusu önermeden kararını tamamlanmış varsayar.")
    .replace(/metric\/event\/source api/gi, "yanıt referansı / mesaj referansı / metin içi kanıt")
    .replace(/source api/gi, "verilen bağlam")
    .replace(/log\/API\/DB/gi, "yanıt referansı / mesaj referansı")
    .replace(/\bmonitoring\b/gi, "ek doğrulama")
    .replace(/\bmetric\b/gi, "değerlendirme ölçütü")
    .replace(/\bevent\b/gi, "yanıt örüntüsü")
    .replace(/retry\/cache\/state/gi, "prompt varyasyonu / ek bağlam / yanıt tutarlılığı")
    .replace(/canlı sistem riski/gi, "kullanıcı etkisi riski")
    .replace(/\bbackend\b/gi, "yanıt değerlendirme");
}

function normalizeOption(
  option: AiScenarioOptionOutput,
  output: AiScenarioOutput,
  analysis: SavedJobAnalysis
): ScenarioSuggestionDraft {
  const variant = variantForLevel(option.level);
  const rawScenarioType =
    option.scenarioType || analysis.analysisOutput.recommendedScenarioType;
  const taxonomy = deriveScenarioTaxonomy({
    roleFamily: analysis.roleFamily,
    jobTitle: analysis.jobTitle,
    scenarioType: rawScenarioType,
    title: option.title,
    problemContext: option.reportedProblem,
    candidateTask: option.candidateTask,
    testedSkills: [...option.testedSkills, ...analysis.mustHaveSkills],
    measuredSkillAreas: [
      ...option.measuredSkillAreas,
      ...analysis.criticalSkillAreas,
    ],
    supportingSkills: [...option.supportingSkills, ...analysis.niceToHaveSkills],
  });
  const domain = deriveScenarioDomains({
    roleFamily: analysis.roleFamily,
    jobTitle: analysis.jobTitle,
    scenarioType: rawScenarioType,
    scenarioTitle: option.title,
    problemContext: option.reportedProblem,
    candidateTask: option.candidateTask,
    reportedSymptoms: [option.reportedProblem],
    responseAreas: option.answerSections,
    strongSignals: option.expectedStrongSignals,
    testedSkills: [...option.testedSkills, ...analysis.mustHaveSkills],
    measuredSkillAreas: [
      ...option.measuredSkillAreas,
      ...analysis.criticalSkillAreas,
    ],
  });
  const isAiEvaluation = isAiEvaluationContextText(
    [
      analysis.roleFamily,
      analysis.jobTitle,
      analysis.productType,
      rawScenarioType,
      option.title,
      option.reportedProblem,
      option.candidateTask,
      ...option.measuredSkillAreas,
      ...option.testedSkills,
    ]
      .filter(Boolean)
      .join(" ")
  );
  const measuredSkillAreas = unique([
    ...option.measuredSkillAreas,
    ...analysis.criticalSkillAreas,
    ...(analysis.scenarioBrief?.measuredSkillAreas ?? []),
  ]).slice(0, 8);
  const expectedStrongSignals = unique(
    option.expectedStrongSignals.map(normalizeScenarioSignalText)
  ).slice(0, 8);
  const weakSignals = unique(
    option.expectedWeakSignals.map(normalizeScenarioSignalText)
  ).slice(0, 8);
  return {
    variant,
    scenarioMode: "STANDARD_SCENARIO",
    title: option.title,
    scenarioType:
      taxonomy.formatKey === "CODE_DEBUGGING" ? rawScenarioType : taxonomy.formatLabel,
    difficulty: difficultyLabel(option.level),
    estimatedDurationMinutes: Math.max(5, Math.round(option.estimatedMinutes)),
    companyContext:
      output.companyContextSummary ||
      `${analysis.companyName}, ${analysis.sector} alanında ${analysis.productType} için ${analysis.targetUsers} kullanıcılarına odaklanıyor.`,
    problemContext: option.reportedProblem,
    reportedProblemJson: [option.reportedProblem, ...output.highlightedBusinessProblems]
      .filter(Boolean)
      .slice(0, 4),
    candidateTask: option.candidateTask,
    answerFieldsJson: option.answerSections.length
      ? option.answerSections
      : defaultAnswerFields(option.level),
    measuredSkillAreasJson: isAiEvaluation
      ? normalizeAiEvaluationList(measuredSkillAreas)
      : measuredSkillAreas,
    testedSkillsJson: unique([
      ...option.testedSkills,
      ...output.testedSkillRecommendations,
      ...analysis.mustHaveSkills,
    ]).slice(0, 6),
    supportingSkillsJson: unique([
      ...option.supportingSkills,
      ...output.supportingSkillRecommendations,
      ...analysis.niceToHaveSkills,
    ])
      .filter((skill) => !option.testedSkills.includes(skill))
      .slice(0, 8),
    expectedStrongSignalsJson: isAiEvaluation
      ? normalizeAiEvaluationSignals(expectedStrongSignals, "strong")
      : expectedStrongSignals,
    weakSignalsJson: isAiEvaluation
      ? normalizeAiEvaluationSignals(weakSignals, "weak")
      : weakSignals,
    followUpQuestionsJson: isAiEvaluation
      ? normalizeAiEvaluationFollowUps(unique(option.followUpSeeds).slice(0, 6))
      : unique(option.followUpSeeds).slice(0, 6),
    rubricProfile: `ai-${slug(analysis.roleFamily)}-${slug(analysis.sector)}-${slug(analysis.seniority)}-${option.level}-v1`,
    scenarioFormat: taxonomy.formatKey,
    scenarioFormatLabel: taxonomy.formatLabel,
    scenarioDomainLabel: domain.domainLabel,
    scenarioDomainTagsJson: domain.domainTags,
    companyExplanation:
      option.whyRecommended ||
      `${variantLabel(variant)} seçenek, ${analysis.companyName} bağlamında ${analysis.jobTitle} rolünün gerçek iş problemine yakın teknik sinyal üretir.`,
  };
}

function variantForLevel(level: AiScenarioOptionOutput["level"]): ScenarioVariant {
  if (level === "fast") return "FAST";
  if (level === "balanced") return "BALANCED";
  return "DIFFERENTIATING";
}

function difficultyLabel(level: AiScenarioOptionOutput["level"]) {
  if (level === "fast") return "Temel sinyal";
  if (level === "balanced") return "Orta";
  return "Derinleştirici";
}

function variantLabel(variant: ScenarioVariant) {
  if (variant === "FAST") return "Hızlı";
  if (variant === "BALANCED") return "Dengeli";
  return "Ayırt edici";
}

function defaultAnswerFields(level: AiScenarioOptionOutput["level"]) {
  if (level === "fast") {
    return ["Problem analizi", "İlk kontrol adımları", "Kısa çözüm önerisi"];
  }
  if (level === "balanced") {
    return [
      "Problem analizi",
      "Debugging / inceleme yaklaşımı",
      "Önerilen çözüm",
      "Opsiyonel kod / pseudo-code",
    ];
  }
  return [
    "Problem analizi",
    "Kök neden araştırması",
    "Kalıcı çözüm tasarımı",
    "Trade-off / alternatif çözüm kıyaslaması",
    "Edge case / production riski",
    "Opsiyonel kod / pseudo-code",
  ];
}

function levelOrder(level: AiScenarioOptionOutput["level"]) {
  if (level === "fast") return 1;
  if (level === "balanced") return 2;
  return 3;
}

function unique(items: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    const key = clean.toLocaleLowerCase("tr-TR");
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

function normalizeSignalList(value: unknown) {
  if (!Array.isArray(value)) return value;
  return value.map((item) =>
    typeof item === "string" ? normalizeScenarioSignalText(item) : item
  );
}

export function normalizeScenarioSignalText(value: string) {
  const text = value.trim();
  const lower = text.toLocaleLowerCase("tr-TR");

  if (/^metrik tanımını açıklar\.?$|^metrik tanimini aciklar\.?$/.test(lower)) {
    return "Aday, metriğin hangi event, zaman aralığı ve segment filtresiyle hesaplandığını açıklar.";
  }

  if (/^eventleri kontrol eder\.?$|^eventleri inceler\.?$/.test(lower)) {
    return "Aday, dashboard metriğini etkileyen event adlarını ve event parametrelerini kontrol eder.";
  }

  if (/^sql ile kontrol eder\.?$|^sql kontrolü yapar\.?$|^sql kontrolu yapar\.?$/.test(lower)) {
    return "Aday, dashboard metriği ile event tablosu arasındaki farkı SQL sorgusuyla kontrol eder.";
  }

  if (/^dashboard'?a bakar\.?$|^dashboard ekranına bakar\.?$|^dashboard ekranina bakar\.?$/.test(lower)) {
    return "Aday, dashboard sayısını event kaynağı, zaman aralığı ve segment filtresiyle karşılaştırmadan yeterli kanıt sayar.";
  }

  if (/^funnel'?ı inceler\.?$|^funnel'?i inceler\.?$|^funnel düşüşünü inceler\.?$|^funnel dususunu inceler\.?$/.test(lower)) {
    return "Aday, funnel adımındaki düşüşü event parametresi, segment filtresi ve tracking değişikliğiyle ilişkilendirir.";
  }

  return text;
}

function slug(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
