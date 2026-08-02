import type {
  AiScenarioInputSnapshot,
  AiScenarioOutput,
  AiScenarioValidationResult,
} from "@/lib/ai-scenario-generation/types";

const LEVELS = ["fast", "balanced", "differentiating"] as const;

export function validateAiScenarioOutput(
  value: unknown,
  input: AiScenarioInputSnapshot
): AiScenarioValidationResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  if (!isRecord(value)) {
    return { ok: false, warnings, errors: ["Output is not an object."] };
  }

  const output = coerceOutput(value);
  if (!output) {
    return { ok: false, warnings, errors: ["Output schema is incomplete."] };
  }

  if (output.scenarioOptions.length !== 3) {
    errors.push("scenarioOptions must include exactly 3 options.");
  }

  const levels = new Set(output.scenarioOptions.map((option) => option.level));
  for (const level of LEVELS) {
    if (!levels.has(level)) {
      errors.push(`Missing scenario level: ${level}.`);
    }
  }

  const combinedText = JSON.stringify(output).toLocaleLowerCase("tr-TR");
  if (containsProtectedAttribute(combinedText)) {
    errors.push("Output includes sensitive/protected attribute language.");
  }
  if (hasDomainLeakage(combinedText, input)) {
    errors.push("Output appears to leak unrelated domain entities.");
  }

  for (const option of output.scenarioOptions) {
    if (!option.title.trim()) errors.push(`${option.level}: title is empty.`);
    if (isGenericTitle(option.title)) {
      errors.push(`${option.level}: title is too generic/template-like.`);
    }
    if (option.reportedProblem.trim().length < 50) {
      errors.push(`${option.level}: reportedProblem is too short.`);
    }
    if (
      option.candidateTask.trim().length < 80 ||
      option.candidateTask.trim().length > 1200
    ) {
      errors.push(`${option.level}: candidateTask length is outside safe bounds.`);
    }
    if (option.testedSkills.length === 0) {
      errors.push(`${option.level}: testedSkills must not be empty.`);
    }
    validateSignalList(
      option.expectedStrongSignals,
      `${option.level}: expectedStrongSignals`,
      errors,
      warnings
    );
    validateSignalList(
      option.expectedWeakSignals,
      `${option.level}: expectedWeakSignals`,
      errors,
      warnings
    );
    if (option.answerSections.length === 0) {
      warnings.push(`${option.level}: answerSections is empty; normalizer will not generate defaults.`);
    }
    if (option.followUpSeeds.length === 0) {
      warnings.push(`${option.level}: followUpSeeds is empty; normalizer will not generate fallback follow-ups.`);
    }
  }

  if (!mentionsRoleOrSector(combinedText, input)) {
    warnings.push("Output does not strongly reference the role/sector context.");
  }

  return {
    ok: errors.length === 0,
    warnings: [...warnings, ...output.guardrailWarnings],
    errors,
    output,
  };
}

function coerceOutput(value: Record<string, unknown>): AiScenarioOutput | null {
  const scenarioOptions = asArray(value.scenarioOptions)
    .map(coerceOption)
    .filter((option): option is AiScenarioOutput["scenarioOptions"][number] =>
      Boolean(option)
    );

  return {
    companyContextSummary: asString(value.companyContextSummary),
    roleContextSummary: asString(value.roleContextSummary),
    highlightedBusinessProblems: asStringArray(value.highlightedBusinessProblems),
    testedSkillRecommendations: asStringArray(value.testedSkillRecommendations),
    supportingSkillRecommendations: asStringArray(value.supportingSkillRecommendations),
    scenarioEngineBrief: asString(value.scenarioEngineBrief),
    scenarioOptions,
    guardrailWarnings: asStringArray(value.guardrailWarnings),
  };
}

function coerceOption(value: unknown): AiScenarioOutput["scenarioOptions"][number] | null {
  if (!isRecord(value)) return null;
  const level = normalizeLevel(value.level);
  const difficulty = normalizeLevel(value.difficulty);
  if (!level || !difficulty) return null;
  return {
    level,
    title: asString(value.title),
    whyRecommended: asString(value.whyRecommended),
    estimatedMinutes: asNumber(value.estimatedMinutes, defaultMinutes(level)),
    difficulty,
    scenarioType: asString(value.scenarioType),
    reportedProblem: asString(value.reportedProblem),
    candidateTask: asString(value.candidateTask),
    answerSections: asStringArray(value.answerSections),
    testedSkills: asStringArray(value.testedSkills),
    supportingSkills: asStringArray(value.supportingSkills),
    measuredSkillAreas: asStringArray(value.measuredSkillAreas),
    expectedStrongSignals: asStringArray(value.expectedStrongSignals),
    expectedWeakSignals: asStringArray(value.expectedWeakSignals),
    followUpSeeds: asStringArray(value.followUpSeeds),
    evidenceExpectations: asStringArray(value.evidenceExpectations),
    scenarioEngineBrief: asString(value.scenarioEngineBrief),
  };
}

function hasDomainLeakage(text: string, input: AiScenarioInputSnapshot) {
  const sector = input.sector.toLocaleLowerCase("tr-TR");
  const product = input.productType.toLocaleLowerCase("tr-TR");
  const allowed = `${sector} ${product} ${input.realBusinessProblems}`.toLocaleLowerCase("tr-TR");
  if (sector.includes("e-commerce") && !allowed.includes("crm")) {
    if (/crm|abonelik|subscription/.test(text)) return true;
  }
  if (sector.includes("fintech") && /game state|matchmaking|inventory stock/.test(text)) {
    return true;
  }
  if (sector.includes("gaming") && /ledger|patient|shipment eta|crm/.test(text)) {
    return true;
  }
  if (sector.includes("telecom") && /checkout|cart|leaderboard|patient/.test(text)) {
    return true;
  }
  return false;
}

