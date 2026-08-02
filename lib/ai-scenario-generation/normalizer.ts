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
import { buildEvaluationApproachSnapshotFromApprovedPlan } from "@/lib/evaluation-approach-material-contract";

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
        const strong = normalizeSignalListForReportOnly({
          value: option.expectedStrongSignals,
          label: `${level}: expectedStrongSignals`,
          option,
          input,
        });
        const weak = normalizeSignalListForReportOnly({
          value: option.expectedWeakSignals,
          label: `${level}: expectedWeakSignals`,
          option,
          input,
        });

        if (strong.changed) {
          warnings.push(`${level}: expectedStrongSignals were format-normalized by normalizer.`);
        }
        if (weak.changed) {
          warnings.push(`${level}: expectedWeakSignals were format-normalized by normalizer.`);
        }
        warnings.push(...strong.warnings, ...weak.warnings);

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

function normalizeSignalListForReportOnly({
  value,
  label,
  option,
  input,
}: {
  value: unknown;
  label: string;
  option: Record<string, unknown>;
  input?: AiScenarioInputSnapshot;
}) {
  if (!Array.isArray(value)) {
    return {
      items: value,
      changed: false,
      warnings: [
        `${label} is missing or not an array; normalizer left it unchanged and did not generate content.`,
      ],
    };
  }

  const rawItems = value.filter((item): item is string => typeof item === "string");
  const formattedItems = rawItems.map(normalizeScenarioSignalText);
  const isAiEvaluation = isAiEvaluationContextText(signalContextText(input, option));
  const safeItems = isAiEvaluation
    ? formattedItems.filter((item) => !AI_EVALUATION_FORBIDDEN_SIGNAL_PATTERN.test(item))
    : formattedItems;
  const uniqueItems = unique(safeItems).slice(0, 8);
  const warnings: string[] = [];
  const removedNonStringCount = value.length - rawItems.length;
  const removedUnsafeCount = formattedItems.length - safeItems.length;

  if (removedNonStringCount > 0) {
    warnings.push(
      `${label} included ${removedNonStringCount} non-string item(s); normalizer dropped them without replacement.`
    );
  }
  if (removedUnsafeCount > 0) {
    warnings.push(
      `${label} included AI Evaluation-unsafe backend/data term(s); normalizer removed them without replacement.`
    );
  }
  if (rawItems.length < 2) {
    warnings.push(
      `${label} count below required threshold (${rawItems.length}); content completion is disabled.`
    );
  }
  if (uniqueItems.length < 4) {
    warnings.push(
      `${label} includes ${uniqueItems.length} item(s); normalizer did not append fallback signals.`
    );
  }

  const genericItems = uniqueItems.filter(isGenericScenarioSignal);
  if (genericItems.length > 0) {
    warnings.push(
      `${label} includes generic signal(s); normalizer reported them without replacement.`
    );
  }

  const observableCount = uniqueItems.filter(isObservableScenarioSignal).length;
  if (uniqueItems.length > 0 && observableCount === 0) {
    warnings.push(
      `${label} has no observable evidence/action signal; normalizer did not rewrite it.`
    );
  } else if (observableCount > 0 && observableCount < 2) {
    warnings.push(
      `${label} has limited observable evidence (${observableCount}); normalizer did not enrich it.`
    );
  }

  const roleUnsafeItems = uniqueItems.filter((item) =>
    isRoleUnsafeSignal(item, input, option)
  );
  if (roleUnsafeItems.length > 0) {
    warnings.push(
      `${label} includes potentially role-unsafe signal(s); normalizer preserved AI-provided text for validator/human review.`
    );
  }

  if (warnings.length > 0) {
    warnings.unshift(
      `${label}: normalizerMode=format_report_only; contentCompletion=disabled; repairLoop=disabled; signalEnrichmentApplied=false.`
    );
  }

  return {
    items: uniqueItems,
    changed:
      uniqueItems.length !== rawItems.length ||
      uniqueItems.some((item, index) => item !== rawItems[index]),
    warnings,
  };
}

