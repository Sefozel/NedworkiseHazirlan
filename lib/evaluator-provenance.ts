import { createHash } from "node:crypto";

export const TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION =
  "trusted-evaluator-source-ledger-v1" as const;

export const TRUSTED_EVALUATOR_SOURCE_TYPES = [
  "company_provided",
  "manual_override",
  "deterministic_default",
] as const;

export type TrustedEvaluatorSourceType =
  (typeof TRUSTED_EVALUATOR_SOURCE_TYPES)[number];

export const EVALUATOR_BUSINESS_RULE_SOURCE_TYPES = [
  ...TRUSTED_EVALUATOR_SOURCE_TYPES,
  "ai_proposed",
] as const;

export type EvaluatorBusinessRuleSourceType =
  (typeof EVALUATOR_BUSINESS_RULE_SOURCE_TYPES)[number];

export type TrustedEvaluatorSourceLedgerEntry = {
  id: string;
  sourceType: TrustedEvaluatorSourceType;
  sourcePath: string;
  statement: string;
};

export type TrustedEvaluatorSourceLedger =
  readonly TrustedEvaluatorSourceLedgerEntry[];

export type ProviderEvaluatorBusinessRule = {
  id: string;
  description: string;
  sourceType: EvaluatorBusinessRuleSourceType;
  sourceRefIds?: readonly string[] | null;
  value?: string | number | boolean;
  unit?: string | null;
  scope?: string;
  rationale?: string;
  candidateVisible?: boolean;
};

export type CanonicalEvaluatorBusinessRule<
  TRule extends ProviderEvaluatorBusinessRule = ProviderEvaluatorBusinessRule,
> = Omit<TRule, "sourceType" | "sourceRefIds"> & {
  sourceType: EvaluatorBusinessRuleSourceType;
  sourceRefIds: string[];
};

export const BUSINESS_RULE_PROVENANCE_ISSUE_CODES = [
  "BUSINESS_RULE_SOURCE_REFERENCE_INVALID",
  "BUSINESS_RULE_PROVENANCE_AMBIGUOUS",
  "BUSINESS_RULE_SOURCE_GROUNDING_UNSUPPORTED",
] as const;

export type BusinessRuleProvenanceIssueCode =
  (typeof BUSINESS_RULE_PROVENANCE_ISSUE_CODES)[number];

export type BusinessRuleProvenanceIssue = {
  code: BusinessRuleProvenanceIssueCode;
  issueClass: "source_reference" | "provenance" | "source_grounding";
  ruleId: string;
  providerSourceType: EvaluatorBusinessRuleSourceType;
  canonicalSourceType: EvaluatorBusinessRuleSourceType;
  sourceRefId?: string;
  safeMessage: string;
};

export type CanonicalBusinessRuleSourceMetadata = {
  id: string;
  sourceType: TrustedEvaluatorSourceType;
  sourcePath: string;
};

export type CanonicalBusinessRuleProvenanceResolution<
  TRule extends ProviderEvaluatorBusinessRule = ProviderEvaluatorBusinessRule,
> = {
  ok: boolean;
  canonicalRule: CanonicalEvaluatorBusinessRule<TRule>;
  issues: BusinessRuleProvenanceIssue[];
  matchedSources: CanonicalBusinessRuleSourceMetadata[];
  trustedSourceLedgerIdentity: string;
  canonicalized: boolean;
  demotedToAiProposed: boolean;
};

export type CanonicalBusinessRulesProvenanceResult<
  TRule extends ProviderEvaluatorBusinessRule = ProviderEvaluatorBusinessRule,
> = {
  ok: boolean;
  rules: CanonicalEvaluatorBusinessRule<TRule>[];
  resolutions: CanonicalBusinessRuleProvenanceResolution<TRule>[];
  issues: BusinessRuleProvenanceIssue[];
  trustedSourceLedgerIdentity: string;
  canonicalizedCount: number;
  demotedToAiProposedCount: number;
};

export const BUSINESS_RULE_SOURCE_GROUNDING_THRESHOLDS = {
  minimumContainedCharacters: 24,
  minimumContainedTokens: 4,
  minimumOverlapTokens: 5,
  minimumTokenContainment: 0.8,
  minimumTokenJaccard: 0.65,
} as const;

