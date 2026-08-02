import {
  STATE_CARD_LOGICAL_EVIDENCE_FIELD_ORDER,
  buildCandidateArtifactLogicalEvidenceIndex,
} from "./candidate-artifact-content-contract";
import {
  getArtifactContract,
  resolveNormalizedArtifactContract,
  type ArtifactCanonicalizerIndexingMode,
} from "./artifact-contract-registry";
import {
  buildConcreteLogicalEvidenceChoices,
  canonicalizeArtifactReferencedFieldIds,
  classifyLogicalEvidenceIdentifier,
  normalizeLogicalEvidenceIdentifierAlias,
  validateLogicalEvidenceIdentifier,
  type ConcreteLogicalEvidenceChoice,
  type LogicalEvidenceIdentifierClassification,
  type LogicalEvidenceIdentifierValidation,
  type ProjectedLogicalEvidenceFieldInput,
} from "./logical-evidence-identifier-contract";

export const WORK_PACK_LOGICAL_EVIDENCE_CANONICALIZER_VERSION =
  "work-pack-logical-evidence-canonicalizer-v1" as const;

export type WorkPackLogicalEvidenceRef = Readonly<{
  artifactId: string;
  fieldId: string;
}>;

export type WorkPackLogicalEvidenceCriterion = Readonly<{
  id: string;
  evidenceRefs: readonly WorkPackLogicalEvidenceRef[];
}>;

export type WorkPackLogicalEvidenceQuestion = Readonly<{
  id: string;
  rubricCriteria: readonly WorkPackLogicalEvidenceCriterion[];
}>;

export type WorkPackLogicalEvidenceExpectedFinding = Readonly<{
  id: string;
  requiredEvidenceRefs: readonly WorkPackLogicalEvidenceRef[];
}>;

export type WorkPackLogicalEvidenceArtifact = Readonly<{
  id: string;
  type: string;
  candidateDescription?: string | null;
  content: unknown;
  referencedFieldIds?: readonly string[] | null;
}>;

export type WorkPackLogicalEvidenceCanonicalizable = Readonly<{
  artifacts: readonly WorkPackLogicalEvidenceArtifact[];
  questions: readonly WorkPackLogicalEvidenceQuestion[];
  expectedFindings: readonly WorkPackLogicalEvidenceExpectedFinding[];
}>;

export type WorkPackLogicalEvidenceCandidateProjection = Readonly<{
  artifacts: readonly Readonly<{
    id: string;
    type: string;
    content: unknown;
  }>[];
}>;

export type WorkPackLogicalEvidenceEvaluatorProjection =
  WorkPackLogicalEvidenceCandidateProjection;

export type WorkPackLogicalEvidenceCanonicalizationIssueCode =
  | "LOGICAL_EVIDENCE_IDENTIFIER_NOT_CONCRETE"
  | "ARTIFACT_REFERENCED_FIELD_PLACEHOLDER"
  | "EVALUATOR_EVIDENCE_PLACEHOLDER_ID"
  | "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID"
  | "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND";

export type WorkPackLogicalEvidenceCanonicalizationIssue = Readonly<{
  code: WorkPackLogicalEvidenceCanonicalizationIssueCode;
  severity: "canonicalized" | "unresolved" | "fatal";
  identifierSlot:
    | "artifact_column_id"
    | "artifact_cell_column_id"
    | "artifact_referenced_field"
    | "evaluator_evidence"
    | "expected_finding_evidence";
  path: string;
  artifactId: string;
  questionId?: string;
  criterionId?: string;
  expectedFindingId?: string;
  fieldId: string | null;
  safeMessage: string;
}>;

export type WorkPackLogicalEvidenceCanonicalizationResult<
  TWorkPack extends WorkPackLogicalEvidenceCanonicalizable,
> = Readonly<{
  ok: boolean;
  workPack: TWorkPack;
  concreteChoices: readonly ConcreteLogicalEvidenceChoice[];
  issues: readonly WorkPackLogicalEvidenceCanonicalizationIssue[];
  placeholderIdentifierCount: number;
  placeholderIdentifierPaths: readonly string[];
  deterministicIdentifierReplacementCount: number;
  canonicalizedArtifactInventoryCount: number;
  stateCardDefaultedPathCount: number;
  unresolvedConcreteIdentifierIssueCount: number;
}>;

