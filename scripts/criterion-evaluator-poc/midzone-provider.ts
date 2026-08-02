import { createHash } from "node:crypto";
import { z } from "zod";
import {
  buildCriterionEvaluatorRequest,
  buildExecutionIdentityHash,
  buildProviderSectionEvaluationSource,
  canonicalJson,
  hashCanonical,
  type CriterionEvaluatorProviderSourceInput,
  type CriterionEvaluatorRequest,
  type FixtureAnswer,
  type SectionEvaluationSource,
} from "./contract";
import {
  SHIPDAY_MIDZONE_BLIND_CASES,
  SHIPDAY_MIDZONE_OPAQUE_CASE_IDS,
  type ShipdayMidzoneOpaqueCaseId,
} from "./shipday-midzone-blind-cases";
import { SHIPDAY_WORK_PACK_PROVIDER_CONTEXT } from "./shipday-work-pack-provider-context";

export const SHIPDAY_MIDZONE_SECTION_IDS = ["q1", "q3"] as const;

export type ShipdayMidzoneSectionId =
  (typeof SHIPDAY_MIDZONE_SECTION_IDS)[number];
export type ShipdayMidzoneCallKey =
  `${ShipdayMidzoneOpaqueCaseId}:${ShipdayMidzoneSectionId}`;

export const SHIPDAY_MIDZONE_LIVE_CALL_PLAN = [
  "MZ-7C2A:q1",
  "MZ-7C2A:q3",
  "MZ-1F9D:q1",
  "MZ-1F9D:q3",
  "MZ-8B4E:q1",
  "MZ-8B4E:q3",
  "MZ-3A6F:q1",
  "MZ-3A6F:q3",
] as const satisfies readonly ShipdayMidzoneCallKey[];

export const SHIPDAY_MIDZONE_ACTIVE_ANSWER_VERSIONS = {
  "MZ-7C2A": "shipday-midzone-MZ-7C2A-answer-v1",
  "MZ-1F9D": "shipday-midzone-MZ-1F9D-answer-v1",
  "MZ-8B4E": "shipday-midzone-MZ-8B4E-answer-v1",
  "MZ-3A6F": "shipday-midzone-MZ-3A6F-answer-v1",
} as const satisfies Record<ShipdayMidzoneOpaqueCaseId, string>;

export const SHIPDAY_MIDZONE_CANDIDATE_ANSWER_SHA256 = {
  "MZ-7C2A:q1":
    "391b98e6d20eca547ccc6812e3e719f5e77b3073430548b1402d1cb95aa8d48a",
  "MZ-7C2A:q3":
    "7ff78b173822198bfca3d2322c23d373a4f226cab53b8e0542af4f06eab3688d",
  "MZ-1F9D:q1":
    "6d23453ee70849650df40f7cdcc19e432a525af847f2b43de31b0552d81bb825",
  "MZ-1F9D:q3":
    "56465183727549c0938b8a79d1c99926fea9f2fcf934fbadd69b80ac05bdf2a0",
  "MZ-8B4E:q1":
    "a1e761b727cc7c2bf3e020fef654b825692d8b52888027b57de4283fd5321a93",
  "MZ-8B4E:q3":
    "06108d1c7e5bb46212503e60a202a091e5120e61f4c406d73daba244ff8c7062",
  "MZ-3A6F:q1":
    "e3bea8522fb95db3da3783abe491f4c9b126f784e685591780a2e6a736bd492b",
  "MZ-3A6F:q3":
    "528fb64b0c64c4c408d5d44931a1f2bac159c77cbd2247c017cfde685cc5addb",
} as const satisfies Record<ShipdayMidzoneCallKey, string>;

export const SHIPDAY_MIDZONE_EXACT_ANSWER_SHA256 =
  SHIPDAY_MIDZONE_CANDIDATE_ANSWER_SHA256;

