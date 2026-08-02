import { z } from "zod";

export const MIDZONE_BLIND_RESULT_VERSION =
  "neda-criterion-evaluator-midzone-blind-result-v2" as const;
export const MIDZONE_BLIND_FIXTURE_SET_ID =
  "SHIPDAY_MIDZONE_BLINDED_SET_V2" as const;
export const MIDZONE_BLIND_REQUESTED_MODEL = "gpt-5.6-terra" as const;
export const MIDZONE_BLIND_REASONING_EFFORT = "high" as const;
export const MIDZONE_BLIND_EXPECTED_CALL_COUNT = 8 as const;
export const MIDZONE_BLIND_MAX_INPUT_BYTES_PER_CALL = 100_000 as const;
export const MIDZONE_BLIND_MAX_AGGREGATE_INPUT_BYTES = 800_000 as const;

export const MIDZONE_BLIND_CASE_IDS = [
  "MZ-7C2A",
  "MZ-1F9D",
  "MZ-8B4E",
  "MZ-3A6F",
] as const;
export const MIDZONE_BLIND_SECTION_IDS = ["q1", "q3"] as const;
export const MIDZONE_BLIND_CRITERION_IDS = {
  q1: ["q1-c1", "q1-c2"],
  q3: ["q3-c1", "q3-c2"],
} as const;

export type MidzoneBlindCaseId = (typeof MIDZONE_BLIND_CASE_IDS)[number];
export type MidzoneBlindSectionId =
  (typeof MIDZONE_BLIND_SECTION_IDS)[number];

export const MIDZONE_BLIND_ANSWER_VERSIONS = {
  "MZ-7C2A": "shipday-midzone-MZ-7C2A-answer-v1",
  "MZ-1F9D": "shipday-midzone-MZ-1F9D-answer-v1",
  "MZ-8B4E": "shipday-midzone-MZ-8B4E-answer-v1",
  "MZ-3A6F": "shipday-midzone-MZ-3A6F-answer-v1",
} as const satisfies Record<MidzoneBlindCaseId, string>;

export const MIDZONE_BLIND_ANSWER_SHA256 = {
  "MZ-7C2A": {
    q1: "391b98e6d20eca547ccc6812e3e719f5e77b3073430548b1402d1cb95aa8d48a",
    q3: "7ff78b173822198bfca3d2322c23d373a4f226cab53b8e0542af4f06eab3688d",
  },
  "MZ-1F9D": {
    q1: "6d23453ee70849650df40f7cdcc19e432a525af847f2b43de31b0552d81bb825",
    q3: "56465183727549c0938b8a79d1c99926fea9f2fcf934fbadd69b80ac05bdf2a0",
  },
  "MZ-8B4E": {
    q1: "a1e761b727cc7c2bf3e020fef654b825692d8b52888027b57de4283fd5321a93",
    q3: "06108d1c7e5bb46212503e60a202a091e5120e61f4c406d73daba244ff8c7062",
  },
  "MZ-3A6F": {
    q1: "e3bea8522fb95db3da3783abe491f4c9b126f784e685591780a2e6a736bd492b",
    q3: "528fb64b0c64c4c408d5d44931a1f2bac159c77cbd2247c017cfde685cc5addb",
  },
} as const satisfies Record<
  MidzoneBlindCaseId,
  Record<MidzoneBlindSectionId, string>
>;

export const MIDZONE_BLIND_CALL_PLAN = MIDZONE_BLIND_CASE_IDS.flatMap(
  (opaqueCaseId) =>
    MIDZONE_BLIND_SECTION_IDS.map((sectionId) => ({
      opaqueCaseId,
      sectionId,
    }))
) as readonly {
  opaqueCaseId: MidzoneBlindCaseId;
  sectionId: MidzoneBlindSectionId;
}[];

export const MIDZONE_EVIDENCE_WARNING_CODES = [
  "EVIDENCE_OVERBROAD_WARNING",
  "EVIDENCE_REUSED_ACROSS_CRITERIA_WARNING",
] as const;

