import type { EvidenceConfidence } from "@/types";

export const ENGLISH_ROLE_FIT_USE_CASES = [
  "Teknik dokümanları anlayabilsin",
  "Kısa teknik açıklama yazabilsin",
  "Kısa ve gerekçeli değerlendirme yazabilsin",
  "Global ekipte yazılı iletişim kurabilsin",
  "Müşteri/partner tarafına profesyonel cevap yazabilsin",
] as const;

export const ENGLISH_ROLE_FIT_INTENSITIES = ["SHORT", "STANDARD", "STRONG"] as const;
export const ENGLISH_SCORE_IMPACTS = [
  "REPORT_ONLY",
  "OVERALL_5",
  "OVERALL_10",
] as const;
export const VOICE_INTERVIEW_LANGUAGE_MODES = [
  "TURKISH",
  "TURKISH_PLUS_ONE_ENGLISH",
  "FULL_ENGLISH",
] as const;
export const ENGLISH_ASSESSMENT_MODES = [
  "disabled",
  "report_only",
  "active",
] as const;

export type EnglishRoleFitUseCase = (typeof ENGLISH_ROLE_FIT_USE_CASES)[number];
export type EnglishRoleFitIntensity = (typeof ENGLISH_ROLE_FIT_INTENSITIES)[number];
export type EnglishScoreImpact = (typeof ENGLISH_SCORE_IMPACTS)[number];
export type VoiceInterviewLanguageMode =
  (typeof VOICE_INTERVIEW_LANGUAGE_MODES)[number];
export type EnglishAssessmentMode = (typeof ENGLISH_ASSESSMENT_MODES)[number];

export type EnglishRoleFitConfig = {
  enabled: boolean;
  useCases: string[];
  intensity: EnglishRoleFitIntensity;
  scoreImpact: EnglishScoreImpact;
  voiceInterviewLanguageMode: VoiceInterviewLanguageMode;
};

export function normalizeEnglishAssessmentMode(
  value: unknown
): EnglishAssessmentMode | null {
  return ENGLISH_ASSESSMENT_MODES.includes(value as EnglishAssessmentMode)
    ? (value as EnglishAssessmentMode)
    : null;
}

export function resolveEnglishAssessmentMode(input: {
  explicitMode?: unknown;
  enabled?: boolean | null;
  scoreImpact?: string | null;
  voiceInterviewLanguageMode?: string | null;
}): EnglishAssessmentMode {
  const explicit = normalizeEnglishAssessmentMode(input.explicitMode);
  if (explicit) return explicit;
  if (!input.enabled) return "disabled";
  if (
    input.scoreImpact === "REPORT_ONLY" &&
    (!input.voiceInterviewLanguageMode ||
      input.voiceInterviewLanguageMode === "TURKISH")
  ) {
    return "report_only";
  }
  return "active";
}

export function englishRoleFitConfigFromAssessmentMode(input: {
  mode: EnglishAssessmentMode;
  useCases?: string[];
  intensity?: EnglishRoleFitIntensity | string | null;
  scoreImpact?: EnglishScoreImpact | string | null;
  voiceInterviewLanguageMode?: VoiceInterviewLanguageMode | string | null;
}): EnglishRoleFitConfig {
  const intensity = ENGLISH_ROLE_FIT_INTENSITIES.includes(
    input.intensity as EnglishRoleFitIntensity
  )
    ? (input.intensity as EnglishRoleFitIntensity)
    : "SHORT";
  const activeScoreImpact = ENGLISH_SCORE_IMPACTS.includes(
    input.scoreImpact as EnglishScoreImpact
  )
    ? (input.scoreImpact as EnglishScoreImpact)
    : "OVERALL_5";
  const activeVoiceMode = VOICE_INTERVIEW_LANGUAGE_MODES.includes(
    input.voiceInterviewLanguageMode as VoiceInterviewLanguageMode
  )
    ? (input.voiceInterviewLanguageMode as VoiceInterviewLanguageMode)
    : "TURKISH_PLUS_ONE_ENGLISH";
  if (input.mode === "disabled") {
    return {
      enabled: false,
      useCases: [],
      intensity,
      scoreImpact: "REPORT_ONLY",
      voiceInterviewLanguageMode: "TURKISH",
    };
  }
  if (input.mode === "report_only") {
    return {
      enabled: true,
      useCases: input.useCases ?? [],
      intensity,
      scoreImpact: "REPORT_ONLY",
      voiceInterviewLanguageMode: "TURKISH",
    };
  }
  return {
    enabled: true,
    useCases: input.useCases ?? [],
    intensity,
    scoreImpact:
      activeScoreImpact === "REPORT_ONLY" ? "OVERALL_5" : activeScoreImpact,
    voiceInterviewLanguageMode:
      activeVoiceMode === "TURKISH"
        ? "TURKISH_PLUS_ONE_ENGLISH"
        : activeVoiceMode,
  };
}