export const SHIPDAY_MIDZONE_PROVIDER_ALLOWED_TOP_LEVEL_FIELDS = [
  "candidatePack",
  "evaluatorPack",
  "answerSectionId",
  "answer",
] as const;

export const SHIPDAY_MIDZONE_PROVIDER_FORBIDDEN_FIELD_NAMES = [
  "profileId",
  "humanLabel",
  "candidateName",
  "seniorityLabel",
  "qualityLabel",
  "expectedOutcome",
  "provisionalOutcome",
  "expectedDisqualifier",
  "oracle",
  "oracleNotes",
  "provisionalReference",
  "goldLabel",
  "sourceType",
  "status",
  "opaqueCaseId",
] as const;

const SHIPDAY_MIDZONE_PROVIDER_FORBIDDEN_EXACT_VALUES = [
  ...SHIPDAY_MIDZONE_OPAQUE_CASE_IDS,
] as const;

const PINNED_CANDIDATE_PACK_CANONICAL = canonicalJson(
  SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack
);
const PINNED_EVALUATOR_PACK_CANONICAL = canonicalJson(
  SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.evaluatorPack
);

const sectionIdSchema = z.enum(SHIPDAY_MIDZONE_SECTION_IDS);
const opaqueCaseIdSchema = z.enum(SHIPDAY_MIDZONE_OPAQUE_CASE_IDS);
const localSelectionSchema = z
  .object({
    opaqueCaseId: opaqueCaseIdSchema,
    answerSectionId: sectionIdSchema,
  })
  .strict();
const providerAnswerSchema = z
  .object({
    answerSectionId: sectionIdSchema,
    value: z.string().min(1),
  })
  .strict();
const providerInputSchema = z
  .object({
    candidatePack: z.unknown(),
    evaluatorPack: z.unknown(),
    answerSectionId: sectionIdSchema,
    answer: providerAnswerSchema,
  })
  .strict();

export type ShipdayMidzoneProviderInput = {
  candidatePack: CriterionEvaluatorProviderSourceInput["candidatePack"];
  evaluatorPack: CriterionEvaluatorProviderSourceInput["evaluatorPack"];
  answerSectionId: ShipdayMidzoneSectionId;
  answer: FixtureAnswer & { answerSectionId: ShipdayMidzoneSectionId };
};

export type PreparedShipdayMidzoneProviderCall = {
  callKey: ShipdayMidzoneCallKey;
  opaqueCaseId: ShipdayMidzoneOpaqueCaseId;
  answerSectionId: ShipdayMidzoneSectionId;
  answerVersion: string;
  candidateAnswerSha256: string;
  source: SectionEvaluationSource;
  request: CriterionEvaluatorRequest;
  requestBodySha256: string;
  requestBodyBytes: number;
  executionIdentityHash: string;
};

export class ShipdayMidzoneProviderPreparationError extends Error {
  constructor(
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "ShipdayMidzoneProviderPreparationError";
  }
}