/**
 * Stable across input ordering and superficial Unicode/whitespace differences.
 * The identity is suitable for generation, staging and single-flight inputs.
 */
export function buildTrustedEvaluatorSourceLedgerIdentity(
  ledger: TrustedEvaluatorSourceLedger
) {
  const canonicalEntries = ledger
    .map(canonicalLedgerEntry)
    .sort(compareCanonicalLedgerEntries);
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        version: TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
        entries: canonicalEntries,
      })
    )
    .digest("hex");
  return `${TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION}:${digest}`;
}

/**
 * Resolves provider provenance against server-owned sources. The provider's
 * sourceType is never authoritative and cannot elevate an unreferenced rule.
 */
export function resolveCanonicalBusinessRuleProvenance<
  TRule extends ProviderEvaluatorBusinessRule,
>(
  providerRule: TRule,
  trustedSourceLedger: TrustedEvaluatorSourceLedger
): CanonicalBusinessRuleProvenanceResolution<TRule> {
  const ledgerIdentity = buildTrustedEvaluatorSourceLedgerIdentity(
    trustedSourceLedger
  );
  const requestedRefIds = stableUniqueIds(providerRule.sourceRefIds ?? []);
  if (requestedRefIds.length === 0) {
    return buildResolution({
      providerRule,
      canonicalSourceType: "ai_proposed",
      validatedSourceRefIds: [],
      matchedSources: [],
      issues: [],
      ledgerIdentity,
    });
  }

  const entriesById = new Map<string, TrustedEvaluatorSourceLedgerEntry[]>();
  for (const rawEntry of trustedSourceLedger) {
    const entry = canonicalLedgerEntry(rawEntry);
    const entries = entriesById.get(entry.id) ?? [];
    entries.push(entry);
    entriesById.set(entry.id, entries);
  }

  const referencedEntries: TrustedEvaluatorSourceLedgerEntry[] = [];
  const invalidReferenceIssues: BusinessRuleProvenanceIssue[] = [];
  for (const sourceRefId of requestedRefIds) {
    const entries = entriesById.get(sourceRefId) ?? [];
    if (entries.length !== 1 || !isValidTrustedLedgerEntry(entries[0])) {
      invalidReferenceIssues.push(
        provenanceIssue({
          code: "BUSINESS_RULE_SOURCE_REFERENCE_INVALID",
          issueClass: "source_reference",
          providerRule,
          sourceRefId,
          safeMessage:
            "Business rule sourceRefId does not resolve to exactly one valid trusted evaluator source.",
        })
      );
      continue;
    }
    referencedEntries.push(entries[0]);
  }

  if (invalidReferenceIssues.length > 0) {
    return buildResolution({
      providerRule,
      canonicalSourceType: "ai_proposed",
      validatedSourceRefIds: [],
      matchedSources: [],
      issues: invalidReferenceIssues,
      ledgerIdentity,
    });
  }

  const referencedSourceTypes = new Set(
    referencedEntries.map((entry) => entry.sourceType)
  );
  if (referencedSourceTypes.size !== 1) {
    return buildResolution({
      providerRule,
      canonicalSourceType: "ai_proposed",
      validatedSourceRefIds: [],
      matchedSources: [],
      issues: [
        provenanceIssue({
          code: "BUSINESS_RULE_PROVENANCE_AMBIGUOUS",
          issueClass: "provenance",
          providerRule,
          safeMessage:
            "Business rule combines trusted source references with different provenance types.",
        }),
      ],
      ledgerIdentity,
    });
  }

  const unsupportedEntries = referencedEntries.filter(
    (entry) => !isBusinessRuleGroundedInTrustedSource(providerRule, entry)
  );
  if (unsupportedEntries.length > 0) {
    return buildResolution({
      providerRule,
      canonicalSourceType: "ai_proposed",
      validatedSourceRefIds: [],
      matchedSources: [],
      issues: unsupportedEntries.map((entry) =>
        provenanceIssue({
          code: "BUSINESS_RULE_SOURCE_GROUNDING_UNSUPPORTED",
          issueClass: "source_grounding",
          providerRule,
          sourceRefId: entry.id,
          safeMessage:
            "Business rule text is not conservatively grounded in the referenced trusted source.",
        })
      ),
      ledgerIdentity,
    });
  }

  const canonicalSourceType = referencedEntries[0].sourceType;
  return buildResolution({
    providerRule,
    canonicalSourceType,
    validatedSourceRefIds: referencedEntries.map((entry) => entry.id),
    matchedSources: referencedEntries.map(sourceMetadata),
    issues: [],
    ledgerIdentity,
  });
}

