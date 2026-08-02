import type { CandidateArtifactEvidenceSemanticType } from "./candidate-artifact-content-contract";

export const LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION =
  "logical-evidence-identifier-contract-v1" as const;

export const LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_ISSUE_CODES = [
  "LOGICAL_EVIDENCE_IDENTIFIER_NOT_CONCRETE",
  "ARTIFACT_REFERENCED_FIELD_PLACEHOLDER",
  "EVALUATOR_EVIDENCE_PLACEHOLDER_ID",
  "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID",
  "REPAIR_PATCH_REFERENCE_NOT_ALLOWED",
  "REPAIR_PATCH_NO_PROGRESS",
] as const;

export type LogicalEvidenceIdentifierContractIssueCode =
  (typeof LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_ISSUE_CODES)[number];

export const LOGICAL_EVIDENCE_EXACT_PLACEHOLDER_TOKENS = Object.freeze([
  "PLACEHOLDER",
  "TODO",
  "TBD",
  "REPLACE_ME",
  "EXAMPLE_FIELD",
  "VISIBLE_COLUMN_ID",
] as const);

const EXACT_PLACEHOLDER_TOKENS = new Set<string>(
  LOGICAL_EVIDENCE_EXACT_PLACEHOLDER_TOKENS
);

export type LogicalEvidenceIdentifierNonConcreteReason =
  | "identifier_not_string"
  | "identifier_empty"
  | "identifier_not_normalized"
  | "leading_dollar_placeholder"
  | "template_placeholder"
  | "exact_placeholder_token";

export type LogicalEvidenceIdentifierClassification =
  | {
      kind: "concrete_candidate";
      identifier: string;
      normalizedIdentifier: string;
    }
  | {
      kind: "non_concrete";
      identifier: string | null;
      normalizedIdentifier: string | null;
      reason: LogicalEvidenceIdentifierNonConcreteReason;
    };

/**
 * Normalization for an identifier-bearing slot. This deliberately does not
 * inspect artifact values, source code, logs, API paths, or schema strings.
 */
export function normalizeLogicalEvidenceIdentifier(value: string) {
  return value.normalize("NFKC").trim();
}

/**
 * Lexical firewall for an identifier-bearing slot. A concrete candidate must
 * still be proven against the server-built projected field inventory.
 */
export function classifyLogicalEvidenceIdentifier(
  value: unknown
): LogicalEvidenceIdentifierClassification {
  if (typeof value !== "string") {
    return {
      kind: "non_concrete",
      identifier: null,
      normalizedIdentifier: null,
      reason: "identifier_not_string",
    };
  }

  const normalizedIdentifier = normalizeLogicalEvidenceIdentifier(value);
  if (!normalizedIdentifier) {
    return {
      kind: "non_concrete",
      identifier: value,
      normalizedIdentifier,
      reason: "identifier_empty",
    };
  }

  if (
    /\$\{[^{}]*\}/u.test(normalizedIdentifier) ||
    /\{\{[\s\S]*?\}\}/u.test(normalizedIdentifier)
  ) {
    return {
      kind: "non_concrete",
      identifier: value,
      normalizedIdentifier,
      reason: "template_placeholder",
    };
  }

  if (normalizedIdentifier.startsWith("$")) {
    return {
      kind: "non_concrete",
      identifier: value,
      normalizedIdentifier,
      reason: "leading_dollar_placeholder",
    };
  }

  if (
    EXACT_PLACEHOLDER_TOKENS.has(
      normalizedIdentifier.toLocaleUpperCase("en-US")
    )
  ) {
    return {
      kind: "non_concrete",
      identifier: value,
      normalizedIdentifier,
      reason: "exact_placeholder_token",
    };
  }

  if (value !== normalizedIdentifier) {
    return {
      kind: "non_concrete",
      identifier: value,
      normalizedIdentifier,
      reason: "identifier_not_normalized",
    };
  }

  return {
    kind: "concrete_candidate",
    identifier: value,
    normalizedIdentifier,
  };
}

export type ConcreteLogicalEvidenceChoice = Readonly<{
  artifactId: string;
  artifactType: string;
  fieldId: string;
  refKey: string;
  semanticType: CandidateArtifactEvidenceSemanticType | null;
  sourcePaths: readonly string[];
}>;