export function assertShipdayMidzoneBlindCaseSet(): void {
  if (SHIPDAY_MIDZONE_BLIND_CASES.length !== 4) {
    fail("BLIND_CASE_COUNT_INVALID", "Exactly four blind cases are required.");
  }

  const caseIds = SHIPDAY_MIDZONE_BLIND_CASES.map(
    (blindCase) => blindCase.opaqueCaseId
  );
  if (
    new Set(caseIds).size !== SHIPDAY_MIDZONE_OPAQUE_CASE_IDS.length ||
    SHIPDAY_MIDZONE_OPAQUE_CASE_IDS.some((caseId) => !caseIds.includes(caseId))
  ) {
    fail(
      "BLIND_CASE_ID_COVERAGE_INVALID",
      "Opaque blind-case identities must be unique and complete."
    );
  }

  const answerVersions = SHIPDAY_MIDZONE_BLIND_CASES.map(
    (blindCase) => blindCase.answerVersion
  );
  if (new Set(answerVersions).size !== answerVersions.length) {
    fail(
      "BLIND_ANSWER_VERSION_NOT_UNIQUE",
      "Every blind case must have one unique active answer version."
    );
  }

  for (const blindCase of SHIPDAY_MIDZONE_BLIND_CASES) {
    if (
      blindCase.answerVersion !==
      SHIPDAY_MIDZONE_ACTIVE_ANSWER_VERSIONS[blindCase.opaqueCaseId]
    ) {
      fail(
        "BLIND_ANSWER_VERSION_MISMATCH",
        `Unexpected active answer version for ${blindCase.opaqueCaseId}.`
      );
    }
    if (
      blindCase.selectedSectionIds.length !== 2 ||
      blindCase.selectedSectionIds[0] !== "q1" ||
      blindCase.selectedSectionIds[1] !== "q3"
    ) {
      fail(
        "BLIND_SECTION_COVERAGE_INVALID",
        `Blind section coverage is invalid for ${blindCase.opaqueCaseId}.`
      );
    }
    if (
      blindCase.answers.length !== 2 ||
      blindCase.answers[0].answerSectionId !== "q1" ||
      blindCase.answers[1].answerSectionId !== "q3"
    ) {
      fail(
        "BLIND_ANSWER_COVERAGE_INVALID",
        `Blind answer coverage is invalid for ${blindCase.opaqueCaseId}.`
      );
    }
    for (const answer of blindCase.answers) {
      const callKey = `${blindCase.opaqueCaseId}:${answer.answerSectionId}` as
        ShipdayMidzoneCallKey;
      if (
        sha256Utf8(answer.value) !==
        SHIPDAY_MIDZONE_CANDIDATE_ANSWER_SHA256[callKey]
      ) {
        fail(
          "BLIND_ANSWER_HASH_MISMATCH",
          `Exact candidate answer hash mismatch for ${callKey}.`
        );
      }
    }
  }
}

export function assertShipdayMidzoneProviderInputAllowed(
  rawInput: unknown
): asserts rawInput is ShipdayMidzoneProviderInput {
  assertJsonObjectGraphAndForbiddenKeys(rawInput, "providerInput");
  const parsed = providerInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    fail(
      "PROVIDER_INPUT_ALLOWLIST_VIOLATION",
      "Provider input contains missing, invalid, or non-allowlisted fields."
    );
  }

  const input = parsed.data;
  if (
    canonicalJson(input.candidatePack) !== PINNED_CANDIDATE_PACK_CANONICAL ||
    canonicalJson(input.evaluatorPack) !== PINNED_EVALUATOR_PACK_CANONICAL
  ) {
    fail(
      "PROVIDER_CONTEXT_NOT_PINNED",
      "Provider context did not exactly match the pinned Shipday work pack."
    );
  }
  if (input.answer.answerSectionId !== input.answerSectionId) {
    fail(
      "PROVIDER_ANSWER_SECTION_MISMATCH",
      "Candidate answer and requested section identities differ."
    );
  }

  const candidateAnswerSha256 = sha256Utf8(input.answer.value);
  const authorized = SHIPDAY_MIDZONE_LIVE_CALL_PLAN.some(
    (callKey) =>
      callKey.endsWith(`:${input.answerSectionId}`) &&
      SHIPDAY_MIDZONE_CANDIDATE_ANSWER_SHA256[callKey] ===
        candidateAnswerSha256
  );
  if (!authorized) {
    fail(
      "PROVIDER_ANSWER_NOT_AUTHORIZED",
      "Candidate answer did not match an exact authorized blind answer."
    );
  }
  assertShipdayMidzoneForbiddenValueLeakFree(input);
}

export function buildShipdayMidzoneProviderSource(
  rawInput: unknown
): SectionEvaluationSource {
  assertShipdayMidzoneProviderInputAllowed(rawInput);
  const source = buildProviderSectionEvaluationSource(rawInput);
  assertJsonObjectGraphAndForbiddenKeys(source, "providerSource");
  assertShipdayMidzoneForbiddenValueLeakFree(source);
  return source;
}

