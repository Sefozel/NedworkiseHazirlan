import { z } from "zod";
// The explicit extension lets this isolated scorer run under Node's native
// type stripping, without tsx/esbuild workers inside the denied-worker sandbox.
import {
  MIDZONE_BLIND_CASE_IDS,
  MIDZONE_BLIND_CRITERION_IDS,
  MIDZONE_BLIND_FIXTURE_SET_ID,
  MIDZONE_BLIND_SECTION_IDS,
  MIDZONE_EVIDENCE_WARNING_CODES,
  parseMidzoneBlindResult,
  type MidzoneBlindCall,
  type MidzoneBlindCaseId,
  type MidzoneBlindResult,
  type MidzoneBlindSectionId,
// @ts-expect-error TS5097: intentional native-TypeScript runtime entry.
} from "./midzone-blind-result.ts";

export const MIDZONE_SCORED_COMPARISON_VERSION =
  "neda-criterion-evaluator-midzone-scored-comparison-v2" as const;

export const MIDZONE_COMPARISON_RESULTS = [
  "TRUE_MATCH",
  "OUTCOME_MISMATCH",
  "DISQUALIFIER_MISMATCH",
  "INVALID_REPORT",
  "UNSCORED",
] as const;

export const MIDZONE_REVIEW_CLASS_OPTIONS = [
  "EVALUATOR_MAY_BE_WRONG",
  "ORACLE_MAY_BE_WRONG",
  "RUBRIC_MAY_BE_AMBIGUOUS",
  "ANSWER_MAY_BE_AMBIGUOUS",
] as const;

const criterionOutcomeSchema = z.enum([
  "STRONG",
  "MET",
  "PARTIAL",
  "NOT_MET",
  "INSUFFICIENT_EVIDENCE",
]);
const opaqueCaseIdSchema = z.enum(MIDZONE_BLIND_CASE_IDS);
const sectionIdSchema = z.enum(MIDZONE_BLIND_SECTION_IDS);

const privateOracleCriterionSchema = z
  .object({
    answerSectionId: sectionIdSchema,
    criterionId: z.string().min(1).max(32),
    outcome: criterionOutcomeSchema,
    disqualifyingErrorDetected: z.boolean(),
  })
  .strict();

const privateOracleCaseSchema = z
  .object({
    opaqueCaseId: opaqueCaseIdSchema,
    humanProfileId: z.string().min(1).max(128),
    humanOnlyLabel: z.string().min(1).max(256),
    goldLabel: z.literal(false),
    provisionalReference: z.literal(true),
    expectedCriteria: z.array(privateOracleCriterionSchema).length(4),
  })
  .strict();

export const midzonePrivateOracleSchema = z
  .array(privateOracleCaseSchema)
  .length(4)
  .superRefine((oracle, context) => {
    const seenCases = new Set<string>();
    const seenProfileIds = new Set<string>();
    for (const [caseIndex, item] of oracle.entries()) {
      if (seenCases.has(item.opaqueCaseId)) {
        context.addIssue({
          code: "custom",
          path: [caseIndex, "opaqueCaseId"],
          message: "Private oracle contains a duplicate opaque case ID.",
        });
      }
      if (seenProfileIds.has(item.humanProfileId)) {
        context.addIssue({
          code: "custom",
          path: [caseIndex, "humanProfileId"],
          message: "Private oracle contains a duplicate human profile ID.",
        });
      }
      seenCases.add(item.opaqueCaseId);
      seenProfileIds.add(item.humanProfileId);

      const expectedKeys = MIDZONE_BLIND_SECTION_IDS.flatMap((sectionId) =>
        MIDZONE_BLIND_CRITERION_IDS[sectionId].map(
          (criterionId) => `${sectionId}:${criterionId}`
        )
      );
      const actualKeys = item.expectedCriteria.map(
        (criterion) =>
          `${criterion.answerSectionId}:${criterion.criterionId}`
      );
      if (
        new Set(actualKeys).size !== actualKeys.length ||
        expectedKeys.some((key) => !actualKeys.includes(key)) ||
        actualKeys.some((key) => !expectedKeys.includes(key))
      ) {
        context.addIssue({
          code: "custom",
          path: [caseIndex, "expectedCriteria"],
          message: "Private oracle criterion coverage is not exact.",
        });
      }
    }
    if (MIDZONE_BLIND_CASE_IDS.some((caseId) => !seenCases.has(caseId))) {
      context.addIssue({
        code: "custom",
        message: "Private oracle case coverage is incomplete.",
      });
    }
  });

