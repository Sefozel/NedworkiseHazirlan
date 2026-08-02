export type NedaOpenAiReasoningEffort = "low" | "medium" | "high";

type ReasoningLanePolicy = Readonly<{
  model: string;
  reasoningEffort: NedaOpenAiReasoningEffort;
}>;

type NonReasoningLanePolicy = Readonly<{
  model: string;
  reasoningEffort: null;
}>;

export type NedaOpenAiLanePolicy =
  | ReasoningLanePolicy
  | NonReasoningLanePolicy;

export const NEDA_OPENAI_MODEL_POLICY = Object.freeze({
  JOB_INTELLIGENCE: Object.freeze({
    model: "gpt-5.4-mini-2026-03-17",
    reasoningEffort: "medium",
  }),
  COMPANY_RESEARCH: Object.freeze({
    model: "gpt-5.4-mini-2026-03-17",
    reasoningEffort: "low",
  }),
  EVALUATION_PLAN: Object.freeze({
    model: "gpt-5.6-terra",
    reasoningEffort: "medium",
  }),
  SCENARIO_SUGGESTIONS: Object.freeze({
    model: "gpt-5.4-mini-2026-03-17",
    reasoningEffort: "medium",
  }),
  WORK_PACK: Object.freeze({
    model: "gpt-5.6-terra",
    reasoningEffort: "medium",
  }),
  HUMAN_NARRATIVE: Object.freeze({
    model: "gpt-4.1-mini-2025-04-14",
    reasoningEffort: null,
  }),
  REALTIME_VOICE: Object.freeze({
    model: "gpt-realtime-2.1-mini",
    reasoningEffort: null,
  }),
  ASSESSMENT_DESIGN_JUDGE: Object.freeze({
    model: "gpt-5.6-terra",
    reasoningEffort: "high",
  }),
  CANDIDATE_INTEGRITY_JUDGE: Object.freeze({
    model: "gpt-5.6-terra",
    reasoningEffort: "high",
  }),
} as const satisfies Record<string, NedaOpenAiLanePolicy>);

export type NedaOpenAiLane = keyof typeof NEDA_OPENAI_MODEL_POLICY;

export const NEDA_MANUAL_JUDGE_CALIBRATION_MODEL = "gpt-5.6-sol" as const;

export function getNedaOpenAiLanePolicy<Lane extends NedaOpenAiLane>(
  lane: Lane
): (typeof NEDA_OPENAI_MODEL_POLICY)[Lane] {
  return NEDA_OPENAI_MODEL_POLICY[lane];
}

export function semanticJudgePolicyLane(
  lane: "assessment_design" | "candidate_integrity"
): "ASSESSMENT_DESIGN_JUDGE" | "CANDIDATE_INTEGRITY_JUDGE" {
  return lane === "assessment_design"
    ? "ASSESSMENT_DESIGN_JUDGE"
    : "CANDIDATE_INTEGRITY_JUDGE";
}

export function resolveManualJudgeCalibrationModel(requestedModel: string) {
  const normalized = requestedModel.trim();
  if (normalized !== NEDA_MANUAL_JUDGE_CALIBRATION_MODEL) {
    throw new Error(
      `UNSUPPORTED_MODEL_CAPABILITY: manual judge calibration model must be ${NEDA_MANUAL_JUDGE_CALIBRATION_MODEL}.`
    );
  }
  return NEDA_MANUAL_JUDGE_CALIBRATION_MODEL;
}