export type EnglishRoleFitQuestion = {
  id: string;
  prompt: string;
  purpose: "comprehension" | "technical_clarity" | "professional_tone";
};

export type EnglishRoleFitAnswer = {
  id: string;
  prompt: string;
  answer: string;
};

export type EnglishRoleFitEvaluation = {
  enabled: boolean;
  score: number;
  evidenceConfidence: EvidenceConfidence;
  includedInOverall: boolean;
  scoreImpact: EnglishScoreImpact;
  weightedContribution: number;
  intensity: EnglishRoleFitIntensity;
  useCases: string[];
  dimensions: {
    comprehension: number;
    technicalClarity: number;
    writtenClarity: number;
    roleVocabulary: number;
    professionalTone: number | null;
  };
  summary: string;
  strengths: string[];
  risks: string[];
  verificationNote: string;
  suggestedVoiceQuestion?: string;
};

const DEFAULT_CONFIG: EnglishRoleFitConfig = {
  enabled: false,
  useCases: [],
  intensity: "SHORT",
  scoreImpact: "REPORT_ONLY",
  voiceInterviewLanguageMode: "TURKISH",
};

export function normalizeEnglishRoleFitConfig(
  value?: Partial<EnglishRoleFitConfig> | null
): EnglishRoleFitConfig {
  if (!value) return DEFAULT_CONFIG;
  const intensity = ENGLISH_ROLE_FIT_INTENSITIES.includes(
    value.intensity as EnglishRoleFitIntensity
  )
    ? (value.intensity as EnglishRoleFitIntensity)
    : DEFAULT_CONFIG.intensity;
  const scoreImpact = ENGLISH_SCORE_IMPACTS.includes(
    value.scoreImpact as EnglishScoreImpact
  )
    ? (value.scoreImpact as EnglishScoreImpact)
    : DEFAULT_CONFIG.scoreImpact;
  const voiceInterviewLanguageMode = VOICE_INTERVIEW_LANGUAGE_MODES.includes(
    value.voiceInterviewLanguageMode as VoiceInterviewLanguageMode
  )
    ? (value.voiceInterviewLanguageMode as VoiceInterviewLanguageMode)
    : DEFAULT_CONFIG.voiceInterviewLanguageMode;
  return {
    enabled: Boolean(value.enabled),
    useCases: Array.isArray(value.useCases)
      ? value.useCases.filter((item): item is string => typeof item === "string")
      : [],
    intensity,
    scoreImpact,
    voiceInterviewLanguageMode,
  };
}