type MutableCanonicalizationCounters = {
  placeholderIdentifierCount: number;
  placeholderIdentifierPaths: string[];
  deterministicIdentifierReplacementCount: number;
  stateCardDefaultedPathCount: number;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isMeaningful(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number" || typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.some(isMeaningful);
  if (isPlainObject(value)) return Object.values(value).some(isMeaningful);
  return false;
}

function isPlaceholderClassification(
  classification: LogicalEvidenceIdentifierClassification
) {
  return (
    classification.kind === "non_concrete" &&
    (classification.reason === "leading_dollar_placeholder" ||
      classification.reason === "template_placeholder" ||
      classification.reason === "exact_placeholder_token")
  );
}

function recordPlaceholder(
  classification: LogicalEvidenceIdentifierClassification,
  path: string,
  counters: MutableCanonicalizationCounters
) {
  if (!isPlaceholderClassification(classification)) return;
  counters.placeholderIdentifierCount += 1;
  counters.placeholderIdentifierPaths.push(path);
}

const GENERIC_PROJECTION_TRANSPORT_FIELD_IDS = new Set([
  "kind",
  "id",
  "fields",
  "columnId",
  "cellValue",
  "cells",
]);

function collectGenericProjectedFieldIds(
  value: unknown,
  output: Set<string>,
  parentKey?: string
) {
  if (!isMeaningful(value)) return;
  if (Array.isArray(value)) {
    if (parentKey && !GENERIC_PROJECTION_TRANSPORT_FIELD_IDS.has(parentKey)) {
      output.add(parentKey);
    }
    value.forEach((entry) => collectGenericProjectedFieldIds(entry, output));
    return;
  }
  if (!isPlainObject(value)) {
    if (parentKey && !GENERIC_PROJECTION_TRANSPORT_FIELD_IDS.has(parentKey)) {
      output.add(parentKey);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (!isMeaningful(entry)) continue;
    if (!GENERIC_PROJECTION_TRANSPORT_FIELD_IDS.has(key)) output.add(key);
    collectGenericProjectedFieldIds(entry, output, key);
  }
}

function buildGenericProjectedFields(
  content: unknown
): readonly ProjectedLogicalEvidenceFieldInput[] {
  const fieldIds = new Set<string>();
  collectGenericProjectedFieldIds(content, fieldIds);
  return Array.from(fieldIds)
    .sort(compareStrings)
    .map((fieldId) => Object.freeze({ fieldId, semanticType: null }));
}

function buildStateCardProjectedFields(
  content: unknown
): readonly ProjectedLogicalEvidenceFieldInput[] {
  if (!isPlainObject(content)) return [];
  const cards = Array.isArray(content.stateCards)
    ? content.stateCards
    : Array.isArray(content.cards)
      ? content.cards
      : [];
  return STATE_CARD_LOGICAL_EVIDENCE_FIELD_ORDER.flatMap((fieldId) =>
    cards.some((card) => isPlainObject(card) && isMeaningful(card[fieldId]))
      ? [
          Object.freeze({
            fieldId,
            semanticType: null,
            sourcePaths: Object.freeze([
              Array.isArray(content.stateCards)
                ? `stateCards.*.${fieldId}`
                : `cards.*.${fieldId}`,
            ]),
          }),
        ]
      : []
  );
}

export function resolveLogicalCanonicalizerArtifactIndexingStrategy(
  artifactType: unknown
): ArtifactCanonicalizerIndexingMode | null {
  const contract =
    getArtifactContract(artifactType) ??
    resolveNormalizedArtifactContract(artifactType);
  return contract?.evidence.logicalCanonicalizer.indexing ?? null;
}

function buildProjectedArtifactChoices(
  artifact: WorkPackLogicalEvidenceCandidateProjection["artifacts"][number]
) {
  const strategy =
    resolveLogicalCanonicalizerArtifactIndexingStrategy(artifact.type);
  if (!strategy) {
    return buildConcreteLogicalEvidenceChoices({
      artifactId: artifact.id,
      artifactType: artifact.type,
      projectedFields: [],
    });
  }
  const logicalIndex = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: artifact.type,
    content: artifact.content,
  });
  const projectedFields =
    strategy === "typed_logical_fields"
      ? logicalIndex.fields
      : strategy === "state_card_fields"
        ? buildStateCardProjectedFields(artifact.content)
        : buildGenericProjectedFields(artifact.content);
  return buildConcreteLogicalEvidenceChoices({
    artifactId: artifact.id,
    artifactType: artifact.type,
    projectedFields,
  });
}