export type MidzonePrivateOracle = z.infer<typeof midzonePrivateOracleSchema>;
export type MidzonePrivateOracleCase = MidzonePrivateOracle[number];
export type MidzoneCriterionOutcome = z.infer<typeof criterionOutcomeSchema>;
export type MidzoneComparisonResult =
  (typeof MIDZONE_COMPARISON_RESULTS)[number];

export type MidzoneCriterionComparison = {
  opaqueCaseId: MidzoneBlindCaseId;
  answerSectionId: MidzoneBlindSectionId;
  criterionId: string;
  expectedOutcome: MidzoneCriterionOutcome;
  actualOutcome: MidzoneCriterionOutcome | null;
  outcomeMatches: boolean | null;
  expectedDisqualifyingErrorDetected: boolean;
  actualDisqualifyingErrorDetected: boolean | null;
  disqualifierMatches: boolean | null;
  exactEvidenceValidity: "VALID" | "INVALID" | "NOT_AVAILABLE";
  nonEmptyExactEvidence: boolean | null;
  evidenceWarningCodes: Array<
    (typeof MIDZONE_EVIDENCE_WARNING_CODES)[number]
  >;
  result: MidzoneComparisonResult;
  reviewStatus: "NOT_REQUIRED" | "REVIEW_REQUIRED";
  reviewClassSelection: null;
  reviewClassOptions: Array<(typeof MIDZONE_REVIEW_CLASS_OPTIONS)[number]>;
};

export type MidzoneCaseComparison = {
  opaqueCaseId: MidzoneBlindCaseId;
  humanProfileId: string;
  humanOnlyLabel: string;
  goldLabel: false;
  provisionalReference: true;
  exactOutcomeMatchCount: number;
  disqualifierMatchCount: number;
  validEvidenceCount: number;
  nonEmptyEvidenceCount: number;
  evidenceWarningCount: number;
  outcomeMismatchCount: number;
  disqualifierMismatchCount: number;
  invalidSectionReportCount: number;
  invalidReportCount: number;
  unscoredCount: number;
  comparisons: MidzoneCriterionComparison[];
  mismatchList: MidzoneCriterionComparison[];
};

export type MidzoneScoredComparison = {
  comparisonVersion: typeof MIDZONE_SCORED_COMPARISON_VERSION;
  fixtureSetId: typeof MIDZONE_BLIND_FIXTURE_SET_ID;
  oracleKind: "PROVISIONAL_HUMAN_REFERENCE_NOT_GOLD";
  totalCriterionCount: 16;
  exactOutcomeMatchCount: number;
  disqualifierMatchCount: number;
  outcomeMismatchCount: number;
  disqualifierMismatchCount: number;
  invalidSectionReportCount: number;
  invalidReportCount: number;
  unscoredCount: number;
  evidenceValidationFailureCount: number;
  validEvidenceContractCount: number;
  nonEmptyExactEvidenceCount: number;
  evidenceWarningCount: number;
  actualOutcomeDistribution: Record<MidzoneCriterionOutcome, number>;
  opaqueCaseToHumanProfileMapping: Array<{
    opaqueCaseId: MidzoneBlindCaseId;
    humanProfileId: string;
    humanOnlyLabel: string;
  }>;
  profileComparisonTable: Array<{
    opaqueCaseId: MidzoneBlindCaseId;
    humanProfileId: string;
    humanOnlyLabel: string;
    exactOutcomeMatches: number;
    totalCriteria: 4;
    expectedOutcomeDistribution: Record<MidzoneCriterionOutcome, number>;
    actualOutcomeDistribution: Record<MidzoneCriterionOutcome, number>;
    invalidOrUnscoredCount: number;
    reviewRequiredCount: number;
  }>;
  outcomeMismatches: MidzoneCriterionComparison[];
  disqualifierMismatches: MidzoneCriterionComparison[];
  invalidOrUnscoredComparisons: MidzoneCriterionComparison[];
  reviewRequiredComparisons: MidzoneCriterionComparison[];
  cases: MidzoneCaseComparison[];
};