function signalContextText(
  input: AiScenarioInputSnapshot | undefined,
  option: Record<string, unknown>
) {
  return [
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
}

function isGenericScenarioSignal(item: string) {
  const text = item.toLocaleLowerCase("tr-TR").trim();
  return (
    /iyi analiz eder|mantıklı düşünür|mantikli dusunur|metrikleri yorumlar|veriyi inceler|zayıf analiz yapar|zayif analiz yapar|eksik kalır|eksik kalir|teknik iletişimi iyidir|teknik iletisimi iyidir|kötü cevap verir|kotu cevap verir/.test(
      text
    ) ||
    /^(aday,\s*)?(iyi|mantıklı|mantikli|detaylı|detayli|güçlü|guclu|zayıf|zayif|yüzeysel|yuzeysel)\s+/.test(
      text
    )
  );
}

function isObservableScenarioSignal(item: string) {
  const text = item.toLocaleLowerCase("tr-TR");
  const evidenceTerms =
    /sql|query|sorgu|event|tracking|metric|metrik|dashboard|funnel|retention|segment|cohort|parametre|parameter|tablo|table|timestamp|time range|zaman aralığı|zaman araligi|duplicate user|active user|aktif kullanıcı|aktif kullanici|data quality|veri kalite|log|api|db|database|request|response|test|monitor|alert|idempot|retry|kanıt|kanit|kayıt|kayit|state|reconciliation|transaction|doğrula|dogrula|validation|kontrol|artifact|artefact|eser|materyal|referans|callback|coroutine|profiler|frame|memory|allocation|pooling|instantiate|destroy|edge-case/i;
  const actionTerms =
    /açıklar|aciklar|açıklamaz|aciklamaz|belirtir|belirtmez|belirtmeden|karşılaştırır|karsilastirir|karşılaştırmaz|karsilastirmaz|doğrular|dogrular|doğrulamaz|dogrulamaz|kontrol eder|kontrol etmez|kontrol edeceğini|kontrol edecegini|ayırt eder|ayirt eder|ayırmaz|ayirmaz|ilişkilendirir|iliskilendirir|bağlamaz|baglamaz|önerir|onerir|önermez|onermez|sunmaz|somutlaştırmaz|somutlastirmaz|sorgular|sorgulamaz|analiz eder|yorumlar|yorum yapar|kullanmaz|kullanmadan|kullanır|kullanir|kabul eder|sayar|kurar|izler|yazar|varsayar|hesaplandığını|hesaplandigini|kanıtlamaz|kanitlamaz|ölçmez|olcmez|test etmez|referans vermez/i;
  return evidenceTerms.test(text) && actionTerms.test(text);
}

function isRoleUnsafeSignal(
  item: string,
  input: AiScenarioInputSnapshot | undefined,
  option: Record<string, unknown>
) {
  const context = signalContextText(input, option);
  const isFrontend =
    /frontend|front-end|react|next\.?js|html|css|landing|website|web site|responsive|accessibility|seo|core web vitals|lcp|cls|inp|form capture/.test(
      context
    ) &&
    !/backend|data\/analytics|data analyst|sql developer|database|dba/.test(context);
  if (!isFrontend) return false;
  return /sql|dashboard\s+sql|log\/api\/db|retry\/cache\/state|subscriber|provisioning|payment callback|ledger|reconciliation/i.test(
    item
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

const AI_EVALUATION_FORBIDDEN_SIGNAL_PATTERN =
  /log\/api\/db|monitoring|metric|event|source api|retry\/cache\/state|canlı sistem riski|backend/i;

function normalizeAiEvaluationList(items: string[]) {
  return unique(items.map(normalizeScenarioSignalText));
}

function normalizeAiEvaluationSignals(
  items: string[],
  _kind: "strong" | "weak"
) {
  return unique(
    items
      .map(normalizeScenarioSignalText)
      .filter((item) => !AI_EVALUATION_FORBIDDEN_SIGNAL_PATTERN.test(item))
  ).slice(0, 8);
}

function normalizeAiEvaluationFollowUps(items: string[]) {
  return unique(
    items
      .map(normalizeScenarioSignalText)
      .filter((item) => !AI_EVALUATION_FORBIDDEN_SIGNAL_PATTERN.test(item))
  ).slice(0, 6);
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
    evaluationApproach:
      buildEvaluationApproachSnapshotFromApprovedPlan(
        analysis.approvedEvaluationPlan
      ),
    approvedEvaluationPlanHash:
      analysis.approvedEvaluationPlanHash ?? null,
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
    answerFieldsJson: option.answerSections,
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

export function normalizeScenarioSignalText(value: string) {
  return value.trim().replace(/\s+/g, " ");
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