export type ProjectedLogicalEvidenceFieldInput = Readonly<{
  fieldId: string;
  semanticType?: CandidateArtifactEvidenceSemanticType | null;
  sourcePaths?: readonly string[];
}>;

export type LogicalEvidenceIdentifierTypeAlias = Readonly<{
  /** Identifier exposed by the strict provider/raw artifact shape. */
  providerFieldId: string;
  /** Equivalent identifier exposed by the compiled candidate projection. */
  compiledFieldId: string;
}>;

/**
 * One-to-one identifier renames performed by the artifact compiler. This is
 * intentionally an allowlist: collection-to-many rewrites such as
 * componentAudits and decisionBoards are not safe deterministic aliases.
 *
 * Keys are candidate-projection artifact types. `ai_ml_evaluation_dataset`
 * is included as a defensive raw-projection alias, while the normal compiled
 * projection uses `ai_ml`.
 */
export const LOGICAL_EVIDENCE_IDENTIFIER_TYPE_ALIAS_REGISTRY = Object.freeze({
  flow_map: Object.freeze([
    Object.freeze({ providerFieldId: "flowSteps", compiledFieldId: "steps" }),
    Object.freeze({ providerFieldId: "flowEdges", compiledFieldId: "edges" }),
  ]),
  accessibility_issue_cards: Object.freeze([
    Object.freeze({
      providerFieldId: "accessibilityIssues",
      compiledFieldId: "issues",
    }),
  ]),
  ai_ml: Object.freeze([
    Object.freeze({
      providerFieldId: "aiMlExamples",
      compiledFieldId: "turns",
    }),
    Object.freeze({ providerFieldId: "input", compiledFieldId: "message" }),
  ]),
  ai_ml_evaluation_dataset: Object.freeze([
    Object.freeze({
      providerFieldId: "aiMlExamples",
      compiledFieldId: "turns",
    }),
    Object.freeze({ providerFieldId: "input", compiledFieldId: "message" }),
  ]),
} satisfies Readonly<
  Record<string, readonly LogicalEvidenceIdentifierTypeAlias[]>
>);

/**
 * Builds the only values which may appear in final evidence-reference slots.
 * Registered artifact families use their type-specific candidate projection
 * index. Other server-owned projection families may provide the already-built
 * projected fields explicitly (for example state_cards).
 */
export function buildConcreteLogicalEvidenceChoices(input: {
  artifactId: string;
  artifactType: string;
  projectedFields: readonly ProjectedLogicalEvidenceFieldInput[];
}): readonly ConcreteLogicalEvidenceChoice[] {
  const seen = new Set<string>();
  const choices: ConcreteLogicalEvidenceChoice[] = [];

  for (const field of input.projectedFields) {
    const classification = classifyLogicalEvidenceIdentifier(field.fieldId);
    if (classification.kind !== "concrete_candidate") continue;
    if (seen.has(classification.identifier)) continue;
    seen.add(classification.identifier);
    choices.push(
      Object.freeze({
        artifactId: input.artifactId,
        artifactType: input.artifactType,
        fieldId: classification.identifier,
        refKey: `${input.artifactId}:${classification.identifier}`,
        semanticType: field.semanticType ?? null,
        sourcePaths: Object.freeze([...(field.sourcePaths ?? [])]),
      })
    );
  }

  return Object.freeze(choices);
}

/**
 * referencedFieldIds was model-authored proposal metadata. New output is a
 * server-authoritative complete inventory derived from projected evidence.
 * Provider order, omissions, duplicates, and placeholders cannot affect it.
 */
export function canonicalizeArtifactReferencedFieldIds(input: {
  referencedFieldIds?: readonly string[] | null;
  concreteChoices: readonly ConcreteLogicalEvidenceChoice[];
}): readonly string[] {
  // Reading the proposal is intentionally unnecessary: it has no authority.
  void input.referencedFieldIds;
  return Object.freeze(input.concreteChoices.map((choice) => choice.fieldId));
}