export function buildEnglishRoleFitQuestions(input: {
  config: EnglishRoleFitConfig;
  roleFamily?: string;
  seniority?: string;
  scenarioType?: string;
  reportedProblems?: string[];
  candidateTask?: string;
}): EnglishRoleFitQuestion[] {
  const config = normalizeEnglishRoleFitConfig(input.config);
  if (!config.enabled) return [];
  const problem = shortProblemHint(input);
  const rolePrompt = roleSpecificPrompt(input.roleFamily, problem);
  const wantsCustomerTone = config.useCases.some((item) =>
    /müşteri|partner|customer|client/i.test(item)
  );

  if (config.intensity === "SHORT") {
    return [
      {
        id: "english-technical-step",
        purpose: "technical_clarity",
        prompt:
          rolePrompt ||
          "Based on your previous technical answer, explain one important step of your solution in English.",
      },
    ];
  }

  const base: EnglishRoleFitQuestion[] = [
    {
      id: "english-issue-summary",
      purpose: "comprehension",
      prompt: "Briefly summarize the issue in your own words.",
    },
    {
      id: "english-solution-step",
      purpose: "technical_clarity",
      prompt:
        rolePrompt ||
        "Based on your previous answer, explain one step you would take to investigate or solve it.",
    },
  ];

  if (config.intensity === "STRONG") {
    base.push({
      id: "english-professional-update",
      purpose: "professional_tone",
      prompt: wantsCustomerTone
        ? "Write a short professional update to a customer explaining what you are checking and what you will verify next."
        : "Write a short update to a teammate explaining the issue, your first hypothesis, and what you need to verify.",
    });
  }

  return base;
}

export function evaluateEnglishRoleFit(input: {
  config: EnglishRoleFitConfig;
  questionSet: EnglishRoleFitQuestion[];
  answers: EnglishRoleFitAnswer[];
  roleFamily?: string;
  technicalContextText?: string;
}): EnglishRoleFitEvaluation {
  const config = normalizeEnglishRoleFitConfig(input.config);
  if (!config.enabled) return disabledEnglishEvaluation(config);

  const answers = input.answers.filter((item) => item.answer.trim());
  const combined = answers.map((item) => item.answer).join(" ");
  const quality = englishAnswerQuality(combined);
  if (quality.invalid) {
    return {
      enabled: true,
      score: quality.empty ? 0 : 8,
      evidenceConfidence: "LOW",
      includedInOverall: config.scoreImpact !== "REPORT_ONLY",
      scoreImpact: config.scoreImpact,
      weightedContribution: 0,
      intensity: config.intensity,
      useCases: config.useCases,
      dimensions: {
        comprehension: 0,
        technicalClarity: 0,
        writtenClarity: quality.empty ? 0 : 10,
        roleVocabulary: 0,
        professionalTone: null,
      },
      summary:
        "Adayın İngilizce cevabı değerlendirilebilir teknik iletişim sinyali üretmedi.",
      strengths: [],
      risks: [
        quality.empty
          ? "İngilizce cevap boş bırakılmış."
          : "Cevap çok kısa, tekrar eden veya anlamsız görünüyor.",
      ],
      verificationNote:
        "Rol İngilizce iletişim gerektiriyorsa kısa bir sesli doğrulama önerilir.",
      suggestedVoiceQuestion: suggestedEnglishVoiceQuestion(config),
    };
  }

  const contextText = `${input.technicalContextText ?? ""} ${input.roleFamily ?? ""}`;
  const dimensions = {
    comprehension: scoreComprehension(combined, contextText),
    technicalClarity: scoreTechnicalClarity(combined),
    writtenClarity: scoreWrittenClarity(combined),
    roleVocabulary: scoreRoleVocabulary(combined, input.roleFamily),
    professionalTone: hasProfessionalQuestion(input.questionSet)
      ? scoreProfessionalTone(combined)
      : null,
  };
  const dimensionValues = Object.values(dimensions).filter(
    (value): value is number => typeof value === "number"
  );
  const score = clampScore(
    Math.round(
      dimensionValues.reduce((sum, value) => sum + value, 0) /
        Math.max(1, dimensionValues.length)
    )
  );
  const evidenceConfidence: EvidenceConfidence =
    quality.wordCount >= 55 && score >= 72
      ? "HIGH"
      : quality.wordCount >= 28 && score >= 55
        ? "MEDIUM"
        : "LOW";
  const strengths = [
    dimensions.comprehension >= 65
      ? "Teknik problemi İngilizce olarak anlaşılır biçimde çerçeveliyor."
      : "",
    dimensions.technicalClarity >= 65
      ? "Çözüm veya inceleme adımını anlaşılır teknik ifadeyle anlatıyor."
      : "",
    dimensions.roleVocabulary >= 60
      ? "Rol bağlamına uygun temel teknik kelime kullanıyor."
      : "",
    (dimensions.professionalTone ?? 0) >= 65
      ? "Profesyonel ekip/müşteri iletişimi tonu kurabiliyor."
      : "",
  ].filter(Boolean);
  const risks = [
    score < 55 ? "İngilizce teknik ifade sinyali sınırlı." : "",
    quality.wordCount < 35 ? "Cevap kısa olduğu için kanıt güveni sınırlı." : "",
    dimensions.roleVocabulary < 50
      ? "Rol bağlamına özgü teknik kelime kullanımı zayıf."
      : "",
  ].filter(Boolean);

  return {
    enabled: true,
    score,
    evidenceConfidence,
    includedInOverall: config.scoreImpact !== "REPORT_ONLY",
    scoreImpact: config.scoreImpact,
    weightedContribution: 0,
    intensity: config.intensity,
    useCases: config.useCases,
    dimensions,
    summary:
      score >= 70
        ? "Aday rol bağlamındaki teknik fikri İngilizce olarak anlaşılır biçimde ifade edebiliyor."
        : score >= 50
          ? "Aday İngilizce teknik iletişimde temel sinyal veriyor; detay ve netlik görüşmede doğrulanmalı."
          : "Adayın İngilizce cevabı rol için sınırlı teknik iletişim sinyali üretiyor.",
    strengths,
    risks,
    verificationNote:
      evidenceConfidence === "HIGH"
        ? "Sesli mülakatta aynı teknik kararı kısa İngilizce açıklaması yeterli doğrulama sağlar."
        : "İngilizce rol ihtiyacı kritikse kısa bir sesli doğrulama sorusu önerilir.",
    suggestedVoiceQuestion: suggestedEnglishVoiceQuestion(config),
  };
}

