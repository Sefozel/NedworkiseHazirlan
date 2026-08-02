import { z } from "zod";

import {
  buildConstrainedEvaluatorRepairChoices,
  type ConcreteLogicalEvidenceChoice,
} from "./logical-evidence-identifier-contract";

export const WORK_PACK_REPAIR_PATCH_VERSION =
  "work-pack-repair-patch-v1" as const;

export type WorkPackEvidenceRef = Readonly<{
  artifactId: string;
  fieldId: string;
}>;

export type WorkPackRepairPatchCriterion = Readonly<{
  id: string;
  evidenceRefs: readonly WorkPackEvidenceRef[];
}>;

export type WorkPackRepairPatchQuestion = Readonly<{
  id: string;
  rubricCriteria: readonly WorkPackRepairPatchCriterion[];
}>;

export type WorkPackRepairPatchExpectedFinding = Readonly<{
  id: string;
  requiredEvidenceRefs: readonly WorkPackEvidenceRef[];
}>;

/**
 * Minimum structural surface required by the issue-owned merger. Everything
 * outside these two reference collections remains source-owned by design.
 */
export type WorkPackRepairPatchable = Readonly<{
  questions: readonly WorkPackRepairPatchQuestion[];
  expectedFindings: readonly WorkPackRepairPatchExpectedFinding[];
}>;

export type IssuedEvaluatorEvidenceReplacementInput = Readonly<{
  questionId: string;
  criterionId: string;
  oldRef: WorkPackEvidenceRef;
  oldRefKey?: string;
  allowedReplacementChoices: readonly ConcreteLogicalEvidenceChoice[];
}>;

export type IssuedExpectedFindingEvidenceReplacementInput = Readonly<{
  expectedFindingId: string;
  oldRef: WorkPackEvidenceRef;
  oldRefKey?: string;
  allowedReplacementChoices: readonly ConcreteLogicalEvidenceChoice[];
}>;

type IssuedReplacementBase = Readonly<{
  oldRef: WorkPackEvidenceRef;
  oldRefKey: string;
  allowedReplacementChoices: readonly ConcreteLogicalEvidenceChoice[];
  allowedReplacementRefKeys: readonly string[];
}>;

export type IssuedEvaluatorEvidenceReplacement = IssuedReplacementBase &
  Readonly<{
    questionId: string;
    criterionId: string;
  }>;

export type IssuedExpectedFindingEvidenceReplacement = IssuedReplacementBase &
  Readonly<{
    expectedFindingId: string;
  }>;

export type WorkPackRepairPatchIssuedContract = Readonly<{
  version: typeof WORK_PACK_REPAIR_PATCH_VERSION;
  evaluatorEvidenceReplacements: readonly IssuedEvaluatorEvidenceReplacement[];
  expectedFindingEvidenceReplacements: readonly IssuedExpectedFindingEvidenceReplacement[];
}>;

export type EvaluatorEvidenceReplacementPatch = Readonly<{
  questionId: string;
  criterionId: string;
  oldRefKey: string;
  replacementRefKeys: readonly string[];
}>;

export type ExpectedFindingEvidenceReplacementPatch = Readonly<{
  expectedFindingId: string;
  oldRefKey: string;
  replacementRefKeys: readonly string[];
}>;

export type WorkPackRepairPatch = Readonly<{
  version: typeof WORK_PACK_REPAIR_PATCH_VERSION;
  evaluatorEvidenceReplacements: readonly EvaluatorEvidenceReplacementPatch[];
  expectedFindingEvidenceReplacements: readonly ExpectedFindingEvidenceReplacementPatch[];
}>;

const normalizedIdentifierSchema = z
  .string()
  .min(1)
  .max(512)
  .refine((value) => value === value.trim(), {
    message: "Repair patch identifiers must already be normalized.",
  });

const evaluatorEvidenceReplacementPatchSchema = z
  .object({
    questionId: normalizedIdentifierSchema,
    criterionId: normalizedIdentifierSchema,
    oldRefKey: normalizedIdentifierSchema,
    replacementRefKeys: z.array(normalizedIdentifierSchema).min(1).max(32),
  })
  .strict();

const expectedFindingEvidenceReplacementPatchSchema = z
  .object({
    expectedFindingId: normalizedIdentifierSchema,
    oldRefKey: normalizedIdentifierSchema,
    replacementRefKeys: z.array(normalizedIdentifierSchema).min(1).max(32),
  })
  .strict();

export const workPackRepairPatchSchema = z
  .object({
    version: z.literal(WORK_PACK_REPAIR_PATCH_VERSION),
    evaluatorEvidenceReplacements: z
      .array(evaluatorEvidenceReplacementPatchSchema)
      .max(64),
    expectedFindingEvidenceReplacements: z
      .array(expectedFindingEvidenceReplacementPatchSchema)
      .max(64),
  })
  .strict();