export function buildShipdayMidzoneProviderRequest(
  rawInput: unknown
): CriterionEvaluatorRequest {
  const request = buildCriterionEvaluatorRequest(
    buildShipdayMidzoneProviderSource(rawInput)
  );
  assertShipdayMidzoneRequestBlind(request);
  return request;
}

export function assertShipdayMidzoneRequestBlind(
  request: CriterionEvaluatorRequest
): void {
  assertJsonObjectGraphAndForbiddenKeys(request.body, "requestBody");
  assertShipdayMidzoneForbiddenValueLeakFree(request.body);
}

export function assertShipdayMidzoneForbiddenValueLeakFree(
  value: unknown
): void {
  const serialized = canonicalJson(value);
  for (const forbiddenValue of SHIPDAY_MIDZONE_PROVIDER_FORBIDDEN_EXACT_VALUES) {
    if (serialized.includes(forbiddenValue)) {
      fail(
        "PROVIDER_FORBIDDEN_VALUE_LEAK",
        "Provider-bound data contains a forbidden blinded value."
      );
    }
  }
}

export function prepareShipdayMidzoneProviderCall(
  rawSelection: unknown
): PreparedShipdayMidzoneProviderCall {
  const selection = localSelectionSchema.safeParse(rawSelection);
  if (!selection.success) {
    fail(
      "LOCAL_CALL_SELECTION_INVALID",
      "Local mid-zone selection must contain only opaqueCaseId and answerSectionId."
    );
  }

  const { opaqueCaseId, answerSectionId } = selection.data;
  const matchingCases = SHIPDAY_MIDZONE_BLIND_CASES.filter(
    (blindCase) => blindCase.opaqueCaseId === opaqueCaseId
  );
  if (matchingCases.length !== 1) {
    fail(
      "LOCAL_BLIND_CASE_NOT_UNIQUE",
      "The local opaque ID did not resolve to exactly one blind case."
    );
  }
  const blindCase = matchingCases[0];
  const matchingAnswers = blindCase.answers.filter(
    (answer) => answer.answerSectionId === answerSectionId
  );
  if (matchingAnswers.length !== 1) {
    fail(
      "LOCAL_BLIND_ANSWER_NOT_UNIQUE",
      "The local section did not resolve to exactly one candidate answer."
    );
  }

  const answer = matchingAnswers[0];
  const callKey = `${opaqueCaseId}:${answerSectionId}` as ShipdayMidzoneCallKey;
  const candidateAnswerSha256 = sha256Utf8(answer.value);
  if (
    candidateAnswerSha256 !==
    SHIPDAY_MIDZONE_CANDIDATE_ANSWER_SHA256[callKey]
  ) {
    fail(
      "BLIND_ANSWER_HASH_MISMATCH",
      `Exact candidate answer hash mismatch for ${callKey}.`
    );
  }

  const providerInput: ShipdayMidzoneProviderInput = {
    candidatePack: parsePinnedJson(PINNED_CANDIDATE_PACK_CANONICAL),
    evaluatorPack: parsePinnedJson(PINNED_EVALUATOR_PACK_CANONICAL),
    answerSectionId,
    answer: {
      answerSectionId,
      value: answer.value,
    },
  };
  const source = buildShipdayMidzoneProviderSource(providerInput);
  const request = buildCriterionEvaluatorRequest(source);
  assertShipdayMidzoneRequestBlind(request);

  return {
    callKey,
    opaqueCaseId,
    answerSectionId,
    answerVersion: blindCase.answerVersion,
    candidateAnswerSha256,
    source,
    request,
    requestBodySha256: hashCanonical(request.body),
    requestBodyBytes: Buffer.byteLength(JSON.stringify(request.body), "utf8"),
    executionIdentityHash: buildExecutionIdentityHash(request),
  };
}