export function parseMidzonePrivateOracle(input: unknown): MidzonePrivateOracle {
  return midzonePrivateOracleSchema.parse(input);
}

export function assertBlindBytesContainNoPrivateOracle(
  blindResultUtf8: string,
  oracleInput: unknown
): void {
  const oracle = parseMidzonePrivateOracle(oracleInput);
  const forbiddenKeys = [
    "humanProfileId",
    "humanOnlyLabel",
    "humanLabel",
    "profileId",
    "expectedOutcome",
    "expectedCriteria",
    "oracle",
    "oracleNotes",
    "provisionalReference",
    "goldLabel",
  ];
  const forbiddenValues = oracle.flatMap((item) => {
    const profileFamily = item.humanProfileId.replace(/-V[0-9]+$/, "");
    return [item.humanProfileId, profileFamily, item.humanOnlyLabel];
  });
  const forbiddenCandidateNames = ["Ahmet", "Berk", "Melis", "Emre"];
  const forbiddenStrings = [
    ...forbiddenKeys,
    ...forbiddenValues,
    ...forbiddenCandidateNames,
  ];
  for (const forbidden of forbiddenStrings) {
    if (blindResultUtf8.includes(forbidden)) {
      throw new Error("MIDZONE_BLIND_RESULT_PRIVATE_ORACLE_LEAK");
    }
  }
  let decoded: unknown;
  try {
    decoded = JSON.parse(blindResultUtf8);
  } catch {
    throw new Error("MIDZONE_BLIND_RESULT_JSON_NOT_REUSABLE");
  }
  visitDecodedJson(decoded, (keyOrValue) => {
    if (forbiddenStrings.some((forbidden) => keyOrValue.includes(forbidden))) {
      throw new Error("MIDZONE_BLIND_RESULT_PRIVATE_ORACLE_LEAK");
    }
  });
}

export function scoreMidzoneBlindResult(
  blindInput: unknown,
  oracleInput: unknown
): MidzoneScoredComparison {
  const blind = parseMidzoneBlindResult(blindInput);
  const oracle = parseMidzonePrivateOracle(oracleInput);
  const cases = oracle.map((oracleCase) =>
    compareOracleCase(blind, oracleCase)
  );
  const comparisons = cases.flatMap((item) => item.comparisons);

  return {
    comparisonVersion: MIDZONE_SCORED_COMPARISON_VERSION,
    fixtureSetId: MIDZONE_BLIND_FIXTURE_SET_ID,
    oracleKind: "PROVISIONAL_HUMAN_REFERENCE_NOT_GOLD",
    totalCriterionCount: 16,
    exactOutcomeMatchCount: comparisons.filter(
      (item) => item.outcomeMatches === true
    ).length,
    disqualifierMatchCount: comparisons.filter(
      (item) => item.disqualifierMatches === true
    ).length,
    outcomeMismatchCount: comparisons.filter(
      (item) => item.outcomeMatches === false
    ).length,
    disqualifierMismatchCount: comparisons.filter(
      (item) => item.disqualifierMatches === false
    ).length,
    invalidSectionReportCount: blind.calls.filter(
      (call) => call.validation.status === "INVALID"
    ).length,
    invalidReportCount: comparisons.filter(
      (item) => item.result === "INVALID_REPORT"
    ).length,
    unscoredCount: comparisons.filter(
      (item) => item.result === "UNSCORED"
    ).length,
    evidenceValidationFailureCount: comparisons.filter(
      (item) => item.exactEvidenceValidity !== "VALID"
    ).length,
    validEvidenceContractCount: comparisons.filter(
      (item) => item.exactEvidenceValidity === "VALID"
    ).length,
    nonEmptyExactEvidenceCount: comparisons.filter(
      (item) => item.nonEmptyExactEvidence === true
    ).length,
    evidenceWarningCount: comparisons.reduce(
      (sum, item) => sum + item.evidenceWarningCodes.length,
      0
    ),
    actualOutcomeDistribution: outcomeDistribution(
      comparisons.map((item) => item.actualOutcome)
    ),
    opaqueCaseToHumanProfileMapping: cases.map((item) => ({
      opaqueCaseId: item.opaqueCaseId,
      humanProfileId: item.humanProfileId,
      humanOnlyLabel: item.humanOnlyLabel,
    })),
    profileComparisonTable: cases.map((item) => {
      const oracleCase = oracle.find(
        (candidate) => candidate.opaqueCaseId === item.opaqueCaseId
      );
      if (!oracleCase) throw new Error("MIDZONE_PRIVATE_ORACLE_CROSSWIRE");
      return {
        opaqueCaseId: item.opaqueCaseId,
        humanProfileId: item.humanProfileId,
        humanOnlyLabel: item.humanOnlyLabel,
        exactOutcomeMatches: item.exactOutcomeMatchCount,
        totalCriteria: 4,
        expectedOutcomeDistribution: outcomeDistribution(
          oracleCase.expectedCriteria.map((criterion) => criterion.outcome)
        ),
        actualOutcomeDistribution: outcomeDistribution(
          item.comparisons.map((comparison) => comparison.actualOutcome)
        ),
        invalidOrUnscoredCount:
          item.invalidReportCount + item.unscoredCount,
        reviewRequiredCount: item.mismatchList.length,
      };
    }),
    outcomeMismatches: comparisons.filter(
      (item) => item.outcomeMatches === false
    ),
    disqualifierMismatches: comparisons.filter(
      (item) => item.disqualifierMatches === false
    ),
    invalidOrUnscoredComparisons: comparisons.filter(
      (item) =>
        item.result === "INVALID_REPORT" || item.result === "UNSCORED"
    ),
    reviewRequiredComparisons: comparisons.filter(
      (item) => item.reviewStatus === "REVIEW_REQUIRED"
    ),
    cases,
  };
}