function scanArtifactContentIdentifierSlots(input: {
  artifact: WorkPackLogicalEvidenceArtifact;
  artifactIndex: number;
  issues: WorkPackLogicalEvidenceCanonicalizationIssue[];
  counters: MutableCanonicalizationCounters;
}) {
  if (!isPlainObject(input.artifact.content)) return;
  const columns = Array.isArray(input.artifact.content.columns)
    ? input.artifact.content.columns
    : [];
  columns.forEach((column, columnIndex) => {
    if (!isPlainObject(column) || !("id" in column)) return;
    const path = `artifacts.${input.artifactIndex}.content.columns.${columnIndex}.id`;
    const classification = classifyLogicalEvidenceIdentifier(column.id);
    if (classification.kind === "concrete_candidate") return;
    recordPlaceholder(classification, path, input.counters);
    input.issues.push({
      code: "LOGICAL_EVIDENCE_IDENTIFIER_NOT_CONCRETE",
      severity: "fatal",
      identifierSlot: "artifact_column_id",
      path,
      artifactId: input.artifact.id,
      fieldId: typeof column.id === "string" ? column.id : null,
      safeMessage:
        "Artifact column ID is not a normalized concrete logical evidence identifier.",
    });
  });

  const rows = Array.isArray(input.artifact.content.rows)
    ? input.artifact.content.rows
    : [];
  rows.forEach((row, rowIndex) => {
    if (!isPlainObject(row) || !Array.isArray(row.cells)) return;
    row.cells.forEach((cell, cellIndex) => {
      if (!isPlainObject(cell) || !("columnId" in cell)) return;
      const path =
        `artifacts.${input.artifactIndex}.content.rows.${rowIndex}` +
        `.cells.${cellIndex}.columnId`;
      const classification = classifyLogicalEvidenceIdentifier(cell.columnId);
      if (classification.kind === "concrete_candidate") return;
      recordPlaceholder(classification, path, input.counters);
      input.issues.push({
        code: "LOGICAL_EVIDENCE_IDENTIFIER_NOT_CONCRETE",
        severity: "fatal",
        identifierSlot: "artifact_cell_column_id",
        path,
        artifactId: input.artifact.id,
        fieldId: typeof cell.columnId === "string" ? cell.columnId : null,
        safeMessage:
          "Artifact cell column ID is not a normalized concrete logical evidence identifier.",
      });
    });
  });
}

function collectEvaluatorFieldDependencies(
  workPack: WorkPackLogicalEvidenceCanonicalizable
) {
  const dependencies = new Map<string, Set<string>>();
  const add = (artifactId: string, fieldId: string) => {
    const values = dependencies.get(artifactId) ?? new Set<string>();
    values.add(normalizeLogicalEvidenceIdentifierAlias(fieldId));
    dependencies.set(artifactId, values);
  };
  // artifacts[].referencedFieldIds is model-authored proposal metadata and is
  // overwritten by the server inventory below. It must not gain authority by
  // blocking safe state-card default cleanup.
  for (const question of workPack.questions) {
    for (const criterion of question.rubricCriteria) {
      for (const reference of criterion.evidenceRefs) {
        add(reference.artifactId, reference.fieldId);
      }
    }
  }
  for (const finding of workPack.expectedFindings) {
    for (const reference of finding.requiredEvidenceRefs) {
      add(reference.artifactId, reference.fieldId);
    }
  }
  return dependencies;
}

function hasCanonicalRawStateCards(content: Record<string, unknown>) {
  return (
    Array.isArray(content.stateCards) &&
    content.stateCards.length > 0 &&
    content.stateCards.every(
      (card) =>
        isPlainObject(card) &&
        typeof card.stateName === "string" &&
        card.stateName.trim().length > 0 &&
        typeof card.currentBehavior === "string" &&
        card.currentBehavior.trim().length > 0
    )
  );
}

