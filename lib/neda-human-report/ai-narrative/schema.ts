export const NEDA_HUMAN_REPORT_AI_SCHEMA_VERSION = "2026-05-31-v1";

export const AI_NARRATIVE_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "humanSummary",
    "thinkingStyle",
    "positiveSignals",
    "mainRisks",
    "firstVerificationPoint",
    "recommendedInterviewQuestions",
    "voiceInterviewContext",
    "segmentReasoning",
    "selectionReasoning",
    "finalRecommendationReasoning",
    "doNotOverclaim",
  ],
  properties: {
    humanSummary: { type: "string" },
    thinkingStyle: { type: "string" },
    positiveSignals: {
      type: "array",
      minItems: 2,
      maxItems: 5,
      items: { type: "string" },
    },
    mainRisks: {
      type: "array",
      minItems: 2,
      maxItems: 5,
      items: { type: "string" },
    },
    firstVerificationPoint: { type: "string" },
    recommendedInterviewQuestions: {
      type: "array",
      minItems: 3,
      maxItems: 5,
      items: { type: "string" },
    },
    voiceInterviewContext: { type: "string" },
    segmentReasoning: {
      type: "object",
      additionalProperties: false,
      required: ["summary", "interpretation"],
      properties: {
        summary: { type: "string" },
        interpretation: { type: "string" },
      },
    },
    selectionReasoning: {
      type: "object",
      additionalProperties: false,
      required: ["reason", "whyWorthReviewing"],
      properties: {
        reason: { type: "string" },
        whyWorthReviewing: { type: "string" },
      },
    },
    finalRecommendationReasoning: { type: "string" },
    doNotOverclaim: {
      type: "array",
      minItems: 1,
      maxItems: 6,
      items: { type: "string" },
    },
  },
} as const;