export type WorkPackRepairPatchRejectReason =
  | "schema_invalid"
  | "issued_contract_invalid"
  | "issued_target_missing"
  | "issued_target_ambiguous"
  | "issued_replacement_missing"
  | "duplicate_patch_target"
  | "patch_target_not_issued"
  | "replacement_not_allowed"
  | "old_reference_not_found"
  | "old_reference_ambiguous";

export type WorkPackRepairPatchNoProgressReason =
  | "old_reference_retained"
  | "evidence_references_unchanged"
  | "target_issue_retained"
  | "issue_set_not_reduced"
  | "new_equal_or_greater_issue"
  | "no_original_issue_resolved"
  | "introduced_hard_blocker";

export type WorkPackRepairPatchValidationResult =
  | {
      ok: true;
      patch: WorkPackRepairPatch;
    }
  | {
      ok: false;
      code: "REPAIR_PATCH_REFERENCE_NOT_ALLOWED";
      reason: WorkPackRepairPatchRejectReason;
      safeMessage: string;
    };

export type WorkPackRepairPatchApplyResult<T extends WorkPackRepairPatchable> =
  | {
      ok: true;
      workPack: T;
      patch: WorkPackRepairPatch;
      appliedReplacementCount: number;
      changedReferenceOwnerCount: number;
    }
  | {
      ok: false;
      code:
        | "REPAIR_PATCH_REFERENCE_NOT_ALLOWED"
        | "REPAIR_PATCH_NO_PROGRESS";
      reason:
        | WorkPackRepairPatchRejectReason
        | WorkPackRepairPatchNoProgressReason;
      safeMessage: string;
      workPack: T;
    };

function normalizedContractIdentifier(value: string, label: string) {
  if (!value || value !== value.trim() || value.length > 512) {
    throw new Error(`Invalid issued repair contract ${label}.`);
  }
  return value;
}

export function buildWorkPackEvidenceRefKey(ref: WorkPackEvidenceRef) {
  return `${ref.artifactId}:${ref.fieldId}`;
}

function evidenceRefIdentity(ref: WorkPackEvidenceRef) {
  return JSON.stringify([ref.artifactId, ref.fieldId]);
}

function sameEvidenceRef(left: WorkPackEvidenceRef, right: WorkPackEvidenceRef) {
  return left.artifactId === right.artifactId && left.fieldId === right.fieldId;
}

function freezeEvidenceRef(ref: WorkPackEvidenceRef): WorkPackEvidenceRef {
  return Object.freeze({ artifactId: ref.artifactId, fieldId: ref.fieldId });
}

function issueAllowedChoices(
  choices: readonly ConcreteLogicalEvidenceChoice[]
) {
  const allowedReplacementRefKeys = buildConstrainedEvaluatorRepairChoices({
    concreteChoices: choices,
  });
  if (allowedReplacementRefKeys.length === 0) {
    throw new Error(
      "Issued repair contract must contain at least one concrete replacement."
    );
  }

  const choicesByKey = new Map<string, ConcreteLogicalEvidenceChoice>();
  for (const choice of choices) {
    normalizedContractIdentifier(choice.artifactId, "choice artifact ID");
    normalizedContractIdentifier(choice.fieldId, "choice field ID");
    normalizedContractIdentifier(choice.refKey, "choice reference key");
    if (choice.refKey !== buildWorkPackEvidenceRefKey(choice)) {
      throw new Error("Issued repair choice refKey does not match its evidence ref.");
    }
    const existing = choicesByKey.get(choice.refKey);
    if (
      existing &&
      (existing.artifactId !== choice.artifactId ||
        existing.fieldId !== choice.fieldId)
    ) {
      throw new Error("Issued repair choice refKey is ambiguous.");
    }
    if (!existing) {
      choicesByKey.set(
        choice.refKey,
        Object.freeze({
          artifactId: choice.artifactId,
          artifactType: choice.artifactType,
          fieldId: choice.fieldId,
          refKey: choice.refKey,
          semanticType: choice.semanticType,
          sourcePaths: Object.freeze([...choice.sourcePaths]),
        })
      );
    }
  }

  const allowedReplacementChoices = allowedReplacementRefKeys.map((refKey) => {
    const choice = choicesByKey.get(refKey);
    if (!choice) {
      throw new Error("Issued concrete repair choice is unavailable.");
    }
    return choice;
  });
  return {
    allowedReplacementChoices: Object.freeze(allowedReplacementChoices),
    allowedReplacementRefKeys: Object.freeze([...allowedReplacementRefKeys]),
  };
}