export function resolveCanonicalBusinessRulesProvenance<
  TRule extends ProviderEvaluatorBusinessRule,
>(
  providerRules: readonly TRule[],
  trustedSourceLedger: TrustedEvaluatorSourceLedger
): CanonicalBusinessRulesProvenanceResult<TRule> {
  const resolutions = providerRules.map((rule) =>
    resolveCanonicalBusinessRuleProvenance(rule, trustedSourceLedger)
  );
  const issues = resolutions.flatMap((resolution) => resolution.issues);
  return {
    ok: issues.length === 0,
    rules: resolutions.map((resolution) => resolution.canonicalRule),
    resolutions,
    issues,
    trustedSourceLedgerIdentity:
      buildTrustedEvaluatorSourceLedgerIdentity(trustedSourceLedger),
    canonicalizedCount: resolutions.filter(
      (resolution) => resolution.canonicalized
    ).length,
    demotedToAiProposedCount: resolutions.filter(
      (resolution) => resolution.demotedToAiProposed
    ).length,
  };
}

export function isBusinessRuleGroundedInTrustedSource(
  providerRule: Pick<
    ProviderEvaluatorBusinessRule,
    "description" | "value" | "unit"
  >,
  trustedSource: Pick<TrustedEvaluatorSourceLedgerEntry, "statement">
) {
  const candidates = [
    providerRule.description,
    [
      providerRule.description,
      scalarGroundingText(providerRule.value),
      providerRule.unit,
    ]
      .filter(
        (value): value is string =>
          typeof value === "string" && value.trim().length > 0
      )
      .join(" "),
  ];
  return candidates.some((candidate) =>
    hasConservativeSourceGrounding(candidate, trustedSource.statement)
  );
}

function buildResolution<TRule extends ProviderEvaluatorBusinessRule>(input: {
  providerRule: TRule;
  canonicalSourceType: EvaluatorBusinessRuleSourceType;
  validatedSourceRefIds: string[];
  matchedSources: CanonicalBusinessRuleSourceMetadata[];
  issues: BusinessRuleProvenanceIssue[];
  ledgerIdentity: string;
}): CanonicalBusinessRuleProvenanceResolution<TRule> {
  const providerRefIds = stableUniqueIds(input.providerRule.sourceRefIds ?? []);
  const canonicalRule = {
    ...input.providerRule,
    sourceType: input.canonicalSourceType,
    sourceRefIds: [...input.validatedSourceRefIds],
  } as CanonicalEvaluatorBusinessRule<TRule>;
  const canonicalized =
    input.providerRule.sourceType !== input.canonicalSourceType ||
    !sameStrings(providerRefIds, input.validatedSourceRefIds);
  return {
    ok: input.issues.length === 0,
    canonicalRule,
    issues: input.issues,
    matchedSources: input.matchedSources,
    trustedSourceLedgerIdentity: input.ledgerIdentity,
    canonicalized,
    demotedToAiProposed:
      input.canonicalSourceType === "ai_proposed" &&
      (input.providerRule.sourceType !== "ai_proposed" || providerRefIds.length > 0),
  };
}

function provenanceIssue(input: {
  code: BusinessRuleProvenanceIssueCode;
  issueClass: BusinessRuleProvenanceIssue["issueClass"];
  providerRule: ProviderEvaluatorBusinessRule;
  sourceRefId?: string;
  safeMessage: string;
}): BusinessRuleProvenanceIssue {
  return {
    code: input.code,
    issueClass: input.issueClass,
    ruleId: input.providerRule.id,
    providerSourceType: input.providerRule.sourceType,
    canonicalSourceType: "ai_proposed",
    ...(input.sourceRefId ? { sourceRefId: input.sourceRefId } : {}),
    safeMessage: input.safeMessage,
  };
}