function containsProtectedAttribute(text: string) {
  return [
    "yaş",
    "cinsiyet",
    "etnisite",
    "dini inanç",
    "dinî inanç",
    "politik görüş",
    "siyasi görüş",
    "hamile",
    "sağlık durumu",
    "engellilik",
  ].some((term) =>
    new RegExp(`(^|[^a-zçğıöşü])${escapeRegExp(term)}($|[^a-zçğıöşü])`, "i").test(
      text
    )
  );
}

function isGenericTitle(value: string) {
  const text = value.toLocaleLowerCase("tr-TR").trim();
  return (
    text === "debugging senaryosu" ||
    text === "teknik değerlendirme" ||
    text === "ürün/veri akışı senaryosu" ||
    /^senaryo\s*\d*$/.test(text)
  );
}

function validateSignalList(
  items: string[],
  label: string,
  errors: string[],
  warnings: string[]
) {
  if (items.length < 2) {
    errors.push(`${label} must include at least 2 items before fallback can be trusted.`);
    return;
  }

  const observableCount = items.filter(hasObservableSignalItem).length;
  const genericCount = items.filter(isGenericSignal).length;

  if (observableCount === 0) {
    errors.push(
      `${label} validation failure: include observable role-specific evidence, concrete artifact references, checks, comparisons or missing-action signals.`
    );
    return;
  }

  if (items.length < 3) {
    errors.push(`${label} must include at least 3 items after normalization.`);
    return;
  }

  if (observableCount < 2) {
    warnings.push(
      `${label} include limited observable evidence; normalizer reports this without adding role-specific checks, comparisons or missing-action signals.`
    );
  }

  if (items.length === 3) {
    warnings.push(`${label} includes 3 items; 4 observable signals are recommended.`);
  }

  if (observableCount === 2 || observableCount === 3) {
    warnings.push(
      `${label} include ${observableCount} clearly observable items; 4 is recommended.`
    );
  }

  if (genericCount > 0) {
    warnings.push(
      `${label} include generic phrasing; prefer evidence fields, records, tests or validation actions.`
    );
  }
}

function hasObservableSignalItem(item: string) {
  const text = item.toLocaleLowerCase("tr-TR");
  const evidenceTerms =
    /sql|query|sorgu|event|tracking|metric|metrik|dashboard|funnel|retention|segment|cohort|parametre|parameter|tablo|table|timestamp|time range|zaman aralığı|zaman araligi|duplicate user|active user|aktif kullanıcı|aktif kullanici|data quality|veri kalite|log|api|db|database|request|response|test|monitor|alert|idempot|retry|kanıt|kanit|kayıt|kayit|state|reconciliation|transaction|doğrula|dogrula|validation|kontrol|artifact|artefact|eser|materyal|referans|callback|coroutine|profiler|frame|memory|allocation|pooling|instantiate|destroy|edge-case/i;
  const actionTerms =
    /açıklar|aciklar|açıklamaz|aciklamaz|belirtir|belirtmez|belirtmeden|karşılaştırır|karsilastirir|karşılaştırmaz|karsilastirmaz|doğrular|dogrular|doğrulamaz|dogrulamaz|kontrol eder|kontrol etmez|kontrol edeceğini|kontrol edecegini|ayırt eder|ayirt eder|ayırmaz|ayirmaz|ilişkilendirir|iliskilendirir|bağlamaz|baglamaz|önerir|onerir|önermez|onermez|sunmaz|somutlaştırmaz|somutlastirmaz|sorgular|sorgulamaz|analiz eder|yorumlar|yorum yapar|kullanmaz|kullanmadan|kullanır|kullanir|kabul eder|sayar|kurar|izler|yazar|varsayar|hesaplandığını|hesaplandigini|kanıtlamaz|kanitlamaz|ölçmez|olcmez|test etmez|referans vermez/i;
  return evidenceTerms.test(text) && actionTerms.test(text);
}

function isGenericSignal(item: string) {
  const text = item.toLocaleLowerCase("tr-TR").trim();
  return (
    /^(aday,\s*)?(iyi|mantıklı|mantikli|detaylı|detayli|güçlü|guclu|zayıf|zayif|yüzeysel|yuzeysel)\s+/.test(
      text
    ) ||
    /iyi analiz eder|mantıklı düşünür|mantikli dusunur|zayıf kalır|zayif kalir|detaylı açıklar|detayli aciklar|güçlü cevap verir|guclu cevap verir/.test(
      text
    )
  );
}

function mentionsRoleOrSector(text: string, input: AiScenarioInputSnapshot) {
  return (
    text.includes(input.roleFamily.toLocaleLowerCase("tr-TR")) ||
    text.includes(input.sector.toLocaleLowerCase("tr-TR")) ||
    text.includes(input.productType.toLocaleLowerCase("tr-TR"))
  );
}

function normalizeLevel(value: unknown) {
  const text = asString(value).toLocaleLowerCase("tr-TR");
  if (text === "fast" || text === "hızlı") return "fast";
  if (text === "balanced" || text === "dengeli") return "balanced";
  if (
    text === "differentiating" ||
    text === "ayirt edici" ||
    text === "ayırt edici"
  ) {
    return "differentiating";
  }
  return null;
}

function defaultMinutes(level: string) {
  if (level === "fast") return 9;
  if (level === "balanced") return 14;
  return 18;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function asStringArray(value: unknown) {
  return asArray(value)
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function asNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