function issueReplacementBase(input: {
  oldRef: WorkPackEvidenceRef;
  oldRefKey?: string;
  allowedReplacementChoices: readonly ConcreteLogicalEvidenceChoice[];
}): IssuedReplacementBase {
  const oldRef = freezeEvidenceRef(input.oldRef);
  normalizedContractIdentifier(oldRef.artifactId, "old artifact ID");
  normalizedContractIdentifier(oldRef.fieldId, "old field ID");
  const canonicalOldRefKey = buildWorkPackEvidenceRefKey(oldRef);
  const oldRefKey = normalizedContractIdentifier(
    input.oldRefKey ?? canonicalOldRefKey,
    "old reference key"
  );
  if (oldRefKey !== canonicalOldRefKey) {
    throw new Error("Issued oldRefKey does not match its evidence ref.");
  }
  return Object.freeze({
    oldRef,
    oldRefKey,
    ...issueAllowedChoices(input.allowedReplacementChoices),
  });
}

function evaluatorIssuedIdentity(input: {
  questionId: string;
  criterionId: string;
  oldRefKey: string;
}) {
  return JSON.stringify([
    "question_criterion",
    input.questionId,
    input.criterionId,
    input.oldRefKey,
  ]);
}

function expectedFindingIssuedIdentity(input: {
  expectedFindingId: string;
  oldRefKey: string;
}) {
  return JSON.stringify([
    "expected_finding",
    input.expectedFindingId,
    input.oldRefKey,
  ]);
}

export function buildWorkPackRepairPatchIssuedContract(input: {
  evaluatorEvidenceReplacements?: readonly IssuedEvaluatorEvidenceReplacementInput[];
  expectedFindingEvidenceReplacements?: readonly IssuedExpectedFindingEvidenceReplacementInput[];
}): WorkPackRepairPatchIssuedContract {
  const evaluatorEvidenceReplacements = (
    input.evaluatorEvidenceReplacements ?? []
  ).map((replacement) =>
    Object.freeze({
      questionId: normalizedContractIdentifier(
        replacement.questionId,
        "question ID"
      ),
      criterionId: normalizedContractIdentifier(
        replacement.criterionId,
        "criterion ID"
      ),
      ...issueReplacementBase(replacement),
    })
  );
  const expectedFindingEvidenceReplacements = (
    input.expectedFindingEvidenceReplacements ?? []
  ).map((replacement) =>
    Object.freeze({
      expectedFindingId: normalizedContractIdentifier(
        replacement.expectedFindingId,
        "expected finding ID"
      ),
      ...issueReplacementBase(replacement),
    })
  );

  const issuedIdentities = [
    ...evaluatorEvidenceReplacements.map(evaluatorIssuedIdentity),
    ...expectedFindingEvidenceReplacements.map(expectedFindingIssuedIdentity),
  ];
  if (new Set(issuedIdentities).size !== issuedIdentities.length) {
    throw new Error("Issued repair contract contains a duplicate target.");
  }

  return Object.freeze({
    version: WORK_PACK_REPAIR_PATCH_VERSION,
    evaluatorEvidenceReplacements: Object.freeze(
      evaluatorEvidenceReplacements
    ),
    expectedFindingEvidenceReplacements: Object.freeze(
      expectedFindingEvidenceReplacements
    ),
  });
}

type JsonSchema = Readonly<Record<string, unknown>>;

function replacementKeysJsonSchema(values: readonly string[]): JsonSchema {
  return {
    type: "array",
    minItems: 1,
    maxItems: values.length,
    items: { type: "string", enum: [...values] },
  };
}

function emptyRepairArrayJsonSchema(): JsonSchema {
  return {
    type: "array",
    minItems: 0,
    maxItems: 0,
    items: {
      type: "object",
      additionalProperties: false,
      required: [],
      properties: {},
    },
  };
}

function issuedArrayJsonSchema(
  itemSchemas: readonly JsonSchema[]
): JsonSchema {
  if (itemSchemas.length === 0) return emptyRepairArrayJsonSchema();
  return {
    type: "array",
    minItems: itemSchemas.length,
    maxItems: itemSchemas.length,
    items:
      itemSchemas.length === 1
        ? itemSchemas[0]
        : {
            anyOf: [...itemSchemas],
          },
  };
}

/**
 * Dynamic strict response schema. Each affected owner/old-ref tuple receives
 * its own alternative, and replacement values are limited to its server-built
 * concrete enum. Server validation below remains authoritative.
 */