const hashSchema = z.string().regex(/^[a-f0-9]{64}$/);
const isoTimestampSchema = z.string().refine(
  (value) => {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
  },
  { message: "Timestamp must be an exact UTC ISO-8601 instant." }
);
const criterionOutcomeSchema = z.enum([
  "STRONG",
  "MET",
  "PARTIAL",
  "NOT_MET",
  "INSUFFICIENT_EVIDENCE",
]);
const criterionFailCodeSchema = z.enum([
  "INVALID_STRUCTURED_OUTPUT",
  "INVALID_SECTION_IDENTITY",
  "INVALID_CRITERION_COVERAGE",
  "INVALID_EVIDENCE_REFERENCE",
  "PROVIDER_REFUSAL",
  "PROVIDER_TIMEOUT",
  "PROVIDER_ERROR",
  "PROVIDER_MODEL_MISMATCH",
]);
const opaqueCaseIdSchema = z.enum(MIDZONE_BLIND_CASE_IDS);
const sectionIdSchema = z.enum(MIDZONE_BLIND_SECTION_IDS);
const evidenceWarningCodeSchema = z.enum(MIDZONE_EVIDENCE_WARNING_CODES);

const criterionResultSchema = z
  .object({
    criterionId: z.string().min(1).max(32),
    outcome: criterionOutcomeSchema,
    disqualifyingErrorDetected: z.boolean(),
    answerEvidence: z.string().max(4_000),
    briefReason: z.string().min(1).max(600),
  })
  .strict()
  .superRefine((criterion, context) => {
    if (
      criterion.disqualifyingErrorDetected &&
      criterion.outcome !== "NOT_MET"
    ) {
      context.addIssue({
        code: "custom",
        path: ["outcome"],
        message: "A detected disqualifying error requires NOT_MET.",
      });
    }
    const evidenceRequired =
      criterion.disqualifyingErrorDetected ||
      criterion.outcome === "STRONG" ||
      criterion.outcome === "MET" ||
      criterion.outcome === "PARTIAL";
    if (criterion.answerEvidence.length > 0 && !criterion.answerEvidence.trim()) {
      context.addIssue({
        code: "custom",
        path: ["answerEvidence"],
        message: "Evidence cannot be whitespace-only.",
      });
    }
    if (evidenceRequired && !criterion.answerEvidence.trim()) {
      context.addIssue({
        code: "custom",
        path: ["answerEvidence"],
        message: "This outcome requires non-empty exact evidence.",
      });
    }
  });

const validSectionValidationSchema = z
  .object({
    status: z.literal("VALID"),
    structuredOutputStatus: z.literal("VALID"),
    evidenceValidationStatus: z.literal("VALID"),
    report: z
      .object({
        caseId: z.string().min(1).max(256),
        candidatePackHash: z.string().min(1).max(128),
        answerSectionId: sectionIdSchema,
        criteria: z.array(criterionResultSchema).length(2),
      })
      .strict(),
  })
  .strict();

const invalidSectionValidationSchema = z
  .object({
    status: z.literal("INVALID"),
    code: criterionFailCodeSchema,
    detail: z.string().min(1).max(2_000),
    structuredOutputStatus: z.enum(["INVALID", "NOT_AVAILABLE"]),
    evidenceValidationStatus: z.enum(["INVALID", "NOT_RUN"]),
  })
  .strict();

export const midzoneBlindSectionValidationSchema = z.discriminatedUnion(
  "status",
  [validSectionValidationSchema, invalidSectionValidationSchema]
);

const evidenceQuoteDiagnosticSchema = z
  .object({
    criterionId: z.string().min(1).max(32),
    validEvidenceContract: z.literal(true),
    nonEmptyExactEvidence: z.boolean(),
    evidenceCodePointLength: z.number().int().min(0).max(4_000),
    answerCodePointLength: z.number().int().positive().max(100_000),
    evidenceToAnswerCharacterRatio: z.number().min(0).max(1),
    warningCodes: z.array(evidenceWarningCodeSchema).max(2),
  })
  .strict();

export const midzoneEvidenceDiagnosticsSchema = z
  .object({
    validEvidenceContractCount: z.number().int().min(0).max(2),
    nonEmptyExactEvidenceCount: z.number().int().min(0).max(2),
    evidenceWarningCount: z.number().int().min(0).max(4),
    quotes: z.array(evidenceQuoteDiagnosticSchema).max(2),
  })
  .strict();

