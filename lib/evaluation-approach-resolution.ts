import "server-only";

import { createHash } from "node:crypto";
import {
  buildEvaluationApproachSnapshot,
  buildEvaluationApproachSnapshotFromApprovedPlan,
  parseEvaluationApproachSnapshot,
  type EvaluationApproachSnapshot,
} from "@/lib/evaluation-approach-material-contract";
import { parseApprovedEvaluationPlan } from "@/lib/evaluation-framework/schema";

export function hashApprovedEvaluationPlanJson(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function resolveEvaluationApproach({
  durableSnapshot,
  selectedScenarioApprovedEvaluationPlanHash,
  currentApprovedEvaluationPlanJson,
  currentApprovedEvaluationPlanHash,
  legacyApproachValues = [],
}: {
  durableSnapshot?: unknown;
  selectedScenarioApprovedEvaluationPlanHash?: unknown;
  currentApprovedEvaluationPlanJson?: string | null;
  currentApprovedEvaluationPlanHash?: string | null;
  legacyApproachValues?: unknown[];
}): EvaluationApproachSnapshot | null {
  return resolveEvaluationApproachWithProvenance({
    durableSnapshot,
    selectedScenarioApprovedEvaluationPlanHash,
    currentApprovedEvaluationPlanJson,
    currentApprovedEvaluationPlanHash,
    legacyApproachValues,
  }).snapshot;
}

export const EVALUATION_APPROACH_RESOLVER_VERSION =
  "evaluation-approach-resolver-v1" as const;

export type EvaluationApproachResolutionSource =
  | "DURABLE_SELECTED_SNAPSHOT"
  | "CURRENT_APPROVED_PLAN_HASH_MATCH"
  | "LEGACY_EXACT_CODE_REVIEW"
  | "UNRESOLVED";

export function resolveEvaluationApproachWithProvenance({
  durableSnapshot,
  selectedScenarioApprovedEvaluationPlanHash,
  currentApprovedEvaluationPlanJson,
  currentApprovedEvaluationPlanHash,
  legacyApproachValues = [],
}: {
  durableSnapshot?: unknown;
  selectedScenarioApprovedEvaluationPlanHash?: unknown;
  currentApprovedEvaluationPlanJson?: string | null;
  currentApprovedEvaluationPlanHash?: string | null;
  legacyApproachValues?: unknown[];
}): {
  snapshot: EvaluationApproachSnapshot | null;
  source: EvaluationApproachResolutionSource;
  resolverVersion: typeof EVALUATION_APPROACH_RESOLVER_VERSION;
} {
  const durable = parseEvaluationApproachSnapshot(durableSnapshot);
  if (durable) {
    return {
      snapshot: durable,
      source: "DURABLE_SELECTED_SNAPSHOT",
      resolverVersion: EVALUATION_APPROACH_RESOLVER_VERSION,
    };
  }

  const selectedPlanHash = asNonEmptyString(
    selectedScenarioApprovedEvaluationPlanHash
  );
  const currentPlanHash =
    asNonEmptyString(currentApprovedEvaluationPlanHash) ??
    (currentApprovedEvaluationPlanJson
      ? hashApprovedEvaluationPlanJson(currentApprovedEvaluationPlanJson)
      : null);
  if (
    selectedPlanHash &&
    currentPlanHash &&
    selectedPlanHash === currentPlanHash &&
    currentApprovedEvaluationPlanJson
  ) {
    try {
      const plan = parseApprovedEvaluationPlan(
        JSON.parse(currentApprovedEvaluationPlanJson)
      );
      const fromCurrentMatchingPlan =
        buildEvaluationApproachSnapshotFromApprovedPlan(plan);
      if (fromCurrentMatchingPlan) {
        return {
          snapshot: fromCurrentMatchingPlan,
          source: "CURRENT_APPROVED_PLAN_HASH_MATCH",
          resolverVersion: EVALUATION_APPROACH_RESOLVER_VERSION,
        };
      }
    } catch {
      // A malformed current plan is not a trustworthy fallback source.
    }
  }

  for (const value of legacyApproachValues) {
    const exact = asNonEmptyString(value);
    if (exact === "code_review" || exact === "Code review") {
      return {
        snapshot: buildEvaluationApproachSnapshot("code_review"),
        source: "LEGACY_EXACT_CODE_REVIEW",
        resolverVersion: EVALUATION_APPROACH_RESOLVER_VERSION,
      };
    }
  }
  return {
    snapshot: null,
    source: "UNRESOLVED",
    resolverVersion: EVALUATION_APPROACH_RESOLVER_VERSION,
  };
}

function asNonEmptyString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