export function buildWorkPackRepairPatchJsonSchema(
  contract: WorkPackRepairPatchIssuedContract
): JsonSchema {
  const evaluatorItems = contract.evaluatorEvidenceReplacements.map(
    (replacement) => ({
      type: "object",
      additionalProperties: false,
      required: [
        "questionId",
        "criterionId",
        "oldRefKey",
        "replacementRefKeys",
      ],
      properties: {
        questionId: { type: "string", enum: [replacement.questionId] },
        criterionId: { type: "string", enum: [replacement.criterionId] },
        oldRefKey: { type: "string", enum: [replacement.oldRefKey] },
        replacementRefKeys: replacementKeysJsonSchema(
          replacement.allowedReplacementRefKeys
        ),
      },
    })
  );
  const expectedFindingItems =
    contract.expectedFindingEvidenceReplacements.map((replacement) => ({
      type: "object",
      additionalProperties: false,
      required: [
        "expectedFindingId",
        "oldRefKey",
        "replacementRefKeys",
      ],
      properties: {
        expectedFindingId: {
          type: "string",
          enum: [replacement.expectedFindingId],
        },
        oldRefKey: { type: "string", enum: [replacement.oldRefKey] },
        replacementRefKeys: replacementKeysJsonSchema(
          replacement.allowedReplacementRefKeys
        ),
      },
    }));

  return Object.freeze({
    type: "object",
    additionalProperties: false,
    required: [
      "version",
      "evaluatorEvidenceReplacements",
      "expectedFindingEvidenceReplacements",
    ],
    properties: {
      version: {
        type: "string",
        enum: [WORK_PACK_REPAIR_PATCH_VERSION],
      },
      evaluatorEvidenceReplacements: issuedArrayJsonSchema(evaluatorItems),
      expectedFindingEvidenceReplacements:
        issuedArrayJsonSchema(expectedFindingItems),
    },
  });
}

function rejectedValidation(
  reason: WorkPackRepairPatchRejectReason,
  safeMessage: string
): WorkPackRepairPatchValidationResult {
  return {
    ok: false,
    code: "REPAIR_PATCH_REFERENCE_NOT_ALLOWED",
    reason,
    safeMessage,
  };
}

function canonicalReplacementKeys(input: {
  requested: readonly string[];
  allowed: readonly string[];
}) {
  const requested = new Set(input.requested);
  if (input.requested.some((refKey) => !input.allowed.includes(refKey))) {
    return null;
  }
  return input.allowed.filter((refKey) => requested.has(refKey));
}

/** Parses provider data and re-validates every tuple against the issued contract. */
export function validateWorkPackRepairPatch(
  value: unknown,
  contract: WorkPackRepairPatchIssuedContract
): WorkPackRepairPatchValidationResult {
  if (contract.version !== WORK_PACK_REPAIR_PATCH_VERSION) {
    return rejectedValidation(
      "issued_contract_invalid",
      "Repair patch contract version is invalid."
    );
  }
  const parsed = workPackRepairPatchSchema.safeParse(value);
  if (!parsed.success) {
    return rejectedValidation(
      "schema_invalid",
      "Repair patch response does not match the strict patch schema."
    );
  }

  const evaluatorByIdentity = new Map(
    parsed.data.evaluatorEvidenceReplacements.map((replacement) => [
      evaluatorIssuedIdentity(replacement),
      replacement,
    ])
  );
  const findingByIdentity = new Map(
    parsed.data.expectedFindingEvidenceReplacements.map((replacement) => [
      expectedFindingIssuedIdentity(replacement),
      replacement,
    ])
  );
  if (
    evaluatorByIdentity.size !==
      parsed.data.evaluatorEvidenceReplacements.length ||
    findingByIdentity.size !==
      parsed.data.expectedFindingEvidenceReplacements.length
  ) {
    return rejectedValidation(
      "duplicate_patch_target",
      "Repair patch contains a duplicate target."
    );
  }

  const issuedEvaluatorIdentities = new Set(
    contract.evaluatorEvidenceReplacements.map(evaluatorIssuedIdentity)
  );
  const issuedFindingIdentities = new Set(
    contract.expectedFindingEvidenceReplacements.map(
      expectedFindingIssuedIdentity
    )
  );
  if (
    parsed.data.evaluatorEvidenceReplacements.some(
      (replacement) =>
        !issuedEvaluatorIdentities.has(evaluatorIssuedIdentity(replacement))
    ) ||
    parsed.data.expectedFindingEvidenceReplacements.some(
      (replacement) =>
        !issuedFindingIdentities.has(expectedFindingIssuedIdentity(replacement))
    )
  ) {
    return rejectedValidation(
      "patch_target_not_issued",
      "Repair patch targets an unissued evidence reference."
    );
  }
  if (
    evaluatorByIdentity.size !== contract.evaluatorEvidenceReplacements.length ||
    findingByIdentity.size !==
      contract.expectedFindingEvidenceReplacements.length
  ) {
    return rejectedValidation(
      "issued_replacement_missing",
      "Repair patch does not resolve every issued evidence reference."
    );
  }

  const evaluatorEvidenceReplacements: EvaluatorEvidenceReplacementPatch[] = [];
  for (const issued of contract.evaluatorEvidenceReplacements) {
    const replacement = evaluatorByIdentity.get(evaluatorIssuedIdentity(issued));
    if (!replacement) {
      return rejectedValidation(
        "issued_replacement_missing",
        "Repair patch does not resolve every issued evaluator reference."
      );
    }
    const replacementRefKeys = canonicalReplacementKeys({
      requested: replacement.replacementRefKeys,
      allowed: issued.allowedReplacementRefKeys,
    });
    if (!replacementRefKeys?.length) {
      return rejectedValidation(
        "replacement_not_allowed",
        "Repair patch contains an unissued evaluator replacement."
      );
    }
    evaluatorEvidenceReplacements.push(
      Object.freeze({
        questionId: issued.questionId,
        criterionId: issued.criterionId,
        oldRefKey: issued.oldRefKey,
        replacementRefKeys: Object.freeze(replacementRefKeys),
      })
    );
  }

  const expectedFindingEvidenceReplacements: ExpectedFindingEvidenceReplacementPatch[] =
    [];
  for (const issued of contract.expectedFindingEvidenceReplacements) {
    const replacement = findingByIdentity.get(expectedFindingIssuedIdentity(issued));
    if (!replacement) {
      return rejectedValidation(
        "issued_replacement_missing",
        "Repair patch does not resolve every issued expected-finding reference."
      );
    }
    const replacementRefKeys = canonicalReplacementKeys({
      requested: replacement.replacementRefKeys,
      allowed: issued.allowedReplacementRefKeys,
    });
    if (!replacementRefKeys?.length) {
      return rejectedValidation(
        "replacement_not_allowed",
        "Repair patch contains an unissued expected-finding replacement."
      );
    }
    expectedFindingEvidenceReplacements.push(
      Object.freeze({
        expectedFindingId: issued.expectedFindingId,
        oldRefKey: issued.oldRefKey,
        replacementRefKeys: Object.freeze(replacementRefKeys),
      })
    );
  }

  return {
    ok: true,
    patch: Object.freeze({
      version: WORK_PACK_REPAIR_PATCH_VERSION,
      evaluatorEvidenceReplacements: Object.freeze(
        evaluatorEvidenceReplacements
      ),
      expectedFindingEvidenceReplacements: Object.freeze(
        expectedFindingEvidenceReplacements
      ),
    }),
  };
}