function compareOracleCase(
  blind: MidzoneBlindResult,
  oracleCase: MidzonePrivateOracleCase
): MidzoneCaseComparison {
  const comparisons = oracleCase.expectedCriteria.map((expected) => {
    const call = blind.calls.find(
      (candidate) =>
        candidate.opaqueCaseId === oracleCase.opaqueCaseId &&
        candidate.sectionId === expected.answerSectionId
    );
    return compareCriterion(call, oracleCase.opaqueCaseId, expected);
  });
  const calls = blind.calls.filter(
    (call) => call.opaqueCaseId === oracleCase.opaqueCaseId
  );

  return {
    opaqueCaseId: oracleCase.opaqueCaseId,
    humanProfileId: oracleCase.humanProfileId,
    humanOnlyLabel: oracleCase.humanOnlyLabel,
    goldLabel: false,
    provisionalReference: true,
    exactOutcomeMatchCount: comparisons.filter(
      (item) => item.outcomeMatches === true
    ).length,
    disqualifierMatchCount: comparisons.filter(
      (item) => item.disqualifierMatches === true
    ).length,
    validEvidenceCount: calls.reduce(
      (sum, call) =>
        sum + call.evidenceDiagnostics.validEvidenceContractCount,
      0
    ),
    nonEmptyEvidenceCount: calls.reduce(
      (sum, call) =>
        sum + call.evidenceDiagnostics.nonEmptyExactEvidenceCount,
      0
    ),
    evidenceWarningCount: calls.reduce(
      (sum, call) => sum + call.evidenceDiagnostics.evidenceWarningCount,
      0
    ),
    outcomeMismatchCount: comparisons.filter(
      (item) => item.outcomeMatches === false
    ).length,
    disqualifierMismatchCount: comparisons.filter(
      (item) => item.disqualifierMatches === false
    ).length,
    invalidSectionReportCount: calls.filter(
      (call) => call.validation.status === "INVALID"
    ).length,
    invalidReportCount: comparisons.filter(
      (item) => item.result === "INVALID_REPORT"
    ).length,
    unscoredCount: comparisons.filter(
      (item) => item.result === "UNSCORED"
    ).length,
    comparisons,
    mismatchList: comparisons.filter(
      (item) => item.result !== "TRUE_MATCH"
    ),
  };
}