export type LogicalEvidenceIdentifierResolution =
  | {
      kind: "exact";
      choice: ConcreteLogicalEvidenceChoice;
    }
  | {
      kind: "deterministic_alias";
      choice: ConcreteLogicalEvidenceChoice;
    }
  | {
      kind: "ambiguous_alias";
      choices: readonly ConcreteLogicalEvidenceChoice[];
    }
  | {
      kind: "non_concrete";
      classification: Extract<
        LogicalEvidenceIdentifierClassification,
        { kind: "non_concrete" }
      >;
    }
  | {
      kind: "not_found";
      normalizedIdentifier: string;
    };

/**
 * Resolves exact field IDs first. A normalized alias is accepted only when it
 * identifies exactly one concrete projected field. Placeholder/sentinel IDs
 * are never treated as aliases and collisions are never guessed.
 */
export function resolveLogicalEvidenceIdentifierAlias(input: {
  fieldId: unknown;
  concreteChoices: readonly ConcreteLogicalEvidenceChoice[];
}): LogicalEvidenceIdentifierResolution {
  const classification = classifyLogicalEvidenceIdentifier(input.fieldId);
  if (
    classification.kind === "non_concrete" &&
    classification.reason !== "identifier_not_normalized"
  ) {
    return { kind: "non_concrete", classification };
  }

  const normalizedIdentifier = classification.normalizedIdentifier;
  if (!normalizedIdentifier) {
    return {
      kind: "not_found",
      normalizedIdentifier: "",
    };
  }

  if (classification.kind === "concrete_candidate") {
    const exact = input.concreteChoices.find(
      (choice) => choice.fieldId === classification.identifier
    );
    if (exact) return { kind: "exact", choice: exact };
  }

  const aliasIdentity = normalizeLogicalEvidenceIdentifierAlias(
    normalizedIdentifier
  );
  const normalizedAliasChoices = input.concreteChoices.filter(
    (choice) =>
      normalizeLogicalEvidenceIdentifierAlias(choice.fieldId) === aliasIdentity
  );
  const typeSpecificAliasChoices = resolveTypeSpecificAliasChoices({
    aliasIdentity,
    concreteChoices: input.concreteChoices,
  });
  const aliasChoices = Array.from(
    new Map(
      [...normalizedAliasChoices, ...typeSpecificAliasChoices].map((choice) => [
        `${choice.artifactId}\u0000${choice.fieldId}`,
        choice,
      ])
    ).values()
  );
  if (aliasChoices.length === 1) {
    return { kind: "deterministic_alias", choice: aliasChoices[0] };
  }
  if (aliasChoices.length > 1) {
    return {
      kind: "ambiguous_alias",
      choices: Object.freeze([...aliasChoices]),
    };
  }
  return { kind: "not_found", normalizedIdentifier };
}

function normalizeLogicalEvidenceArtifactType(value: string) {
  return normalizeLogicalEvidenceIdentifier(value)
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/gu, "_")
    .replace(/^_+|_+$/gu, "");
}

function resolveTypeSpecificAliasChoices(input: {
  aliasIdentity: string;
  concreteChoices: readonly ConcreteLogicalEvidenceChoice[];
}) {
  const artifactIdentities = new Set(
    input.concreteChoices.map(
      (choice) =>
        `${choice.artifactId}\u0000${normalizeLogicalEvidenceArtifactType(
          choice.artifactType
        )}`
    )
  );
  if (artifactIdentities.size !== 1) return [];

  const firstChoice = input.concreteChoices[0];
  if (!firstChoice) return [];
  const artifactType = normalizeLogicalEvidenceArtifactType(
    firstChoice.artifactType
  );
  const aliases = (
    LOGICAL_EVIDENCE_IDENTIFIER_TYPE_ALIAS_REGISTRY as Readonly<
      Record<string, readonly LogicalEvidenceIdentifierTypeAlias[] | undefined>
    >
  )[artifactType];
  if (!aliases) return [];

  const targetIds = new Set(
    aliases
      .filter(
        (alias) =>
          normalizeLogicalEvidenceIdentifierAlias(alias.providerFieldId) ===
          input.aliasIdentity
      )
      .map((alias) => alias.compiledFieldId)
  );
  if (targetIds.size === 0) return [];
  return input.concreteChoices.filter((choice) =>
    targetIds.has(choice.fieldId)
  );
}