function canonicalLedgerEntry(
  entry: TrustedEvaluatorSourceLedgerEntry
): TrustedEvaluatorSourceLedgerEntry {
  return {
    id: normalizeIdentityString(entry.id),
    sourceType: entry.sourceType,
    sourcePath: normalizeIdentityString(entry.sourcePath),
    statement: normalizeIdentityString(entry.statement),
  };
}

function compareCanonicalLedgerEntries(
  left: TrustedEvaluatorSourceLedgerEntry,
  right: TrustedEvaluatorSourceLedgerEntry
) {
  const leftKey = [left.id, left.sourceType, left.sourcePath, left.statement].join(
    "\u0000"
  );
  const rightKey = [
    right.id,
    right.sourceType,
    right.sourcePath,
    right.statement,
  ].join("\u0000");
  return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
}

function isValidTrustedLedgerEntry(
  entry: TrustedEvaluatorSourceLedgerEntry | undefined
): entry is TrustedEvaluatorSourceLedgerEntry {
  return Boolean(
    entry &&
      entry.id &&
      entry.sourcePath &&
      entry.statement &&
      (TRUSTED_EVALUATOR_SOURCE_TYPES as readonly string[]).includes(
        entry.sourceType
      )
  );
}

function sourceMetadata(
  entry: TrustedEvaluatorSourceLedgerEntry
): CanonicalBusinessRuleSourceMetadata {
  return {
    id: entry.id,
    sourceType: entry.sourceType,
    sourcePath: entry.sourcePath,
  };
}

function stableUniqueIds(values: readonly string[]) {
  const output: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const normalized = normalizeIdentityString(value);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    output.push(normalized);
  }
  return output;
}

function sameStrings(left: readonly string[], right: readonly string[]) {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function scalarGroundingText(value: unknown) {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }
  return null;
}

function hasConservativeSourceGrounding(candidate: string, source: string) {
  const candidateNormalized = normalizeGroundingText(candidate);
  const sourceNormalized = normalizeGroundingText(source);
  if (!candidateNormalized || !sourceNormalized) return false;
  if (candidateNormalized === sourceNormalized) return true;

  const candidateTokens = groundingTokenSet(candidateNormalized);
  const sourceTokens = groundingTokenSet(sourceNormalized);
  const smallerTokenCount = Math.min(candidateTokens.size, sourceTokens.size);
  if (
    Math.min(candidateNormalized.length, sourceNormalized.length) >=
      BUSINESS_RULE_SOURCE_GROUNDING_THRESHOLDS.minimumContainedCharacters &&
    smallerTokenCount >=
      BUSINESS_RULE_SOURCE_GROUNDING_THRESHOLDS.minimumContainedTokens &&
    (candidateNormalized.includes(sourceNormalized) ||
      sourceNormalized.includes(candidateNormalized))
  ) {
    return true;
  }
  if (
    smallerTokenCount <
    BUSINESS_RULE_SOURCE_GROUNDING_THRESHOLDS.minimumOverlapTokens
  ) {
    return false;
  }
  let intersection = 0;
  for (const token of candidateTokens) {
    if (sourceTokens.has(token)) intersection += 1;
  }
  const containment = intersection / smallerTokenCount;
  const union = new Set([...candidateTokens, ...sourceTokens]).size;
  const jaccard = union > 0 ? intersection / union : 0;
  return (
    containment >=
      BUSINESS_RULE_SOURCE_GROUNDING_THRESHOLDS.minimumTokenContainment &&
    jaccard >= BUSINESS_RULE_SOURCE_GROUNDING_THRESHOLDS.minimumTokenJaccard
  );
}

function groundingTokenSet(value: string) {
  return new Set(value.split(" ").filter((token) => token.length >= 2));
}

function normalizeIdentityString(value: string) {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ");
}

function normalizeGroundingText(value: string) {
  return foldTurkish(value.normalize("NFKC").toLocaleLowerCase("tr-TR"))
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function foldTurkish(value: string) {
  return value
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");
}