type ResolvedOwnerReplacement = Readonly<{
  oldRef: WorkPackEvidenceRef;
  replacementRefs: readonly WorkPackEvidenceRef[];
}>;

function replacementRefsForKeys(
  issued: IssuedReplacementBase,
  refKeys: readonly string[]
) {
  const choicesByKey = new Map(
    issued.allowedReplacementChoices.map((choice) => [choice.refKey, choice])
  );
  return refKeys.map((refKey) => {
    const choice = choicesByKey.get(refKey);
    if (!choice) {
      throw new Error("Validated repair replacement choice is unavailable.");
    }
    return freezeEvidenceRef(choice);
  });
}

function replaceOwnedEvidenceRefs(
  sourceRefs: readonly WorkPackEvidenceRef[],
  replacements: readonly ResolvedOwnerReplacement[]
) {
  const replacementBySourceIndex = new Map<number, ResolvedOwnerReplacement>();
  for (const replacement of replacements) {
    const matchingIndexes = sourceRefs.flatMap((ref, index) =>
      sameEvidenceRef(ref, replacement.oldRef) ? [index] : []
    );
    if (matchingIndexes.length === 0) {
      return { ok: false as const, reason: "old_reference_not_found" as const };
    }
    if (matchingIndexes.length !== 1) {
      return { ok: false as const, reason: "old_reference_ambiguous" as const };
    }
    const index = matchingIndexes[0];
    if (replacementBySourceIndex.has(index)) {
      return { ok: false as const, reason: "old_reference_ambiguous" as const };
    }
    replacementBySourceIndex.set(index, replacement);
  }

  const seen = new Set<string>();
  const evidenceRefs: WorkPackEvidenceRef[] = [];
  for (const [index, sourceRef] of sourceRefs.entries()) {
    const replacement = replacementBySourceIndex.get(index);
    const candidates = replacement?.replacementRefs ?? [sourceRef];
    for (const candidate of candidates) {
      const identity = evidenceRefIdentity(candidate);
      if (seen.has(identity)) continue;
      seen.add(identity);
      evidenceRefs.push(freezeEvidenceRef(candidate));
    }
  }
  if (
    replacements.some((replacement) =>
      evidenceRefs.some((ref) => sameEvidenceRef(ref, replacement.oldRef))
    )
  ) {
    return { ok: false as const, reason: "old_reference_retained" as const };
  }
  const changed =
    evidenceRefs.length !== sourceRefs.length ||
    evidenceRefs.some((ref, index) => !sameEvidenceRef(ref, sourceRefs[index]));
  return { ok: true as const, evidenceRefs, changed };
}