function compareCriterion(
  call: MidzoneBlindCall | undefined,
  opaqueCaseId: MidzoneBlindCaseId,
  expected: MidzonePrivateOracleCase["expectedCriteria"][number]
): MidzoneCriterionComparison {
  if (!call) {
    return comparisonWithoutActual(
      opaqueCaseId,
      expected,
      "UNSCORED",
      "NOT_AVAILABLE"
    );
  }
  if (call.validation.status === "INVALID") {
    return comparisonWithoutActual(
      opaqueCaseId,
      expected,
      "INVALID_REPORT",
      call.validation.evidenceValidationStatus === "INVALID"
        ? "INVALID"
        : "NOT_AVAILABLE"
    );
  }
  const actual = call.validation.report.criteria.find(
    (criterion) => criterion.criterionId === expected.criterionId
  );
  if (!actual) {
    return comparisonWithoutActual(
      opaqueCaseId,
      expected,
      "UNSCORED",
      "NOT_AVAILABLE"
    );
  }
  const diagnostic = call.evidenceDiagnostics.quotes.find(
    (item) => item.criterionId === expected.criterionId
  );
  if (!diagnostic) {
    return comparisonWithoutActual(
      opaqueCaseId,
      expected,
      "INVALID_REPORT",
      "INVALID"
    );
  }

  const outcomeMatches = actual.outcome === expected.outcome;
  const disqualifierMatches =
    actual.disqualifyingErrorDetected ===
    expected.disqualifyingErrorDetected;
  const result: MidzoneComparisonResult = !outcomeMatches
    ? "OUTCOME_MISMATCH"
    : !disqualifierMatches
      ? "DISQUALIFIER_MISMATCH"
      : "TRUE_MATCH";
  return {
    opaqueCaseId,
    answerSectionId: expected.answerSectionId,
    criterionId: expected.criterionId,
    expectedOutcome: expected.outcome,
    actualOutcome: actual.outcome,
    outcomeMatches,
    expectedDisqualifyingErrorDetected:
      expected.disqualifyingErrorDetected,
    actualDisqualifyingErrorDetected:
      actual.disqualifyingErrorDetected,
    disqualifierMatches,
    exactEvidenceValidity: "VALID",
    nonEmptyExactEvidence: diagnostic.nonEmptyExactEvidence,
    evidenceWarningCodes: [...diagnostic.warningCodes],
    result,
    reviewStatus:
      result === "TRUE_MATCH" ? "NOT_REQUIRED" : "REVIEW_REQUIRED",
    reviewClassSelection: null,
    reviewClassOptions:
      result === "TRUE_MATCH" ? [] : [...MIDZONE_REVIEW_CLASS_OPTIONS],
  };
}

function comparisonWithoutActual(
  opaqueCaseId: MidzoneBlindCaseId,
  expected: MidzonePrivateOracleCase["expectedCriteria"][number],
  result: "INVALID_REPORT" | "UNSCORED",
  evidenceValidity: "INVALID" | "NOT_AVAILABLE"
): MidzoneCriterionComparison {
  return {
    opaqueCaseId,
    answerSectionId: expected.answerSectionId,
    criterionId: expected.criterionId,
    expectedOutcome: expected.outcome,
    actualOutcome: null,
    outcomeMatches: null,
    expectedDisqualifyingErrorDetected:
      expected.disqualifyingErrorDetected,
    actualDisqualifyingErrorDetected: null,
    disqualifierMatches: null,
    exactEvidenceValidity: evidenceValidity,
    nonEmptyExactEvidence: null,
    evidenceWarningCodes: [],
    result,
    reviewStatus: "REVIEW_REQUIRED",
    reviewClassSelection: null,
    reviewClassOptions: [...MIDZONE_REVIEW_CLASS_OPTIONS],
  };
}

function outcomeDistribution(
  outcomes: Array<MidzoneCriterionOutcome | null>
): Record<MidzoneCriterionOutcome, number> {
  return {
    STRONG: outcomes.filter((outcome) => outcome === "STRONG").length,
    MET: outcomes.filter((outcome) => outcome === "MET").length,
    PARTIAL: outcomes.filter((outcome) => outcome === "PARTIAL").length,
    NOT_MET: outcomes.filter((outcome) => outcome === "NOT_MET").length,
    INSUFFICIENT_EVIDENCE: outcomes.filter(
      (outcome) => outcome === "INSUFFICIENT_EVIDENCE"
    ).length,
  };
}

function visitDecodedJson(
  input: unknown,
  visitString: (value: string) => void
): void {
  if (typeof input === "string") {
    visitString(input);
    return;
  }
  if (Array.isArray(input)) {
    for (const item of input) visitDecodedJson(item, visitString);
    return;
  }
  if (input && typeof input === "object") {
    for (const [key, value] of Object.entries(input)) {
      visitString(key);
      visitDecodedJson(value, visitString);
    }
  }
}