function canonicalizeSafeStateCardDefaults(input: {
  artifact: WorkPackLogicalEvidenceArtifact;
  dependencies: ReadonlyMap<string, ReadonlySet<string>>;
  counters: MutableCanonicalizationCounters;
}) {
  const strategy =
    resolveLogicalCanonicalizerArtifactIndexingStrategy(
      input.artifact.type
    );
  if (
    strategy !== "state_card_fields" ||
    !isPlainObject(input.artifact.content) ||
    !hasCanonicalRawStateCards(input.artifact.content)
  ) {
    return {
      content: input.artifact.content,
      candidateDescription: input.artifact.candidateDescription,
    };
  }
  const fillerFields = ["device", "screenName", "context"] as const;
  const dependencies = input.dependencies.get(input.artifact.id) ?? new Set();
  const content = { ...input.artifact.content };
  const baseDescription =
    typeof input.artifact.candidateDescription === "string"
      ? input.artifact.candidateDescription.trim()
      : "";
  const relocatedFacts = fillerFields.flatMap((fieldId) => {
    const value = content[fieldId];
    if (typeof value !== "string" || value.trim().length === 0) return [];
    return baseDescription.includes(value.trim())
      ? []
      : [`${fieldId}: ${value.trim()}`];
  });
  const candidateDescription =
    relocatedFacts.length > 0
      ? [
          baseDescription,
          `State-card bağlamı — ${relocatedFacts.join("; ")}`,
        ]
          .filter(Boolean)
          .join(" ")
      : input.artifact.candidateDescription;
  if (
    fillerFields.some((fieldId) =>
      dependencies.has(normalizeLogicalEvidenceIdentifierAlias(fieldId))
    )
  ) {
    return {
      content: input.artifact.content,
      candidateDescription,
    };
  }
  for (const fieldId of fillerFields) {
    if (content[fieldId] !== null) {
      input.counters.stateCardDefaultedPathCount += 1;
    }
    content[fieldId] = null;
  }
  return {
    content,
    candidateDescription,
  };
}

function validationIssueCode(
  validation: Exclude<LogicalEvidenceIdentifierValidation, { ok: true }>
): WorkPackLogicalEvidenceCanonicalizationIssueCode {
  return validation.code;
}

type ReferenceContext = Readonly<{
  slot: "evaluator_evidence" | "expected_finding_evidence";
  path: string;
  questionId?: string;
  criterionId?: string;
  expectedFindingId?: string;
}>;

function canonicalizeReference<TReference extends WorkPackLogicalEvidenceRef>(
  reference: TReference,
  context: ReferenceContext,
  choicesByArtifactId: ReadonlyMap<
    string,
    readonly ConcreteLogicalEvidenceChoice[]
  >,
  issues: WorkPackLogicalEvidenceCanonicalizationIssue[],
  counters: MutableCanonicalizationCounters
): TReference {
  const concreteChoices = choicesByArtifactId.get(reference.artifactId) ?? [];
  const validation = validateLogicalEvidenceIdentifier({
    slot: context.slot,
    fieldId: reference.fieldId,
    concreteChoices,
  });
  if (validation.ok) return reference;
  if (validation.deterministicReplacement) {
    counters.deterministicIdentifierReplacementCount += 1;
    return {
      ...reference,
      fieldId: validation.deterministicReplacement.fieldId,
    };
  }
  const classification = classifyLogicalEvidenceIdentifier(reference.fieldId);
  recordPlaceholder(classification, context.path, counters);
  issues.push({
    code: validationIssueCode(validation),
    severity: "unresolved",
    identifierSlot: context.slot,
    path: context.path,
    artifactId: reference.artifactId,
    ...(context.questionId ? { questionId: context.questionId } : {}),
    ...(context.criterionId ? { criterionId: context.criterionId } : {}),
    ...(context.expectedFindingId
      ? { expectedFindingId: context.expectedFindingId }
      : {}),
    fieldId: reference.fieldId,
    safeMessage:
      context.slot === "expected_finding_evidence"
        ? "Expected-finding evidence field is not an exact concrete projected identifier."
        : "Evaluator evidence field is not an exact concrete projected identifier.",
  });
  return reference;
}