/** Normalized comparison identity used only for exact single-choice aliases. */
export function normalizeLogicalEvidenceIdentifierAlias(value: string) {
  return normalizeLogicalEvidenceIdentifier(value)
    .toLocaleLowerCase("en-US")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "");
}

export function isConcreteLogicalEvidenceIdentifier(input: {
  fieldId: unknown;
  concreteChoices: readonly ConcreteLogicalEvidenceChoice[];
}) {
  return resolveLogicalEvidenceIdentifierAlias(input).kind === "exact";
}

export type LogicalEvidenceIdentifierSlot =
  | "artifact_referenced_field"
  | "evaluator_evidence"
  | "expected_finding_evidence";

export type LogicalEvidenceIdentifierValidation =
  | {
      ok: true;
      choice: ConcreteLogicalEvidenceChoice;
    }
  | {
      ok: false;
      code:
        | "LOGICAL_EVIDENCE_IDENTIFIER_NOT_CONCRETE"
        | "ARTIFACT_REFERENCED_FIELD_PLACEHOLDER"
        | "EVALUATOR_EVIDENCE_PLACEHOLDER_ID"
        | "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID"
        | "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND";
      resolution: Exclude<LogicalEvidenceIdentifierResolution, { kind: "exact" }>;
      deterministicReplacement?: ConcreteLogicalEvidenceChoice;
    };

function placeholderIssueCode(slot: LogicalEvidenceIdentifierSlot) {
  if (slot === "artifact_referenced_field") {
    return "ARTIFACT_REFERENCED_FIELD_PLACEHOLDER" as const;
  }
  if (slot === "expected_finding_evidence") {
    return "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID" as const;
  }
  return "EVALUATOR_EVIDENCE_PLACEHOLDER_ID" as const;
}

export function validateLogicalEvidenceIdentifier(input: {
  slot: LogicalEvidenceIdentifierSlot;
  fieldId: unknown;
  concreteChoices: readonly ConcreteLogicalEvidenceChoice[];
}): LogicalEvidenceIdentifierValidation {
  const resolution = resolveLogicalEvidenceIdentifierAlias(input);
  if (resolution.kind === "exact") {
    return { ok: true, choice: resolution.choice };
  }
  if (resolution.kind === "deterministic_alias") {
    return {
      ok: false,
      code: "LOGICAL_EVIDENCE_IDENTIFIER_NOT_CONCRETE",
      resolution,
      deterministicReplacement: resolution.choice,
    };
  }
  if (resolution.kind === "non_concrete") {
    return {
      ok: false,
      code: placeholderIssueCode(input.slot),
      resolution,
    };
  }
  return {
    ok: false,
    code:
      input.slot === "evaluator_evidence"
        ? "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND"
        : "LOGICAL_EVIDENCE_IDENTIFIER_NOT_CONCRETE",
    resolution,
  };
}

export function validateEvaluatorEvidenceIdentifier(input: {
  fieldId: unknown;
  concreteChoices: readonly ConcreteLogicalEvidenceChoice[];
}) {
  return validateLogicalEvidenceIdentifier({
    ...input,
    slot: "evaluator_evidence",
  });
}

/** Stable exact enum values suitable for a constrained repair response. */
export function buildConstrainedEvaluatorRepairChoices(input: {
  concreteChoices: readonly ConcreteLogicalEvidenceChoice[];
  allowedArtifactIds?: readonly string[];
}): readonly string[] {
  const allowedArtifactIds = input.allowedArtifactIds
    ? new Set(input.allowedArtifactIds)
    : null;
  const seen = new Set<string>();
  const refKeys: string[] = [];
  for (const choice of input.concreteChoices) {
    if (allowedArtifactIds && !allowedArtifactIds.has(choice.artifactId)) {
      continue;
    }
    if (!isConcreteLogicalEvidenceIdentifier({
      fieldId: choice.fieldId,
      concreteChoices: [choice],
    })) {
      continue;
    }
    if (seen.has(choice.refKey)) continue;
    seen.add(choice.refKey);
    refKeys.push(choice.refKey);
  }
  return Object.freeze(refKeys);
}