export function applyEnglishScoreToOverall(input: {
  baseOverallFit: number;
  englishEvaluation: EnglishRoleFitEvaluation;
}): { overallFit: number; contribution: number; weight: number } {
  const weight =
    input.englishEvaluation.scoreImpact === "OVERALL_10"
      ? 0.1
      : input.englishEvaluation.scoreImpact === "OVERALL_5"
        ? 0.05
        : 0;
  if (!input.englishEvaluation.enabled || weight === 0) {
    return { overallFit: input.baseOverallFit, contribution: 0, weight };
  }
  const adjusted = clampScore(
    Math.round(input.baseOverallFit * (1 - weight) + input.englishEvaluation.score * weight)
  );
  return {
    overallFit: adjusted,
    contribution: adjusted - input.baseOverallFit,
    weight,
  };
}

function disabledEnglishEvaluation(
  config: EnglishRoleFitConfig
): EnglishRoleFitEvaluation {
  return {
    enabled: false,
    score: 0,
    evidenceConfidence: "LOW",
    includedInOverall: false,
    scoreImpact: config.scoreImpact,
    weightedContribution: 0,
    intensity: config.intensity,
    useCases: config.useCases,
    dimensions: {
      comprehension: 0,
      technicalClarity: 0,
      writtenClarity: 0,
      roleVocabulary: 0,
      professionalTone: null,
    },
    summary: "Bu ilanda İngilizce Rol Uyumu modülü etkin değil.",
    strengths: [],
    risks: [],
    verificationNote: "",
  };
}

function shortProblemHint(input: {
  reportedProblems?: string[];
  candidateTask?: string;
  scenarioType?: string;
}) {
  return (
    input.reportedProblems?.find((item) => item.trim()) ??
    input.candidateTask ??
    input.scenarioType ??
    "this issue"
  );
}

function roleSpecificPrompt(roleFamily = "", problem: string) {
  if (/frontend/i.test(roleFamily)) {
    return `A user reports a UI issue in this scenario. In English, explain what you would check first and why.`;
  }
  if (/backend/i.test(roleFamily)) {
    return "The API or backend flow behaves inconsistently. In English, explain how you would investigate the problem.";
  }
  if (/data|analytics/i.test(roleFamily)) {
    return "The dashboard or metric looks inconsistent. In English, explain what you would verify first.";
  }
  if (/full.?stack/i.test(roleFamily)) {
    return "A user-facing result and the saved system state do not match. In English, explain which parts of the flow you would check.";
  }
  if (/senior/i.test(problem)) {
    return "In English, explain how you would verify the source of truth and communicate the issue.";
  }
  return "";
}