const blindCallSchema = z
  .object({
    opaqueCaseId: opaqueCaseIdSchema,
    answerVersion: z.string().min(1).max(128),
    candidateAnswerSha256: hashSchema,
    sectionId: sectionIdSchema,
    requestedModel: z.literal(MIDZONE_BLIND_REQUESTED_MODEL),
    providerReportedModel: z.string().min(1).max(128).nullable(),
    reasoningEffort: z.literal(MIDZONE_BLIND_REASONING_EFFORT),
    requestCount: z.literal(1),
    providerInvocationCount: z.literal(1),
    retryCount: z.literal(0),
    attemptOrdinal: z.literal(1),
    inputBytes: z
      .number()
      .int()
      .positive()
      .max(MIDZONE_BLIND_MAX_INPUT_BYTES_PER_CALL),
    durationMs: z.number().int().nonnegative().max(3_600_000),
    executionIdentityHash: hashSchema,
    attemptIdentityHash: hashSchema,
    requestBodyHash: hashSchema,
    providerRequestId: z.string().min(1).max(256).optional(),
    validatedReportHash: hashSchema.nullable(),
    validation: midzoneBlindSectionValidationSchema,
    evidenceDiagnostics: midzoneEvidenceDiagnosticsSchema,
  })
  .strict();

export const midzoneBlindResultSchema = z
  .object({
    resultVersion: z.literal(MIDZONE_BLIND_RESULT_VERSION),
    fixtureSetId: z.literal(MIDZONE_BLIND_FIXTURE_SET_ID),
    captureComplete: z.literal(true),
    createdAt: isoTimestampSchema,
    execution: z
      .object({
        requestedModel: z.literal(MIDZONE_BLIND_REQUESTED_MODEL),
        reasoningEffort: z.literal(MIDZONE_BLIND_REASONING_EFFORT),
        plannedProviderInvocationCount: z.literal(
          MIDZONE_BLIND_EXPECTED_CALL_COUNT
        ),
        providerInvocationCount: z.literal(MIDZONE_BLIND_EXPECTED_CALL_COUNT),
        retryCount: z.literal(0),
        fallbackCount: z.literal(0),
        otherExternalRequestCount: z.literal(0),
        allProviderCallsClosed: z.literal(true),
      })
      .strict(),
    calls: z.array(blindCallSchema).length(MIDZONE_BLIND_EXPECTED_CALL_COUNT),
  })
  .strict()
  .superRefine((result, context) => {
    const seenRequestBodyHashes = new Set<string>();
    let aggregateInputBytes = 0;

    result.calls.forEach((call, index) => {
      const planned = MIDZONE_BLIND_CALL_PLAN[index];
      const expectedCriteria = MIDZONE_BLIND_CRITERION_IDS[call.sectionId];
      aggregateInputBytes += call.inputBytes;

      if (
        !planned ||
        call.opaqueCaseId !== planned.opaqueCaseId ||
        call.sectionId !== planned.sectionId
      ) {
        context.addIssue({
          code: "custom",
          path: ["calls", index],
          message: "Blind calls must follow the exact sequential call plan.",
        });
      }
      if (
        call.answerVersion !==
        MIDZONE_BLIND_ANSWER_VERSIONS[call.opaqueCaseId]
      ) {
        context.addIssue({
          code: "custom",
          path: ["calls", index, "answerVersion"],
          message: "Answer version is not authorized for the opaque case.",
        });
      }
      if (
        call.candidateAnswerSha256 !==
        MIDZONE_BLIND_ANSWER_SHA256[call.opaqueCaseId][call.sectionId]
      ) {
        context.addIssue({
          code: "custom",
          path: ["calls", index, "candidateAnswerSha256"],
          message: "Candidate answer hash is cross-wired or unauthorized.",
        });
      }
      if (seenRequestBodyHashes.has(call.requestBodyHash)) {
        context.addIssue({
          code: "custom",
          path: ["calls", index, "requestBodyHash"],
          message: "Each exact call must have a unique request body hash.",
        });
      }
      seenRequestBodyHashes.add(call.requestBodyHash);

      const validation = call.validation;
      const diagnostics = call.evidenceDiagnostics;
      if (validation.status === "INVALID") {
        if (
          call.validatedReportHash !== null ||
          diagnostics.validEvidenceContractCount !== 0 ||
          diagnostics.nonEmptyExactEvidenceCount !== 0 ||
          diagnostics.evidenceWarningCount !== 0 ||
          diagnostics.quotes.length !== 0
        ) {
          context.addIssue({
            code: "custom",
            path: ["calls", index],
            message:
              "Invalid reports cannot claim a validated hash or evidence diagnostics.",
          });
        }
        return;
      }

      if (
        validation.report.answerSectionId !== call.sectionId ||
        call.validatedReportHash === null ||
        call.providerReportedModel !== MIDZONE_BLIND_REQUESTED_MODEL
      ) {
        context.addIssue({
          code: "custom",
          path: ["calls", index, "validation"],
          message:
            "Validated report identity, hash, or exact reported model is invalid.",
        });
      }
      const actualCriterionIds = validation.report.criteria.map(
        (criterion) => criterion.criterionId
      );
      if (
        actualCriterionIds.length !== expectedCriteria.length ||
        expectedCriteria.some(
          (criterionId) =>
            actualCriterionIds.filter((actual) => actual === criterionId)
              .length !== 1
        ) ||
        actualCriterionIds.some(
          (criterionId) =>
            !(expectedCriteria as readonly string[]).includes(criterionId)
        )
      ) {
        context.addIssue({
          code: "custom",
          path: ["calls", index, "validation", "report", "criteria"],
          message: "Validated report criterion coverage is not exact.",
        });
      }
      assertDiagnosticsMatchValidatedReport({
        callIndex: index,
        criteria: validation.report.criteria,
        diagnostics,
        context,
      });
    });

    if (aggregateInputBytes > MIDZONE_BLIND_MAX_AGGREGATE_INPUT_BYTES) {
      context.addIssue({
        code: "custom",
        path: ["calls"],
        message: "Aggregate serialized input byte budget was exceeded.",
      });
    }
  });