function applyRejected<T extends WorkPackRepairPatchable>(
  workPack: T,
  reason: WorkPackRepairPatchRejectReason,
  safeMessage: string
): WorkPackRepairPatchApplyResult<T> {
  return {
    ok: false,
    code: "REPAIR_PATCH_REFERENCE_NOT_ALLOWED",
    reason,
    safeMessage,
    workPack,
  };
}

function applyNoProgress<T extends WorkPackRepairPatchable>(
  workPack: T,
  reason: WorkPackRepairPatchNoProgressReason,
  safeMessage: string
): WorkPackRepairPatchApplyResult<T> {
  return {
    ok: false,
    code: "REPAIR_PATCH_NO_PROGRESS",
    reason,
    safeMessage,
    workPack,
  };
}

/**
 * Applies only issued reference replacements. The provider has no schema slot
 * for candidateBrief, artifact content, duration, question text, rubric text,
 * or any other Work-pack value, and the merger never reads such values.
 */
export function applyWorkPackRepairPatch<T extends WorkPackRepairPatchable>(input: {
  workPack: T;
  contract: WorkPackRepairPatchIssuedContract;
  patch: unknown;
}): WorkPackRepairPatchApplyResult<T> {
  const validated = validateWorkPackRepairPatch(input.patch, input.contract);
  if (!validated.ok) {
    return applyRejected(
      input.workPack,
      validated.reason,
      validated.safeMessage
    );
  }

  const questionEntries = new Map<
    string,
    Array<{
      issued: IssuedEvaluatorEvidenceReplacement;
      patch: EvaluatorEvidenceReplacementPatch;
    }>
  >();
  input.contract.evaluatorEvidenceReplacements.forEach((issued, index) => {
    const ownerIdentity = JSON.stringify([issued.questionId, issued.criterionId]);
    const entries = questionEntries.get(ownerIdentity) ?? [];
    entries.push({
      issued,
      patch: validated.patch.evaluatorEvidenceReplacements[index],
    });
    questionEntries.set(ownerIdentity, entries);
  });
  const findingEntries = new Map<
    string,
    Array<{
      issued: IssuedExpectedFindingEvidenceReplacement;
      patch: ExpectedFindingEvidenceReplacementPatch;
    }>
  >();
  input.contract.expectedFindingEvidenceReplacements.forEach((issued, index) => {
    const entries = findingEntries.get(issued.expectedFindingId) ?? [];
    entries.push({
      issued,
      patch: validated.patch.expectedFindingEvidenceReplacements[index],
    });
    findingEntries.set(issued.expectedFindingId, entries);
  });

  const questionOwners = new Map<
    string,
    { questionIndex: number; criterionIndex: number }
  >();
  for (const ownerIdentity of questionEntries.keys()) {
    const [questionId, criterionId] = JSON.parse(ownerIdentity) as [string, string];
    const questionIndexes = input.workPack.questions.flatMap((question, index) =>
      question.id === questionId ? [index] : []
    );
    if (questionIndexes.length === 0) {
      return applyRejected(
        input.workPack,
        "issued_target_missing",
        "Issued repair question is unavailable."
      );
    }
    if (questionIndexes.length !== 1) {
      return applyRejected(
        input.workPack,
        "issued_target_ambiguous",
        "Issued repair question is not unique."
      );
    }
    const questionIndex = questionIndexes[0];
    const criterionIndexes = input.workPack.questions[
      questionIndex
    ].rubricCriteria.flatMap((criterion, index) =>
      criterion.id === criterionId ? [index] : []
    );
    if (criterionIndexes.length === 0) {
      return applyRejected(
        input.workPack,
        "issued_target_missing",
        "Issued repair criterion is unavailable."
      );
    }
    if (criterionIndexes.length !== 1) {
      return applyRejected(
        input.workPack,
        "issued_target_ambiguous",
        "Issued repair criterion is not unique."
      );
    }
    questionOwners.set(ownerIdentity, {
      questionIndex,
      criterionIndex: criterionIndexes[0],
    });
  }

  const findingOwners = new Map<string, number>();
  for (const expectedFindingId of findingEntries.keys()) {
    const indexes = input.workPack.expectedFindings.flatMap((finding, index) =>
      finding.id === expectedFindingId ? [index] : []
    );
    if (indexes.length === 0) {
      return applyRejected(
        input.workPack,
        "issued_target_missing",
        "Issued repair expected finding is unavailable."
      );
    }
    if (indexes.length !== 1) {
      return applyRejected(
        input.workPack,
        "issued_target_ambiguous",
        "Issued repair expected finding is not unique."
      );
    }
    findingOwners.set(expectedFindingId, indexes[0]);
  }

  const repairedCriteriaByOwner = new Map<
    string,
    WorkPackRepairPatchCriterion
  >();
  for (const [ownerIdentity, entries] of questionEntries) {
    const owner = questionOwners.get(ownerIdentity);
    if (!owner) {
      return applyRejected(
        input.workPack,
        "issued_target_missing",
        "Issued repair owner is unavailable."
      );
    }
    const criterion =
      input.workPack.questions[owner.questionIndex].rubricCriteria[
        owner.criterionIndex
      ];
    const replacement = replaceOwnedEvidenceRefs(
      criterion.evidenceRefs,
      entries.map(({ issued, patch }) => ({
        oldRef: issued.oldRef,
        replacementRefs: replacementRefsForKeys(
          issued,
          patch.replacementRefKeys
        ),
      }))
    );
    if (!replacement.ok) {
      if (replacement.reason === "old_reference_retained") {
        return applyNoProgress(
          input.workPack,
          replacement.reason,
          "Repair patch retained an issued evaluator evidence reference."
        );
      }
      return applyRejected(
        input.workPack,
        replacement.reason,
        "Issued evaluator evidence reference does not match exactly once."
      );
    }
    repairedCriteriaByOwner.set(
      ownerIdentity,
      Object.freeze({
        ...criterion,
        evidenceRefs: Object.freeze(replacement.evidenceRefs),
      })
    );
  }

  const repairedFindingsById = new Map<
    string,
    WorkPackRepairPatchExpectedFinding
  >();
  for (const [expectedFindingId, entries] of findingEntries) {
    const findingIndex = findingOwners.get(expectedFindingId);
    if (findingIndex === undefined) {
      return applyRejected(
        input.workPack,
        "issued_target_missing",
        "Issued repair expected-finding owner is unavailable."
      );
    }
    const finding = input.workPack.expectedFindings[findingIndex];
    const replacement = replaceOwnedEvidenceRefs(
      finding.requiredEvidenceRefs,
      entries.map(({ issued, patch }) => ({
        oldRef: issued.oldRef,
        replacementRefs: replacementRefsForKeys(
          issued,
          patch.replacementRefKeys
        ),
      }))
    );
    if (!replacement.ok) {
      if (replacement.reason === "old_reference_retained") {
        return applyNoProgress(
          input.workPack,
          replacement.reason,
          "Repair patch retained an issued expected-finding evidence reference."
        );
      }
      return applyRejected(
        input.workPack,
        replacement.reason,
        "Issued expected-finding evidence reference does not match exactly once."
      );
    }
    repairedFindingsById.set(
      expectedFindingId,
      Object.freeze({
        ...finding,
        requiredEvidenceRefs: Object.freeze(replacement.evidenceRefs),
      })
    );
  }

  const questions = input.workPack.questions.map((question) => {
    const rubricCriteria = question.rubricCriteria.map((criterion) => {
      const ownerIdentity = JSON.stringify([question.id, criterion.id]);
      return repairedCriteriaByOwner.get(ownerIdentity) ?? criterion;
    });
    return rubricCriteria.some(
      (criterion, index) => criterion !== question.rubricCriteria[index]
    )
      ? Object.freeze({ ...question, rubricCriteria: Object.freeze(rubricCriteria) })
      : question;
  });
  const expectedFindings = input.workPack.expectedFindings.map(
    (finding) => repairedFindingsById.get(finding.id) ?? finding
  );
  const changedReferenceOwnerCount =
    repairedCriteriaByOwner.size + repairedFindingsById.size;
  if (changedReferenceOwnerCount === 0) {
    return applyNoProgress(
      input.workPack,
      "evidence_references_unchanged",
      "Repair patch did not change any issued evidence reference."
    );
  }

  return {
    ok: true,
    workPack: {
      ...input.workPack,
      questions: Object.freeze(questions),
      expectedFindings: Object.freeze(expectedFindings),
    } as T,
    patch: validated.patch,
    appliedReplacementCount:
      validated.patch.evaluatorEvidenceReplacements.length +
      validated.patch.expectedFindingEvidenceReplacements.length,
    changedReferenceOwnerCount,
  };
}