function englishAnswerQuality(text: string) {
  const trimmed = text.trim();
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  const alpha = (trimmed.match(/[a-z]/gi) ?? []).length;
  const uniqueChars = new Set(trimmed.toLocaleLowerCase("tr-TR").replace(/\s/g, "").split(""));
  const repeatedToken = /^(\w{2,12})(\s+\1){1,}$/i.test(trimmed);
  const gibberish = /^(asdasd|asdf|qwer|test|deneme|xxx)+$/i.test(
    trimmed.replace(/\s/g, "")
  );
  return {
    empty: !trimmed,
    invalid:
      !trimmed ||
      wordCount < 3 ||
      alpha < 8 ||
      uniqueChars.size < 5 ||
      repeatedToken ||
      gibberish,
    wordCount,
  };
}

function scoreComprehension(text: string, contextText: string) {
  const overlap = keywordOverlap(text, contextText);
  return clampScore(45 + Math.min(30, overlap * 6) + (text.length > 220 ? 15 : 0));
}

function scoreTechnicalClarity(text: string) {
  const signals = countMatches(text, [
    /check|verify|investigate|debug|compare|trace|validate/i,
    /because|so that|to make sure|first|then|after/i,
    /api|database|db|event|state|response|request|query|dashboard|metric|log|test/i,
  ]);
  return clampScore(38 + signals * 16 + (text.split(/\s+/).length > 45 ? 12 : 0));
}

function scoreWrittenClarity(text: string) {
  const sentences = text.split(/[.!?]+/).filter((item) => item.trim().length > 8);
  const hasConnectors = /\b(first|then|because|also|next|after|before|if|when)\b/i.test(text);
  return clampScore(45 + Math.min(3, sentences.length) * 12 + (hasConnectors ? 14 : 0));
}

function scoreRoleVocabulary(text: string, roleFamily = "") {
  const general = countMatches(text, [
    /api|database|db|event|state|response|request|query|dashboard|metric|log|test|validation|user|customer|component|server|client/i,
  ]);
  const role =
    /frontend/i.test(roleFamily)
      ? countMatches(text, [/component|state|loading|error|button|form|client|ui/i])
      : /backend/i.test(roleFamily)
        ? countMatches(text, [/api|database|transaction|retry|server|log|endpoint/i])
        : /data|analytics/i.test(roleFamily)
          ? countMatches(text, [/metric|dashboard|query|event|tracking|user|data/i])
          : countMatches(text, [/api|db|ui|server|client|data|flow/i]);
  return clampScore(35 + general * 18 + role * 18);
}

function scoreProfessionalTone(text: string) {
  const tone = countMatches(text, [
    /we are checking|i am checking|we will verify|next update|impact|expected|thank/i,
    /customer|team|teammate|partner|user|stakeholder/i,
    /clear|confirm|share|update|communicate/i,
  ]);
  return clampScore(42 + tone * 16);
}

function hasProfessionalQuestion(questions: EnglishRoleFitQuestion[]) {
  return questions.some((question) => question.purpose === "professional_tone");
}

function suggestedEnglishVoiceQuestion(config: EnglishRoleFitConfig) {
  if (config.voiceInterviewLanguageMode === "TURKISH") return undefined;
  return "Can you briefly explain, in English, the main technical decision you made in your written answer?";
}

function keywordOverlap(left: string, right: string) {
  const leftWords = new Set(words(left));
  return words(right).filter((word) => leftWords.has(word)).slice(0, 8).length;
}

function words(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .split(/[^a-z0-9ğüşöçıİ]+/i)
    .filter((word) => word.length > 3);
}

function countMatches(text: string, patterns: RegExp[]) {
  return patterns.reduce((count, pattern) => count + (pattern.test(text) ? 1 : 0), 0);
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}