export type MidzoneBlindSectionValidation = z.infer<
  typeof midzoneBlindSectionValidationSchema
>;
export type MidzoneEvidenceDiagnostics = z.infer<
  typeof midzoneEvidenceDiagnosticsSchema
>;
export type MidzoneBlindResult = z.infer<typeof midzoneBlindResultSchema>;
export type MidzoneBlindCall = MidzoneBlindResult["calls"][number];

export function parseMidzoneBlindResult(input: unknown): MidzoneBlindResult {
  return midzoneBlindResultSchema.parse(input);
}

export function buildMidzoneEvidenceDiagnostics(input: {
  answer: string;
  validation: MidzoneBlindSectionValidation;
}): MidzoneEvidenceDiagnostics {
  const answerCodePointLength = codePointLength(input.answer);
  if (answerCodePointLength === 0) {
    throw new Error("MIDZONE_EVIDENCE_ANSWER_EMPTY");
  }
  if (input.validation.status === "INVALID") {
    return {
      validEvidenceContractCount: 0,
      nonEmptyExactEvidenceCount: 0,
      evidenceWarningCount: 0,
      quotes: [],
    };
  }

  const evidenceReuseCounts = new Map<string, number>();
  for (const criterion of input.validation.report.criteria) {
    if (criterion.answerEvidence.length > 0) {
      evidenceReuseCounts.set(
        criterion.answerEvidence,
        (evidenceReuseCounts.get(criterion.answerEvidence) ?? 0) + 1
      );
    }
  }

  const quotes = input.validation.report.criteria.map((criterion) => {
    const evidenceCodePointLength = codePointLength(criterion.answerEvidence);
    const evidenceToAnswerCharacterRatio =
      evidenceCodePointLength / answerCodePointLength;
    const warningCodes: Array<
      (typeof MIDZONE_EVIDENCE_WARNING_CODES)[number]
    > = [];
    if (evidenceToAnswerCharacterRatio > 0.6) {
      warningCodes.push("EVIDENCE_OVERBROAD_WARNING");
    }
    if (
      criterion.answerEvidence.length > 0 &&
      (evidenceReuseCounts.get(criterion.answerEvidence) ?? 0) > 1
    ) {
      warningCodes.push("EVIDENCE_REUSED_ACROSS_CRITERIA_WARNING");
    }
    return {
      criterionId: criterion.criterionId,
      validEvidenceContract: true as const,
      nonEmptyExactEvidence: criterion.answerEvidence.length > 0,
      evidenceCodePointLength,
      answerCodePointLength,
      evidenceToAnswerCharacterRatio,
      warningCodes,
    };
  });

  return {
    validEvidenceContractCount: quotes.length,
    nonEmptyExactEvidenceCount: quotes.filter(
      (quote) => quote.nonEmptyExactEvidence
    ).length,
    evidenceWarningCount: quotes.reduce(
      (total, quote) => total + quote.warningCodes.length,
      0
    ),
    quotes,
  };
}

