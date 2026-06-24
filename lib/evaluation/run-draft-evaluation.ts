import type { CandidateApplication } from "@/types";
import {
  createDraftEvaluationWithDebug,
  type DraftEvaluationOptions,
  type DraftEvaluationResult,
} from "@/lib/evaluation/draft-engine";

export type FreshDraftEvaluationOptions = DraftEvaluationOptions & {
  testMode?: boolean;
  forceFresh?: boolean;
  ignoreStoredEvaluation?: boolean;
  persist?: boolean;
  skipExternalAI?: boolean;
};

export type FreshDraftEvaluationResult = DraftEvaluationResult & {
  freshEvaluationGenerated: true;
  evaluatorMode: "pure";
  persisted: false;
  externalAiSkipped: true;
};

/**
 * Shared deterministic draft evaluation entry point.
 *
 * Admin draft generation and regression tests should call this wrapper so they
 * both exercise the same active rubric engine. The evaluator is pure/in-memory:
 * it does not read saved Evaluation rows, persist results, or call external AI.
 */
export function runFreshDraftEvaluation(
  candidate: CandidateApplication,
  options: FreshDraftEvaluationOptions = {}
): FreshDraftEvaluationResult {
  if (options.persist === true) {
    throw new Error("runFreshDraftEvaluation does not persist draft results.");
  }
  const result = createDraftEvaluationWithDebug(candidate, options);
  return {
    ...result,
    freshEvaluationGenerated: true,
    evaluatorMode: "pure",
    persisted: false,
    externalAiSkipped: true,
  };
}