export const WORK_PACK_REPAIR_ISSUE_SEVERITIES = [
  "warning",
  "error",
  "fatal",
] as const;

export type WorkPackRepairIssueSeverity =
  (typeof WORK_PACK_REPAIR_ISSUE_SEVERITIES)[number];

export type WorkPackRepairIssueFingerprintInput = Readonly<{
  issueCode: string;
  questionId?: string | null;
  criterionId?: string | null;
  expectedFindingId?: string | null;
  artifactId?: string | null;
  fieldId?: string | null;
  severity?: WorkPackRepairIssueSeverity;
  /**
   * Whether this issue prevents a candidate-safe/renderable projection. When
   * omitted, error/fatal issues retain the legacy fail-closed behavior.
   */
  hardBlocker?: boolean;
}>;

export function buildWorkPackRepairIssueFingerprint(
  issue: WorkPackRepairIssueFingerprintInput
) {
  return JSON.stringify([
    issue.issueCode,
    issue.questionId ?? "",
    issue.criterionId ?? "",
    issue.expectedFindingId ?? "",
    issue.artifactId ?? "",
    issue.fieldId ?? "",
  ]);
}

export type WorkPackRepairPatchProgressResult =
  | {
      ok: true;
      progress: "PARTIAL" | "COMPLETE";
      beforeIssueCount: number;
      afterIssueCount: number;
      resolvedIssueCount: number;
      remainingIssueCount: number;
      introducedIssueCount: number;
      resolvedFingerprints: string[];
      remainingFingerprints: string[];
      introducedFingerprints: string[];
    }
  | {
      ok: false;
      progress: "NONE";
      code: "REPAIR_PATCH_NO_PROGRESS";
      reason: WorkPackRepairPatchNoProgressReason;
      safeMessage: string;
      beforeIssueCount: number;
      afterIssueCount: number;
      resolvedIssueCount: number;
      remainingIssueCount: number;
      introducedIssueCount: number;
      resolvedFingerprints: string[];
      remainingFingerprints: string[];
      introducedFingerprints: string[];
    };