function assertDiagnosticsMatchValidatedReport(input: {
  callIndex: number;
  criteria: Array<z.infer<typeof criterionResultSchema>>;
  diagnostics: MidzoneEvidenceDiagnostics;
  context: z.RefinementCtx;
}): void {
  const { callIndex, criteria, diagnostics, context } = input;
  if (
    diagnostics.validEvidenceContractCount !== criteria.length ||
    diagnostics.quotes.length !== criteria.length ||
    diagnostics.nonEmptyExactEvidenceCount !==
      criteria.filter((criterion) => criterion.answerEvidence.length > 0).length
  ) {
    context.addIssue({
      code: "custom",
      path: ["calls", callIndex, "evidenceDiagnostics"],
      message: "Evidence diagnostic counts do not match the validated report.",
    });
    return;
  }

  let observedWarningCount = 0;
  const answerCodePointLengths = new Set(
    diagnostics.quotes.map((quote) => quote.answerCodePointLength)
  );
  if (answerCodePointLengths.size !== 1) {
    context.addIssue({
      code: "custom",
      path: ["calls", callIndex, "evidenceDiagnostics", "quotes"],
      message: "All criterion diagnostics must use one section answer length.",
    });
  }
  const reusedEvidence = new Set(
    criteria
      .map((criterion) => criterion.answerEvidence)
      .filter(
        (evidence, index, all) =>
          evidence.length > 0 && all.indexOf(evidence) !== index
      )
  );
  for (const criterion of criteria) {
    const quote = diagnostics.quotes.find(
      (item) => item.criterionId === criterion.criterionId
    );
    if (!quote || quote.evidenceCodePointLength !== codePointLength(criterion.answerEvidence)) {
      context.addIssue({
        code: "custom",
        path: ["calls", callIndex, "evidenceDiagnostics", "quotes"],
        message: "Evidence quote diagnostics are missing or have a wrong length.",
      });
      continue;
    }
    if (
      quote.nonEmptyExactEvidence !== (criterion.answerEvidence.length > 0)
    ) {
      context.addIssue({
        code: "custom",
        path: ["calls", callIndex, "evidenceDiagnostics", "quotes"],
        message: "Per-criterion non-empty evidence metadata is inconsistent.",
      });
    }
    const expectedRatio =
      quote.evidenceCodePointLength / quote.answerCodePointLength;
    if (
      Math.abs(quote.evidenceToAnswerCharacterRatio - expectedRatio) >
      Number.EPSILON * 8
    ) {
      context.addIssue({
        code: "custom",
        path: ["calls", callIndex, "evidenceDiagnostics", "quotes"],
        message: "Evidence-to-answer ratio is internally inconsistent.",
      });
    }
    const hasOverbroadWarning = quote.warningCodes.includes(
      "EVIDENCE_OVERBROAD_WARNING"
    );
    const hasReuseWarning = quote.warningCodes.includes(
      "EVIDENCE_REUSED_ACROSS_CRITERIA_WARNING"
    );
    if (hasOverbroadWarning !== (expectedRatio > 0.6)) {
      context.addIssue({
        code: "custom",
        path: ["calls", callIndex, "evidenceDiagnostics", "quotes"],
        message: "Overbroad evidence warning is inconsistent with its ratio.",
      });
    }
    if (
      hasReuseWarning !== reusedEvidence.has(criterion.answerEvidence)
    ) {
      context.addIssue({
        code: "custom",
        path: ["calls", callIndex, "evidenceDiagnostics", "quotes"],
        message: "Cross-criterion evidence reuse warning is inconsistent.",
      });
    }
    if (new Set(quote.warningCodes).size !== quote.warningCodes.length) {
      context.addIssue({
        code: "custom",
        path: ["calls", callIndex, "evidenceDiagnostics", "quotes"],
        message: "Evidence warning codes must be unique.",
      });
    }
    observedWarningCount += quote.warningCodes.length;
  }
  if (observedWarningCount !== diagnostics.evidenceWarningCount) {
    context.addIssue({
      code: "custom",
      path: ["calls", callIndex, "evidenceDiagnostics", "evidenceWarningCount"],
      message: "Evidence warning count is internally inconsistent.",
    });
  }
}

function codePointLength(value: string): number {
  return Array.from(value).length;
}