function assertJsonObjectGraphAndForbiddenKeys(
  value: unknown,
  rootPath: string
): void {
  const forbiddenKeys = new Set<string>(
    SHIPDAY_MIDZONE_PROVIDER_FORBIDDEN_FIELD_NAMES
  );
  const activeAncestors = new Set<object>();

  const visit = (item: unknown, path: string): void => {
    if (
      item === null ||
      typeof item === "string" ||
      typeof item === "boolean" ||
      (typeof item === "number" && Number.isFinite(item))
    ) {
      return;
    }
    if (Array.isArray(item)) {
      if (activeAncestors.has(item)) {
        fail("PROVIDER_INPUT_NOT_JSON", `Cyclic value at ${path}.`);
      }
      activeAncestors.add(item);
      item.forEach((entry, index) => visit(entry, `${path}[${index}]`));
      activeAncestors.delete(item);
      return;
    }
    if (!item || typeof item !== "object") {
      fail("PROVIDER_INPUT_NOT_JSON", `Non-JSON value at ${path}.`);
    }
    const prototype = Object.getPrototypeOf(item);
    if (prototype !== Object.prototype && prototype !== null) {
      fail("PROVIDER_INPUT_NOT_PLAIN", `Non-plain object at ${path}.`);
    }
    if (activeAncestors.has(item)) {
      fail("PROVIDER_INPUT_NOT_JSON", `Cyclic value at ${path}.`);
    }
    activeAncestors.add(item);
    for (const [key, entry] of Object.entries(item)) {
      if (forbiddenKeys.has(key)) {
        fail(
          "PROVIDER_FORBIDDEN_FIELD",
          `Forbidden provider field at ${path}.${key}.`
        );
      }
      visit(entry, `${path}.${key}`);
    }
    activeAncestors.delete(item);
  };

  visit(value, rootPath);
}

function parsePinnedJson<T>(serialized: string): T {
  return JSON.parse(serialized) as T;
}

function sha256Utf8(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function fail(code: string, message: string): never {
  throw new ShipdayMidzoneProviderPreparationError(code, message);
}

assertShipdayMidzoneBlindCaseSet();

export const SHIPDAY_MIDZONE_PREPARED_CALLS =
  SHIPDAY_MIDZONE_LIVE_CALL_PLAN.map((callKey) => {
    const separatorIndex = callKey.lastIndexOf(":");
    return prepareShipdayMidzoneProviderCall({
      opaqueCaseId: callKey.slice(0, separatorIndex),
      answerSectionId: callKey.slice(separatorIndex + 1),
    });
  }) as readonly PreparedShipdayMidzoneProviderCall[];

if (
  new Set(
    SHIPDAY_MIDZONE_PREPARED_CALLS.map((call) => call.requestBodySha256)
  ).size !== SHIPDAY_MIDZONE_LIVE_CALL_PLAN.length
) {
  fail(
    "AUTHORIZED_REQUEST_BODY_HASH_NOT_UNIQUE",
    "Every exact blind case/section request body must be unique."
  );
}

export const SHIPDAY_MIDZONE_AUTHORIZED_REQUEST_BODY_SHA256 =
  Object.freeze(
    Object.fromEntries(
      SHIPDAY_MIDZONE_PREPARED_CALLS.map((call) => [
        call.callKey,
        call.requestBodySha256,
      ])
    ) as Record<ShipdayMidzoneCallKey, string>
  );

export const SHIPDAY_MIDZONE_REQUEST_PLAN = Object.freeze(
  SHIPDAY_MIDZONE_PREPARED_CALLS.map((call) => ({
    callKey: call.callKey,
    opaqueCaseId: call.opaqueCaseId,
    answerSectionId: call.answerSectionId,
    candidateAnswerSha256: call.candidateAnswerSha256,
    requestBodySha256: call.requestBodySha256,
    requestBodyBytes: call.requestBodyBytes,
    executionIdentityHash: call.executionIdentityHash,
  }))
);