/**
 * Aggregate-only post-repair progress gate. Callers rerun projection, closure,
 * P2, and evaluator validation before passing the resulting typed issue sets.
 */
export function evaluateWorkPackRepairPatchProgress(input: {
  before: readonly WorkPackRepairIssueFingerprintInput[];
  after: readonly WorkPackRepairIssueFingerprintInput[];
  targetedFingerprints?: readonly string[];
}): WorkPackRepairPatchProgressResult {
  const beforeByFingerprint = new Map(
    input.before.map((issue) => [buildWorkPackRepairIssueFingerprint(issue), issue])
  );
  const afterByFingerprint = new Map(
    input.after.map((issue) => [buildWorkPackRepairIssueFingerprint(issue), issue])
  );
  const targetedFingerprints = new Set(
    input.targetedFingerprints ?? beforeByFingerprint.keys()
  );
  const resolvedFingerprints = Array.from(beforeByFingerprint.keys()).filter(
    (fingerprint) => !afterByFingerprint.has(fingerprint)
  );
  const remainingFingerprints = Array.from(beforeByFingerprint.keys()).filter(
    (fingerprint) => afterByFingerprint.has(fingerprint)
  );
  const introducedFingerprints = Array.from(afterByFingerprint.keys()).filter(
    (fingerprint) => !beforeByFingerprint.has(fingerprint)
  );
  const base = {
    beforeIssueCount: beforeByFingerprint.size,
    afterIssueCount: afterByFingerprint.size,
    resolvedIssueCount: resolvedFingerprints.length,
    remainingIssueCount: remainingFingerprints.length,
    introducedIssueCount: introducedFingerprints.length,
    resolvedFingerprints,
    remainingFingerprints,
    introducedFingerprints,
  };

  if (
    targetedFingerprints.size === 0 ||
    Array.from(targetedFingerprints).some(
      (fingerprint) => !beforeByFingerprint.has(fingerprint)
    )
  ) {
    return {
      ok: false,
      progress: "NONE",
      code: "REPAIR_PATCH_NO_PROGRESS",
      reason: "target_issue_retained",
      safeMessage: "Repair patch target identity is not present in the original issue set.",
      ...base,
    };
  }

  const introducedHardBlocker = introducedFingerprints.some((fingerprint) => {
    const issue = afterByFingerprint.get(fingerprint);
    if (!issue) return false;
    return issue.hardBlocker ?? issue.severity !== "warning";
  });
  if (introducedHardBlocker) {
    return {
      ok: false,
      progress: "NONE",
      code: "REPAIR_PATCH_NO_PROGRESS",
      reason: "introduced_hard_blocker",
      safeMessage:
        "Repair patch introduced a new candidate-safety or render blocker.",
      ...base,
    };
  }
  if (resolvedFingerprints.length === 0) {
    return {
      ok: false,
      progress: "NONE",
      code: "REPAIR_PATCH_NO_PROGRESS",
      reason: "no_original_issue_resolved",
      safeMessage: "Repair patch did not resolve an original issue.",
      ...base,
    };
  }

  return {
    ok: true,
    progress:
      remainingFingerprints.length === 0 &&
      introducedFingerprints.length === 0
        ? "COMPLETE"
        : "PARTIAL",
    ...base,
  };
}