function compareStrings(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function canonicalizeReferenceList<
  TReference extends WorkPackLogicalEvidenceRef,
>(input: {
  references: readonly TReference[];
  contextForIndex: (index: number) => ReferenceContext;
  choicesByArtifactId: ReadonlyMap<
    string,
    readonly ConcreteLogicalEvidenceChoice[]
  >;
  artifactOrder: ReadonlyMap<string, number>;
  issues: WorkPackLogicalEvidenceCanonicalizationIssue[];
  counters: MutableCanonicalizationCounters;
}) {
  const canonicalized = input.references.map((reference, index) =>
    canonicalizeReference(
      reference,
      input.contextForIndex(index),
      input.choicesByArtifactId,
      input.issues,
      input.counters
    )
  );
  const deduped = new Map<string, TReference>();
  for (const reference of canonicalized) {
    const key = `${reference.artifactId}\u0000${reference.fieldId}`;
    if (!deduped.has(key)) deduped.set(key, reference);
  }
  const fieldOrder = new Map<string, number>();
  for (const [artifactId, choices] of input.choicesByArtifactId) {
    choices.forEach((choice, index) => {
      fieldOrder.set(`${artifactId}\u0000${choice.fieldId}`, index);
    });
  }
  return Array.from(deduped.values()).sort((left, right) => {
    const leftArtifactOrder =
      input.artifactOrder.get(left.artifactId) ?? Number.MAX_SAFE_INTEGER;
    const rightArtifactOrder =
      input.artifactOrder.get(right.artifactId) ?? Number.MAX_SAFE_INTEGER;
    if (leftArtifactOrder !== rightArtifactOrder) {
      return leftArtifactOrder - rightArtifactOrder;
    }
    const artifactCompare = compareStrings(left.artifactId, right.artifactId);
    if (artifactCompare !== 0) return artifactCompare;
    const leftFieldOrder =
      fieldOrder.get(`${left.artifactId}\u0000${left.fieldId}`) ??
      Number.MAX_SAFE_INTEGER;
    const rightFieldOrder =
      fieldOrder.get(`${right.artifactId}\u0000${right.fieldId}`) ??
      Number.MAX_SAFE_INTEGER;
    if (leftFieldOrder !== rightFieldOrder) {
      return leftFieldOrder - rightFieldOrder;
    }
    return compareStrings(left.fieldId, right.fieldId);
  });
}

export function canonicalizeWorkPackLogicalEvidence<
  TWorkPack extends WorkPackLogicalEvidenceCanonicalizable,
>(input: {
  workPack: TWorkPack;
  candidateProjection: WorkPackLogicalEvidenceCandidateProjection;
  evaluatorProjection?: WorkPackLogicalEvidenceEvaluatorProjection;
}): WorkPackLogicalEvidenceCanonicalizationResult<TWorkPack> {
  const issues: WorkPackLogicalEvidenceCanonicalizationIssue[] = [];
  const counters: MutableCanonicalizationCounters = {
    placeholderIdentifierCount: 0,
    placeholderIdentifierPaths: [],
    deterministicIdentifierReplacementCount: 0,
    stateCardDefaultedPathCount: 0,
  };
  const artifactOrder = new Map(
    input.workPack.artifacts.map((artifact, index) => [artifact.id, index])
  );
  const choicesByArtifactId = new Map<
    string,
    readonly ConcreteLogicalEvidenceChoice[]
  >();
  for (const artifact of input.candidateProjection.artifacts) {
    choicesByArtifactId.set(artifact.id, buildProjectedArtifactChoices(artifact));
  }
  const expectedFindingChoicesByArtifactId = new Map(choicesByArtifactId);
  for (const artifact of input.evaluatorProjection?.artifacts ?? []) {
    if (!expectedFindingChoicesByArtifactId.has(artifact.id)) {
      expectedFindingChoicesByArtifactId.set(
        artifact.id,
        buildProjectedArtifactChoices(artifact)
      );
    }
  }
  const evaluatorDependencies = collectEvaluatorFieldDependencies(
    input.workPack
  );

  const artifacts = input.workPack.artifacts.map((artifact, artifactIndex) => {
    scanArtifactContentIdentifierSlots({
      artifact,
      artifactIndex,
      issues,
      counters,
    });
    (artifact.referencedFieldIds ?? []).forEach((fieldId, fieldIndex) => {
      const classification = classifyLogicalEvidenceIdentifier(fieldId);
      if (!isPlaceholderClassification(classification)) return;
      const path = `artifacts.${artifactIndex}.referencedFieldIds.${fieldIndex}`;
      recordPlaceholder(classification, path, counters);
      issues.push({
        code: "ARTIFACT_REFERENCED_FIELD_PLACEHOLDER",
        severity: "canonicalized",
        identifierSlot: "artifact_referenced_field",
        path,
        artifactId: artifact.id,
        fieldId,
        safeMessage:
          "Model-authored artifact field metadata contained a placeholder and was replaced by the server inventory.",
      });
    });
    const concreteChoices =
      expectedFindingChoicesByArtifactId.get(artifact.id) ?? [];
    const safeStateCardDefaults = canonicalizeSafeStateCardDefaults({
      artifact,
      dependencies: evaluatorDependencies,
      counters,
    });
    return {
      ...artifact,
      content: safeStateCardDefaults.content,
      ...(safeStateCardDefaults.candidateDescription !== undefined
        ? {
            candidateDescription:
              safeStateCardDefaults.candidateDescription,
          }
        : {}),
      referencedFieldIds: canonicalizeArtifactReferencedFieldIds({
        referencedFieldIds: artifact.referencedFieldIds,
        concreteChoices,
      }),
    };
  });

  const questions = input.workPack.questions.map((question, questionIndex) => ({
    ...question,
    rubricCriteria: question.rubricCriteria.map((criterion, criterionIndex) => ({
      ...criterion,
      evidenceRefs: canonicalizeReferenceList({
        references: criterion.evidenceRefs,
        contextForIndex: (referenceIndex) => ({
          slot: "evaluator_evidence",
          path:
            `questions.${questionIndex}.rubricCriteria.${criterionIndex}` +
            `.evidenceRefs.${referenceIndex}.fieldId`,
          questionId: question.id,
          criterionId: criterion.id,
        }),
        choicesByArtifactId,
        artifactOrder,
        issues,
        counters,
      }),
    })),
  }));

  const expectedFindings = input.workPack.expectedFindings.map(
    (finding, findingIndex) => ({
      ...finding,
      requiredEvidenceRefs: canonicalizeReferenceList({
        references: finding.requiredEvidenceRefs,
        contextForIndex: (referenceIndex) => ({
          slot: "expected_finding_evidence",
          path:
            `expectedFindings.${findingIndex}` +
            `.requiredEvidenceRefs.${referenceIndex}.fieldId`,
          expectedFindingId: finding.id,
        }),
        choicesByArtifactId: expectedFindingChoicesByArtifactId,
        artifactOrder,
        issues,
        counters,
      }),
    })
  );

  const workPack = {
    ...input.workPack,
    artifacts,
    questions,
    expectedFindings,
  } as TWorkPack;
  const unresolvedConcreteIdentifierIssueCount = issues.filter(
    (issue) => issue.severity !== "canonicalized"
  ).length;

  return Object.freeze({
    ok: unresolvedConcreteIdentifierIssueCount === 0,
    workPack,
    concreteChoices: Object.freeze(
      input.workPack.artifacts.flatMap(
        (artifact) =>
          expectedFindingChoicesByArtifactId.get(artifact.id) ?? []
      )
    ),
    issues: Object.freeze(issues),
    placeholderIdentifierCount: counters.placeholderIdentifierCount,
    placeholderIdentifierPaths: Object.freeze(
      [...new Set(counters.placeholderIdentifierPaths)].sort(compareStrings)
    ),
    deterministicIdentifierReplacementCount:
      counters.deterministicIdentifierReplacementCount,
    canonicalizedArtifactInventoryCount: artifacts.length,
    stateCardDefaultedPathCount: counters.stateCardDefaultedPathCount,
    unresolvedConcreteIdentifierIssueCount,
  });
}
