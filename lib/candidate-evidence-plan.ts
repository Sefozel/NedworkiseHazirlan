import {
  CANDIDATE_EVIDENCE_ABSOLUTE_MAX,
  normalizeCandidateEvidenceModality,
  type CandidateEvidenceBudgetProfile,
} from "@/lib/candidate-evidence-budget";
import {
  CANDIDATE_EVIDENCE_MODALITIES,
  normalizeArtifactContractPolicyText as normalizeArtifactPolicyText,
  resolveNormalizedArtifactContract,
  useLegacyArtifactPolicyCompatibility,
  type CandidateEvidenceModality,
} from "@/lib/artifact-contract-registry";
import { buildCandidateEvidenceIndex } from "@/lib/evaluator-integrity";

export { CANDIDATE_EVIDENCE_MODALITIES };
export type { CandidateEvidenceModality };

export const CANDIDATE_EVIDENCE_REDUNDANCY_VERSION =
  "candidate-evidence-redundancy-v1" as const;

export const CANDIDATE_EVIDENCE_PLAN_ISSUE_CODES = [
  "CANDIDATE_EVIDENCE_BUDGET_EXCEEDED",
  "CANDIDATE_EVIDENCE_ABSOLUTE_MAX_EXCEEDED",
  "CANDIDATE_EVIDENCE_MINIMUM_CORE_UNSATISFIED",
  "ARTIFACT_EXACT_DUPLICATE",
  "ARTIFACT_SEMANTIC_REDUNDANCY",
  "ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING",
  "ARTIFACT_SUPPORTING_EVIDENCE_NOT_JUSTIFIED",
  "REQUIRED_EVIDENCE_MODALITY_MISSING",
  "QUESTION_CORE_EVIDENCE_UNAVAILABLE",
  "EVALUATOR_SUPPORTING_EVIDENCE_ONLY",
] as const;

export type CandidateEvidencePlanIssueCode =
  (typeof CANDIDATE_EVIDENCE_PLAN_ISSUE_CODES)[number];

export const CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS = {
  highOverlapThreshold: 0.82,
  minimumComparableAtomCount: 3,
  textContainmentThreshold: 0.86,
  textJaccardThreshold: 0.72,
  minimumTextTokenCount: 8,
} as const;

export type CandidateEvidenceTier = "core" | "supporting" | "redundant";

export type CandidateEvidenceAtomKind =
  | "identifier"
  | "token"
  | "line"
  | "field_value"
  | "number"
  | "boolean";

/**
 * An atom contains normalized candidate-visible evidence only. Callers should
 * never persist atom values in telemetry; validation issues deliberately expose
 * artifact/field identities rather than this value.
 */
export type CandidateEvidenceAtom = {
  id: string;
  kind: CandidateEvidenceAtomKind;
  normalizedValue: string;
  fieldId: string;
  comparable: boolean;
};

export type CandidateEvidenceSurfaceArtifact = {
  id: string;
  type: string;
  subtype?: string | null;
  title?: string | null;
  description?: string | null;
  fileName?: string | null;
  languageOrFormat?: string | null;
  candidateVisible?: boolean | null;
  content: unknown;
};

export type CandidateEvidenceSurfaceQuestion = {
  id: string;
  required?: boolean | null;
  relevantArtifactIds?: readonly string[] | null;
  referencedArtifactIds?: readonly string[] | null;
};

/**
 * This is intentionally the P1.3 projected surface rather than a raw AI work
 * pack. No hidden/evaluator-only field is reprojected in this module.
 */
export type CandidateEvidenceSurface = {
  artifacts: readonly CandidateEvidenceSurfaceArtifact[];
  questions: readonly CandidateEvidenceSurfaceQuestion[];
};

export type CandidateEvidenceWorkPackSurface = {
  artifacts: readonly CandidateEvidenceSurfaceArtifact[];
  answerSections: readonly CandidateEvidenceSurfaceQuestion[];
};

export type CandidateEvidenceEvaluatorRef = {
  artifactId: string;
  fieldId: string;
};

export type CandidateEvidenceEvaluatorSurface = {
  answerSectionRubric: readonly {
    answerSectionId: string;
    measuredCapabilityIds: readonly string[];
    criteria: readonly {
      id: string;
      capabilityId: string;
      evidenceRefs: readonly CandidateEvidenceEvaluatorRef[];
    }[];
  }[];
  expectedFindings?: readonly {
    id: string;
    requiredEvidenceRefs: readonly CandidateEvidenceEvaluatorRef[];
  }[];
};

export type CandidateEvidenceArtifactContribution = {
  artifactId: string;
  modality: CandidateEvidenceModality;
  supportedQuestionIds: string[];
  supportedCapabilityIds: string[];
  evidenceFieldIds: string[];
  uniqueEvidenceAtomCount: number;
  totalEvidenceAtomCount: number;
  uniqueContributionRatio: number;
  requiredByMaterialContract: boolean;
  soleEvidenceForQuestionIds: string[];
  evidenceTier: CandidateEvidenceTier;
  /** 1 is the highest deterministic evidence-value rank. */
  priority: number;
};

export type CandidateEvidenceQuestionCoverage = {
  questionId: string;
  coreArtifactIds: string[];
  supportingArtifactIds: string[];
};

export type CandidateEvidencePlan = {
  version: typeof CANDIDATE_EVIDENCE_REDUNDANCY_VERSION;
  budgetProfile: CandidateEvidenceBudgetProfile;
  coreArtifactIds: string[];
  supportingArtifactIds: string[];
  redundantArtifactIds: string[];
  artifactContributions: CandidateEvidenceArtifactContribution[];
  questionCoverage: CandidateEvidenceQuestionCoverage[];
};

export type CandidateEvidencePlanIssue = {
  code: CandidateEvidencePlanIssueCode;
  issueClass:
    | "budget"
    | "duplicate"
    | "redundancy"
    | "contribution"
    | "supporting"
    | "modality"
    | "solvability"
    | "evaluator";
  artifactId?: string;
  relatedArtifactId?: string;
  questionId?: string;
  criterionId?: string;
  expectedFindingId?: string;
  modality?: string;
  count?: number;
  budgetProfile?: CandidateEvidenceBudgetProfile["profileId"];
  overlapRatio?: number;
  contributionRatio?: number;
  safeMessage: string;
};

type CandidateEvidencePlanInputBase = {
  budgetProfile: CandidateEvidenceBudgetProfile;
  evaluatorPack?: CandidateEvidenceEvaluatorSurface | null;
};

/** Accepts either a pre-hash P1.3 projection or a compiled candidate pack. */
export type CandidateEvidencePlanInput = CandidateEvidencePlanInputBase &
  (
    | {
        candidateSurface: CandidateEvidenceSurface;
        candidatePack?: never;
        artifacts?: never;
        questions?: never;
      }
    | {
        candidatePack: CandidateEvidenceWorkPackSurface;
        candidateSurface?: never;
        artifacts?: never;
        questions?: never;
      }
    | {
        artifacts: readonly CandidateEvidenceSurfaceArtifact[];
        questions: readonly CandidateEvidenceSurfaceQuestion[];
        candidateSurface?: never;
        candidatePack?: never;
      }
  );

export type CandidateEvidencePlanValidationInput = CandidateEvidencePlanInput & {
  plan: CandidateEvidencePlan;
};

export type CandidateEvidencePlanValidationResult = {
  ok: boolean;
  issues: CandidateEvidencePlanIssue[];
};

export type CandidateEvidencePlanBuildResult =
  CandidateEvidencePlanValidationResult & {
    plan: CandidateEvidencePlan;
  };

type ArtifactAnalysis = {
  artifact: CandidateEvidenceSurfaceArtifact;
  modality: CandidateEvidenceModality;
  modalityEvidenceValid: boolean;
  atoms: CandidateEvidenceAtom[];
  comparableAtomIds: ReadonlySet<string>;
  textTokens: ReadonlySet<string>;
  normalizedContent: string;
  evidenceFieldIds: string[];
  supportedQuestionIds: string[];
  requiredQuestionIds: string[];
  supportedCapabilityIds: string[];
  evaluatorReferenceCount: number;
  platforms: ReadonlySet<string>;
  summaryLike: boolean;
  uniqueEvidenceAtomCount: number;
  uniqueContributionRatio: number;
  requiredByMaterialContract: boolean;
  soleEvidenceForQuestionIds: string[];
  soleCapabilityEvidence: boolean;
  independentCorroboration: boolean;
  evidenceTier: CandidateEvidenceTier;
};

type RedundancyPair = {
  code: "ARTIFACT_EXACT_DUPLICATE" | "ARTIFACT_SEMANTIC_REDUNDANCY";
  keptArtifactId: string;
  redundantArtifactId: string;
  overlapRatio: number;
};

const TOKEN_STOP_WORDS = new Set([
  "about",
  "after",
  "again",
  "artifact",
  "audit",
  "before",
  "behavior",
  "candidate",
  "card",
  "component",
  "current",
  "decision",
  "description",
  "evidence",
  "from",
  "impact",
  "issue",
  "material",
  "notes",
  "operation",
  "priority",
  "problem",
  "remains",
  "result",
  "severity",
  "state",
  "status",
  "summary",
  "table",
  "that",
  "this",
  "value",
  "with",
  "aday",
  "ayni",
  "bilesen",
  "bulgu",
  "davranis",
  "deger",
  "durum",
  "etki",
  "guncel",
  "icin",
  "kanit",
  "kart",
  "materyal",
  "not",
  "oncelik",
  "ozet",
  "sorun",
  "tablo",
  "tekrar",
]);

const PLATFORM_ALIASES: Readonly<Record<string, string>> = {
  android: "android",
  desktop: "desktop",
  ios: "ios",
  iphone: "ios",
  laptop: "desktop",
  mobile: "mobile",
  telefon: "mobile",
  tablet: "tablet",
  web: "web",
};

const TRANSPORT_FIELD_IDS = new Set(["kind", "id", "cells", "cellValue"]);

function stableTextOrder(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function uniqueSorted(values: readonly string[]) {
  return [...new Set(values.filter((value) => value.trim().length > 0))].sort(
    stableTextOrder
  );
}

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

function normalizedFieldId(value: string) {
  return normalizeArtifactPolicyText(value).replace(/ /g, "_");
}

function comparableWordTokens(value: string) {
  return normalizeArtifactPolicyText(value)
    .split(" ")
    .filter(
      (token) =>
        token.length >= 3 &&
        !TOKEN_STOP_WORDS.has(token) &&
        !/^\d{1,2}$/u.test(token)
    );
}

function structuredTokens(value: string) {
  const tokens = value.normalize("NFKC").match(
    /[\p{L}\p{N}]+(?:[-_:.\/][\p{L}\p{N}]+)+/gu
  );
  return (tokens ?? [])
    .map((token) => token.toLocaleLowerCase("tr-TR"))
    .filter((token) => token.length >= 4);
}

function addAtom(
  atoms: Map<string, CandidateEvidenceAtom>,
  atom: Omit<CandidateEvidenceAtom, "id">
) {
  if (!atom.normalizedValue) return;
  const id = `${atom.kind}:${atom.normalizedValue}`;
  if (atoms.has(id)) return;
  atoms.set(id, { ...atom, id });
}

function addStringAtoms(
  atoms: Map<string, CandidateEvidenceAtom>,
  value: string,
  fieldId: string,
  modality: CandidateEvidenceModality
) {
  const normalized = normalizeArtifactPolicyText(value);
  if (!normalized) return;

  for (const token of structuredTokens(value)) {
    addAtom(atoms, {
      kind: "identifier",
      normalizedValue: token,
      fieldId,
      comparable: true,
    });
  }
  for (const token of comparableWordTokens(value)) {
    addAtom(atoms, {
      kind: "token",
      normalizedValue: token,
      fieldId,
      comparable: true,
    });
  }

  const words = normalized.split(" ");
  if (words.length <= 5 && normalized.length <= 80) {
    addAtom(atoms, {
      kind: "field_value",
      normalizedValue: `${fieldId}=${normalized}`,
      fieldId,
      comparable: false,
    });
  }

  if (modality === "source_code") {
    for (const line of value.split(/\r?\n/u)) {
      const normalizedLine = normalizeArtifactPolicyText(line);
      if (normalizedLine.length < 8) continue;
      addAtom(atoms, {
        kind: "line",
        normalizedValue: normalizedLine,
        fieldId,
        comparable: true,
      });
    }
  }
}

/** Build deterministic atoms from candidate-projected content only. */
export function buildCandidateEvidenceAtoms(
  artifact: CandidateEvidenceSurfaceArtifact
): CandidateEvidenceAtom[] {
  const modality = classifyCandidateEvidenceModality(artifact);
  const atoms = new Map<string, CandidateEvidenceAtom>();
  const seen = new WeakSet<object>();

  const visit = (
    value: unknown,
    fieldId: string,
    path: readonly (string | number)[]
  ) => {
    if (typeof value === "string") {
      addStringAtoms(atoms, value, fieldId, modality);
      return;
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      addAtom(atoms, {
        kind: "number",
        normalizedValue: String(value),
        fieldId,
        comparable: true,
      });
      addAtom(atoms, {
        kind: "field_value",
        normalizedValue: `${fieldId}=${String(value)}`,
        fieldId,
        comparable: false,
      });
      return;
    }
    if (typeof value === "boolean") {
      addAtom(atoms, {
        kind: "boolean",
        normalizedValue: `${fieldId}=${String(value)}`,
        fieldId,
        comparable: false,
      });
      return;
    }
    if (!value || typeof value !== "object") return;
    if (seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach((entry, index) => visit(entry, fieldId, [...path, index]));
      return;
    }
    if (!isPlainObject(value)) return;
    for (const key of Object.keys(value).sort(stableTextOrder)) {
      const entry = value[key];
      if (!isMeaningful(entry) || key === "kind") continue;
      const rootFieldId = path.length === 0 ? key : fieldId || key;
      visit(entry, rootFieldId, [...path, key]);
    }
  };

  visit(artifact.content, "content", []);
  return [...atoms.values()].sort((left, right) => stableTextOrder(left.id, right.id));
}

function objectKind(content: unknown) {
  if (!isPlainObject(content)) return "";
  return typeof content.kind === "string" ? content.kind : "";
}

function contentRecord(
  artifact: CandidateEvidenceSurfaceArtifact
): Record<string, unknown> {
  return isPlainObject(artifact.content) ? artifact.content : {};
}

function meaningfulString(value: unknown, minimumLength = 1) {
  return typeof value === "string" && value.trim().length >= minimumLength;
}

function nonEmptyArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value.filter(isMeaningful) : [];
}

function recordHasAnyMeaningfulField(
  value: unknown,
  fieldIds: readonly string[]
) {
  return (
    isPlainObject(value) &&
    fieldIds.some((fieldId) => isMeaningful(value[fieldId]))
  );
}

/**
 * A model-authored type/kind is only a routing hint. Raw modalities must also
 * expose deterministic, modality-specific candidate evidence before they can
 * satisfy a required-modality or distinct-modality contribution.
 */
export function hasCandidateEvidenceModalitySignature(
  artifact: CandidateEvidenceSurfaceArtifact,
  modality: CandidateEvidenceModality =
    classifyCandidateEvidenceModality(artifact)
): boolean {
  const content = contentRecord(artifact);

  if (modality === "source_code") {
    return meaningfulString(content.code, 8);
  }
  if (modality === "screen_render") {
    return [
      content.visibleElements,
      content.states,
      content.cards,
      content.stateCards,
      content.layoutBlocks,
      content.platformDifferences,
    ].some((value) => nonEmptyArray(value).length > 0);
  }
  if (modality === "api_trace") {
    const hasContractIdentity =
      meaningfulString(content.method) && meaningfulString(content.path);
    const hasContractBody = [
      content.query,
      content.request,
      content.requestSchema,
      content.successResponse,
      content.successResponseSchema,
      content.errorResponse,
      content.errorResponseSchema,
      content.responseBody,
    ].some(isMeaningful);
    const hasObservedExchange =
      recordHasAnyMeaningfulField(content, [
        "operationId",
        "requestId",
        "correlationId",
      ]) &&
      recordHasAnyMeaningfulField(content, [
        "requestStatus",
        "responseStatus",
        "status",
        "responseBody",
        "observedValue",
      ]);
    return Boolean((hasContractIdentity && hasContractBody) || hasObservedExchange);
  }
  if (modality === "state_trace") {
    return (
      nonEmptyArray(content.states).length > 0 ||
      (recordHasAnyMeaningfulField(content, ["transitionId", "operationId"]) &&
        recordHasAnyMeaningfulField(content, [
          "before",
          "after",
          "stateBefore",
          "stateAfter",
        ]))
    );
  }
  if (modality === "event_log") {
    const structuredLines = [
      ...nonEmptyArray(content.logLines),
      ...nonEmptyArray(content.timelineEvents),
    ];
    const hasStructuredLine = structuredLines.some(
      (line) =>
        recordHasAnyMeaningfulField(line, [
          "message",
          "rawMessage",
          "event",
          "eventName",
          "action",
        ]) &&
        recordHasAnyMeaningfulField(line, [
          "timestamp",
          "time",
          "correlationId",
          "requestId",
          "level",
        ])
    );
    const hasInlineEvent =
      recordHasAnyMeaningfulField(content, [
        "message",
        "rawMessage",
        "event",
        "eventName",
        "action",
      ]) &&
      recordHasAnyMeaningfulField(content, [
        "timestamp",
        "time",
        "correlationId",
        "requestId",
        "level",
      ]);
    return hasStructuredLine || hasInlineEvent;
  }
  if (modality === "failing_test") {
    if (artifact.type === "repro_observation") {
      return nonEmptyArray(content.reproObservations).some(
        (observation) =>
          recordHasAnyMeaningfulField(observation, [
            "observationId",
            "input",
            "steps",
          ]) &&
          recordHasAnyMeaningfulField(observation, ["observedBehavior"])
      );
    }
    const hasStructuredCase = nonEmptyArray(content.testCases).some(
      (testCase) =>
        recordHasAnyMeaningfulField(testCase, [
          "expected",
          "expectedValue",
          "assertion",
        ]) &&
        recordHasAnyMeaningfulField(testCase, [
          "id",
          "testName",
          "input",
          "observed",
          "observedValue",
          "failureLocation",
        ])
    );
    const hasInlineFailure =
      recordHasAnyMeaningfulField(content, [
        "testName",
        "assertion",
        "failureLocation",
      ]) &&
      recordHasAnyMeaningfulField(content, [
        "expected",
        "expectedValue",
        "observed",
        "observedValue",
      ]);
    return hasStructuredCase || hasInlineFailure;
  }
  if (modality === "data_table") {
    return (
      nonEmptyArray(content.columns).length > 0 &&
      nonEmptyArray(content.rows).length > 0
    );
  }
  if (modality === "schema_configuration") {
    return (
      nonEmptyArray(content.tables).length > 0 ||
      nonEmptyArray(content.configurationEntries).length > 0 ||
      nonEmptyArray(content.architectureComponents).length > 0
    );
  }

  // Summary/document/other modalities are not allowed to impersonate a raw
  // modality, but they can still contribute meaningful neutral context.
  return isMeaningful(artifact.content);
}

function modalityHaystack(artifact: CandidateEvidenceSurfaceArtifact) {
  return normalizeCandidateEvidenceModality(
    [
      artifact.type,
      artifact.subtype ?? "",
      objectKind(artifact.content),
    ].join(" ")
  ).replace(/_/g, " ");
}

function classifyLegacyCandidateEvidenceModality(
  artifact: CandidateEvidenceSurfaceArtifact
): CandidateEvidenceModality {
  const type = normalizeCandidateEvidenceModality(artifact.type).replace(
    /_/g,
    " "
  );
  const subtype = normalizeCandidateEvidenceModality(
    artifact.subtype ?? ""
  ).replace(/_/g, " ");
  const kind = normalizeCandidateEvidenceModality(
    objectKind(artifact.content)
  ).replace(/_/g, " ");
  const value = modalityHaystack(artifact);

  // The typed artifact family and typed content kind have precedence over
  // generic subtype words such as "validation". Otherwise source-code form
  // validation, API validation contracts and validation tables become tests.
  if (/^(?:source code|code)$/u.test(type) || kind === "source code") {
    return "source_code";
  }
  if (/^(?:testing|test cases)$/u.test(type) || kind === "test cases") {
    return "failing_test";
  }
  if (/^(?:api|api contract)$/u.test(type) || kind === "api contract") {
    return "api_trace";
  }
  if (/^(?:data|data table)$/u.test(type) || kind === "data table") {
    return "data_table";
  }
  if (
    /^(?:screen mock|wireframe cards|ui ux)$/u.test(type) ||
    /^(?:screen mock|wireframe cards)$/u.test(kind)
  ) {
    return "screen_render";
  }
  if (
    /\b(?:state transition|state trace|store transition|reducer transition)\b/u.test(
      `${kind} ${subtype}`
    )
  ) {
    return "state_trace";
  }
  if (
    /^(?:observability|logs|log|incident timeline)$/u.test(type) ||
    /^(?:logs|event log|incident timeline)$/u.test(kind)
  ) {
    return "event_log";
  }
  if (/^(?:database|infrastructure)$/u.test(type)) {
    return "schema_configuration";
  }
  if (
    /^(?:state cards)$/u.test(type) ||
    kind === "state cards"
  ) {
    return "screen_render";
  }
  if (
    /^(?:component audit|accessibility issue cards|decision board)$/u.test(type) ||
    /^(?:component audit|accessibility issue cards|decision board)$/u.test(kind)
  ) {
    return "derived_summary";
  }
  if (/^(?:document|product research)$/u.test(type)) {
    return "document_context";
  }

  if (/\b(?:test|tests|testing|assertion|failing|failure|validation)\b/u.test(value)) {
    return "failing_test";
  }
  if (/\b(?:source code|source|code|tsx|typescript|javascript|python|sql)\b/u.test(value)) {
    return "source_code";
  }
  if (/\b(?:api|http|request|response|endpoint|graphql)\b/u.test(value)) {
    return "api_trace";
  }
  if (/\b(?:state transition|state trace|store|reducer|transition)\b/u.test(value)) {
    return "state_trace";
  }
  if (/\b(?:logs|log|event log|observability|incident timeline|timeline|trace)\b/u.test(value)) {
    return "event_log";
  }
  if (/\b(?:screen|render|screen mock|wireframe|viewport|state cards|ui ux)\b/u.test(value)) {
    return "screen_render";
  }
  if (/\b(?:data|data table|table|dataset|csv|spreadsheet)\b/u.test(value)) {
    return "data_table";
  }
  if (/\b(?:schema|configuration|config|database|infrastructure)\b/u.test(value)) {
    return "schema_configuration";
  }
  if (/\b(?:component audit|accessibility issue cards|decision board|summary|audit)\b/u.test(value)) {
    return "derived_summary";
  }
  if (/\b(?:document|product_research|requirement|brief)\b/u.test(value)) {
    return "document_context";
  }
  return "other";
}

/** Artifact/model tier claims are intentionally not accepted as input. */
export function classifyCandidateEvidenceModality(
  artifact: CandidateEvidenceSurfaceArtifact
): CandidateEvidenceModality {
  const contract = resolveNormalizedArtifactContract(artifact.type);
  if (contract && !useLegacyArtifactPolicyCompatibility(contract)) {
    return contract.evidence.modalities[0] ?? "other";
  }
  return classifyLegacyCandidateEvidenceModality(artifact);
}

function normalizeRequiredModality(value: string): CandidateEvidenceModality | string {
  const normalized = normalizeCandidateEvidenceModality(value).replace(/_/g, " ");
  if (/\b(?:source code|code|current source code)\b/u.test(normalized)) {
    return "source_code";
  }
  if (/\b(?:screen|screen render|render|current render)\b/u.test(normalized)) {
    return "screen_render";
  }
  if (/\b(?:api|api trace|request response)\b/u.test(normalized)) {
    return "api_trace";
  }
  if (/\b(?:state|state trace|state transition)\b/u.test(normalized)) {
    return "state_trace";
  }
  if (/\b(?:event log|logs|log|observability)\b/u.test(normalized)) {
    return "event_log";
  }
  if (/\b(?:test|testing|failing test|validation evidence)\b/u.test(normalized)) {
    return "failing_test";
  }
  if (/\b(?:data|data table|table)\b/u.test(normalized)) return "data_table";
  if (/\b(?:schema|configuration|schema configuration)\b/u.test(normalized)) {
    return "schema_configuration";
  }
  return normalized;
}

function normalizeCanonicalContent(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === "string") return normalizeArtifactPolicyText(value);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) {
    if (seen.has(value)) return "[circular]";
    seen.add(value);
    return value.map((entry) => normalizeCanonicalContent(entry, seen));
  }
  if (!isPlainObject(value)) return String(value ?? "");
  if (seen.has(value)) return "[circular]";
  seen.add(value);
  return Object.fromEntries(
    Object.keys(value)
      .sort(stableTextOrder)
      .filter((key) => value[key] !== undefined)
      .map((key) => [key, normalizeCanonicalContent(value[key], seen)])
  );
}

/** Artifact title/fileName are not part of the projected-content identity. */
export function buildNormalizedProjectedContentIdentity(
  artifact: CandidateEvidenceSurfaceArtifact
) {
  return JSON.stringify(normalizeCanonicalContent(artifact.content));
}

function collectTextTokens(artifact: CandidateEvidenceSurfaceArtifact) {
  const tokens = new Set<string>();
  const seen = new WeakSet<object>();
  const visit = (value: unknown) => {
    if (typeof value === "string") {
      comparableWordTokens(value).forEach((token) => tokens.add(token));
      structuredTokens(value).forEach((token) => tokens.add(token));
      return;
    }
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (isPlainObject(value)) Object.values(value).forEach(visit);
  };
  visit(artifact.content);
  if (artifact.description) comparableWordTokens(artifact.description).forEach((token) => tokens.add(token));
  return tokens;
}

function collectPlatforms(artifact: CandidateEvidenceSurfaceArtifact) {
  const platforms = new Set<string>();
  const seen = new WeakSet<object>();
  const visit = (value: unknown) => {
    if (typeof value === "string") {
      for (const token of normalizeArtifactPolicyText(value).split(" ")) {
        const platform = PLATFORM_ALIASES[token];
        if (platform) platforms.add(platform);
      }
      return;
    }
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (isPlainObject(value)) Object.values(value).forEach(visit);
  };
  visit(artifact.content);
  return platforms;
}

function isSummaryLikeArtifact(
  artifact: CandidateEvidenceSurfaceArtifact,
  modality: CandidateEvidenceModality
) {
  if (modality === "derived_summary") return true;
  const value = modalityHaystack(artifact);
  return /\b(?:state cards|component audit|accessibility issue cards|decision board|summary|audit)\b/u.test(
    value
  );
}

function setOverlap(left: ReadonlySet<string>, right: ReadonlySet<string>) {
  let intersection = 0;
  for (const value of left) if (right.has(value)) intersection += 1;
  const smaller = Math.min(left.size, right.size);
  const union = new Set([...left, ...right]).size;
  return {
    intersection,
    smaller,
    containment: smaller > 0 ? intersection / smaller : 0,
    jaccard: union > 0 ? intersection / union : 0,
  };
}

function directionalEvidenceContainment(
  evidence: Pick<ArtifactAnalysis, "comparableAtomIds" | "textTokens">,
  availableAtoms: ReadonlySet<string>,
  availableTextTokens: ReadonlySet<string>
) {
  const atomIntersection = setOverlap(
    evidence.comparableAtomIds,
    availableAtoms
  ).intersection;
  const textOverlap = setOverlap(evidence.textTokens, availableTextTokens);
  const atomContainment = evidence.comparableAtomIds.size
    ? atomIntersection / evidence.comparableAtomIds.size
    : 0;
  const textContainment = evidence.textTokens.size
    ? textOverlap.intersection / evidence.textTokens.size
    : 0;
  const atomContained =
    evidence.comparableAtomIds.size >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.minimumComparableAtomCount &&
    atomContainment >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.highOverlapThreshold;
  const textContained =
    evidence.textTokens.size >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.minimumTextTokenCount &&
    textContainment >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.textContainmentThreshold &&
    textOverlap.jaccard >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.textJaccardThreshold;
  return {
    contained: atomContained || textContained,
    overlapRatio: Math.max(atomContainment, textContainment),
  };
}

function sameStringSet(left: readonly string[], right: readonly string[]) {
  if (left.length !== right.length) return false;
  return left.every((value, index) => value === right[index]);
}

function hasDistinctPlatformEvidence(left: ArtifactAnalysis, right: ArtifactAnalysis) {
  if (left.modality !== "screen_render" || right.modality !== "screen_render") {
    return false;
  }
  if (left.platforms.size === 0 || right.platforms.size === 0) return false;
  for (const platform of left.platforms) {
    if (right.platforms.has(platform)) return false;
  }
  return true;
}

function semanticOverlap(left: ArtifactAnalysis, right: ArtifactAnalysis) {
  if (!sameStringSet(left.requiredQuestionIds, right.requiredQuestionIds)) {
    return { redundant: false, overlapRatio: 0 };
  }
  if (hasDistinctPlatformEvidence(left, right)) {
    return { redundant: false, overlapRatio: 0 };
  }

  const atomMetrics = setOverlap(left.comparableAtomIds, right.comparableAtomIds);
  const textMetrics = setOverlap(left.textTokens, right.textTokens);
  const sameModality = left.modality === right.modality;
  const derivedCrossShape =
    left.summaryLike !== right.summaryLike && (left.summaryLike || right.summaryLike);
  const modalityEligible = sameModality || derivedCrossShape;
  if (!modalityEligible) return { redundant: false, overlapRatio: 0 };

  const atomRedundant =
    atomMetrics.smaller >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.minimumComparableAtomCount &&
    atomMetrics.containment >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.highOverlapThreshold;
  const textRedundant =
    textMetrics.smaller >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.minimumTextTokenCount &&
    textMetrics.containment >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.textContainmentThreshold &&
    textMetrics.jaccard >=
      CANDIDATE_EVIDENCE_OVERLAP_THRESHOLDS.textJaccardThreshold;
  return {
    redundant: atomRedundant || textRedundant,
    overlapRatio: Math.max(atomMetrics.containment, textMetrics.containment),
  };
}

/**
 * A derived card/audit can restate a coherent bundle assembled from multiple
 * raw artifacts even when no single source clears the pairwise threshold. This
 * catches, for example, one state-card summary of separate desktop and tablet
 * captures without treating the two platform captures as duplicates of each
 * other.
 */
function groupedSummaryOverlap(
  summary: ArtifactAnalysis,
  candidates: readonly ArtifactAnalysis[]
) {
  if (!summary.summaryLike || summary.requiredQuestionIds.length === 0) {
    return { redundant: false, overlapRatio: 0, sources: [] as ArtifactAnalysis[] };
  }
  const eligibleSources = candidates.filter((candidate) => {
    if (candidate.artifact.id === summary.artifact.id || candidate.summaryLike) {
      return false;
    }
    if (
      summary.modality !== "derived_summary" &&
      candidate.modality !== summary.modality
    ) {
      return false;
    }
    return sharesRequiredQuestion(summary, candidate);
  });
  if (eligibleSources.length < 2) {
    return { redundant: false, overlapRatio: 0, sources: [] as ArtifactAnalysis[] };
  }
  const coversQuestions = summary.requiredQuestionIds.every((questionId) =>
    eligibleSources.some((source) =>
      source.requiredQuestionIds.includes(questionId)
    )
  );
  if (!coversQuestions) {
    return { redundant: false, overlapRatio: 0, sources: [] as ArtifactAnalysis[] };
  }

  const atomUnion = new Set<string>();
  const textUnion = new Set<string>();
  for (const source of eligibleSources) {
    source.comparableAtomIds.forEach((atom) => atomUnion.add(atom));
    source.textTokens.forEach((token) => textUnion.add(token));
  }
  const contributingSources = eligibleSources.filter((source) => {
    const atomMatch = setOverlap(
      summary.comparableAtomIds,
      source.comparableAtomIds
    ).intersection;
    const textMatch = setOverlap(summary.textTokens, source.textTokens).intersection;
    return atomMatch > 0 || textMatch > 0;
  });
  if (contributingSources.length < 2) {
    return { redundant: false, overlapRatio: 0, sources: [] as ArtifactAnalysis[] };
  }

  const containment = directionalEvidenceContainment(
    summary,
    atomUnion,
    textUnion
  );
  return {
    redundant: containment.contained,
    overlapRatio: containment.overlapRatio,
    sources: contributingSources,
  };
}

function evaluatorMaps(
  evaluatorPack: CandidateEvidenceEvaluatorSurface | null | undefined
) {
  const capabilityIdsByArtifact = new Map<string, Set<string>>();
  const referenceCountByArtifact = new Map<string, number>();
  if (!evaluatorPack) return { capabilityIdsByArtifact, referenceCountByArtifact };
  for (const section of evaluatorPack.answerSectionRubric) {
    for (const criterion of section.criteria) {
      for (const ref of criterion.evidenceRefs) {
        const capabilities = capabilityIdsByArtifact.get(ref.artifactId) ?? new Set();
        capabilities.add(criterion.capabilityId);
        capabilityIdsByArtifact.set(ref.artifactId, capabilities);
        referenceCountByArtifact.set(
          ref.artifactId,
          (referenceCountByArtifact.get(ref.artifactId) ?? 0) + 1
        );
      }
    }
  }
  for (const finding of evaluatorPack.expectedFindings ?? []) {
    for (const ref of finding.requiredEvidenceRefs) {
      referenceCountByArtifact.set(
        ref.artifactId,
        (referenceCountByArtifact.get(ref.artifactId) ?? 0) + 1
      );
    }
  }
  return { capabilityIdsByArtifact, referenceCountByArtifact };
}

function resolveCandidateSurface(input: CandidateEvidencePlanInput): CandidateEvidenceSurface {
  if ("candidateSurface" in input && input.candidateSurface) {
    return input.candidateSurface;
  }
  if ("candidatePack" in input && input.candidatePack) {
    return {
      artifacts: input.candidatePack.artifacts,
      questions: input.candidatePack.answerSections,
    };
  }
  return { artifacts: input.artifacts, questions: input.questions };
}

function candidateVisibleArtifacts(surface: CandidateEvidenceSurface) {
  return surface.artifacts
    .filter((artifact) => artifact.candidateVisible !== false)
    .slice()
    .sort((left, right) => stableTextOrder(left.id, right.id));
}

function questionArtifactIds(question: CandidateEvidenceSurfaceQuestion) {
  return uniqueSorted([
    ...(question.referencedArtifactIds ?? []),
    ...(question.relevantArtifactIds ?? []),
  ]);
}

function buildArtifactAnalysis(input: CandidateEvidencePlanInput) {
  const surface = resolveCandidateSurface(input);
  const artifacts = candidateVisibleArtifacts(surface);
  const questions = surface.questions.slice().sort((left, right) => stableTextOrder(left.id, right.id));
  const requiredQuestions = questions.filter((question) => question.required !== false);
  const questionIdsByArtifact = new Map<string, Set<string>>();
  const requiredQuestionIdsByArtifact = new Map<string, Set<string>>();
  for (const question of questions) {
    for (const artifactId of questionArtifactIds(question)) {
      const all = questionIdsByArtifact.get(artifactId) ?? new Set<string>();
      all.add(question.id);
      questionIdsByArtifact.set(artifactId, all);
      if (question.required !== false) {
        const required = requiredQuestionIdsByArtifact.get(artifactId) ?? new Set<string>();
        required.add(question.id);
        requiredQuestionIdsByArtifact.set(artifactId, required);
      }
    }
  }
  const evidenceIndex = buildCandidateEvidenceIndex({
    artifacts: artifacts.map((artifact) => ({
      id: artifact.id,
      type: artifact.type,
      content: artifact.content,
      candidateVisible: artifact.candidateVisible !== false,
    })),
  });
  const evaluator = evaluatorMaps(input.evaluatorPack);

  const analyses: ArtifactAnalysis[] = artifacts.map((artifact) => {
    const modality = classifyCandidateEvidenceModality(artifact);
    const atoms = buildCandidateEvidenceAtoms(artifact);
    const evidenceFieldIds = uniqueSorted([
      ...(evidenceIndex.artifactsById.get(artifact.id)?.projectedFieldIds ?? []),
    ]);
    return {
      artifact,
      modality,
      modalityEvidenceValid: hasCandidateEvidenceModalitySignature(
        artifact,
        modality
      ),
      atoms,
      comparableAtomIds: new Set(
        atoms.filter((atom) => atom.comparable).map((atom) => atom.id)
      ),
      textTokens: collectTextTokens(artifact),
      normalizedContent: buildNormalizedProjectedContentIdentity(artifact),
      evidenceFieldIds,
      supportedQuestionIds: uniqueSorted([...(questionIdsByArtifact.get(artifact.id) ?? [])]),
      requiredQuestionIds: uniqueSorted([
        ...(requiredQuestionIdsByArtifact.get(artifact.id) ?? []),
      ]),
      supportedCapabilityIds: uniqueSorted([
        ...(evaluator.capabilityIdsByArtifact.get(artifact.id) ?? []),
      ]),
      evaluatorReferenceCount: evaluator.referenceCountByArtifact.get(artifact.id) ?? 0,
      platforms: collectPlatforms(artifact),
      summaryLike: isSummaryLikeArtifact(artifact, modality),
      uniqueEvidenceAtomCount: 0,
      uniqueContributionRatio: 0,
      requiredByMaterialContract: false,
      soleEvidenceForQuestionIds: [],
      soleCapabilityEvidence: false,
      independentCorroboration: false,
      evidenceTier: "supporting",
    };
  });
  return { surface, questions, requiredQuestions, analyses };
}

function preliminaryEvidenceOrder(
  requiredModalities: ReadonlySet<string>,
  left: ArtifactAnalysis,
  right: ArtifactAnalysis
) {
  const leftRequired =
    requiredModalities.has(left.modality) && left.modalityEvidenceValid ? 1 : 0;
  const rightRequired =
    requiredModalities.has(right.modality) && right.modalityEvidenceValid
      ? 1
      : 0;
  if (leftRequired !== rightRequired) {
    return rightRequired - leftRequired;
  }
  if (left.requiredQuestionIds.length !== right.requiredQuestionIds.length) {
    return right.requiredQuestionIds.length - left.requiredQuestionIds.length;
  }
  if (left.evaluatorReferenceCount !== right.evaluatorReferenceCount) {
    return right.evaluatorReferenceCount - left.evaluatorReferenceCount;
  }
  if (left.atoms.length !== right.atoms.length) return right.atoms.length - left.atoms.length;
  return stableTextOrder(left.artifact.id, right.artifact.id);
}

function identifyRedundancy(
  analyses: ArtifactAnalysis[],
  requiredModalities: ReadonlySet<string>
) {
  const ordered = analyses
    .slice()
    .sort((left, right) => preliminaryEvidenceOrder(requiredModalities, left, right));
  const kept: ArtifactAnalysis[] = [];
  const pairs: RedundancyPair[] = [];
  const redundantIds = new Set<string>();

  for (const candidate of ordered) {
    let redundantPair: RedundancyPair | null = null;
    for (const existing of kept) {
      if (candidate.normalizedContent === existing.normalizedContent) {
        redundantPair = {
          code: "ARTIFACT_EXACT_DUPLICATE",
          keptArtifactId: existing.artifact.id,
          redundantArtifactId: candidate.artifact.id,
          overlapRatio: 1,
        };
        break;
      }
      const semantic = semanticOverlap(candidate, existing);
      if (semantic.redundant) {
        const oneIsDerivedSummary =
          existing.summaryLike !== candidate.summaryLike;
        let keepCandidate = false;
        let overlapRatio = semantic.overlapRatio;
        if (oneIsDerivedSummary) {
          const summary = existing.summaryLike ? existing : candidate;
          const raw = existing.summaryLike ? candidate : existing;
          const containment = directionalEvidenceContainment(
            summary,
            raw.comparableAtomIds,
            raw.textTokens
          );
          // A raw artifact that is merely a subset of a richer summary is not
          // discarded. Cross-shape redundancy is fatal only when the summary
          // itself is already recoverable from raw candidate evidence.
          if (!containment.contained) continue;
          keepCandidate = existing.summaryLike && !candidate.summaryLike;
          overlapRatio = containment.overlapRatio;
        }
        if (keepCandidate) {
          redundantIds.add(existing.artifact.id);
          kept.splice(kept.indexOf(existing), 1, candidate);
          redundantPair = {
            code: "ARTIFACT_SEMANTIC_REDUNDANCY",
            keptArtifactId: candidate.artifact.id,
            redundantArtifactId: existing.artifact.id,
            overlapRatio,
          };
        } else {
          redundantPair = {
            code: "ARTIFACT_SEMANTIC_REDUNDANCY",
            keptArtifactId: existing.artifact.id,
            redundantArtifactId: candidate.artifact.id,
            overlapRatio,
          };
        }
        break;
      }
    }
    if (redundantPair) {
      redundantIds.add(redundantPair.redundantArtifactId);
      pairs.push(redundantPair);
      if (redundantPair.redundantArtifactId === candidate.artifact.id) continue;
    } else {
      kept.push(candidate);
    }
  }

  const activeKept = kept.filter(
    (analysis) => !redundantIds.has(analysis.artifact.id)
  );
  for (const summary of activeKept.filter((analysis) => analysis.summaryLike)) {
    const grouped = groupedSummaryOverlap(summary, activeKept);
    if (!grouped.redundant) continue;
    const representative = grouped.sources
      .slice()
      .sort((left, right) =>
        preliminaryEvidenceOrder(requiredModalities, left, right)
      )[0];
    if (!representative) continue;
    redundantIds.add(summary.artifact.id);
    pairs.push({
      code: "ARTIFACT_SEMANTIC_REDUNDANCY",
      keptArtifactId: representative.artifact.id,
      redundantArtifactId: summary.artifact.id,
      overlapRatio: grouped.overlapRatio,
    });
  }
  return { redundantIds, pairs };
}

function calculateUniqueContributions(
  analyses: ArtifactAnalysis[],
  redundantIds: ReadonlySet<string>
) {
  const active = analyses.filter((analysis) => !redundantIds.has(analysis.artifact.id));
  for (const analysis of analyses) {
    const otherAtoms = new Set<string>();
    for (const other of active) {
      if (other.artifact.id === analysis.artifact.id) continue;
      for (const atom of other.atoms) otherAtoms.add(atom.id);
    }
    const uniqueCount = analysis.atoms.filter((atom) => !otherAtoms.has(atom.id)).length;
    analysis.uniqueEvidenceAtomCount = uniqueCount;
    analysis.uniqueContributionRatio =
      analysis.atoms.length > 0 ? uniqueCount / analysis.atoms.length : 0;
  }
}

function markSoleEvidence(
  analyses: ArtifactAnalysis[],
  redundantIds: ReadonlySet<string>,
  requiredQuestions: readonly CandidateEvidenceSurfaceQuestion[]
) {
  const active = analyses.filter((analysis) => !redundantIds.has(analysis.artifact.id));
  for (const question of requiredQuestions) {
    const providers = active.filter((analysis) =>
      analysis.requiredQuestionIds.includes(question.id)
    );
    if (providers.length === 1) providers[0].soleEvidenceForQuestionIds.push(question.id);
  }
  const artifactsByCapability = new Map<string, Set<string>>();
  for (const analysis of active) {
    for (const capabilityId of analysis.supportedCapabilityIds) {
      const artifactIds = artifactsByCapability.get(capabilityId) ?? new Set<string>();
      artifactIds.add(analysis.artifact.id);
      artifactsByCapability.set(capabilityId, artifactIds);
    }
  }
  for (const analysis of active) {
    analysis.soleCapabilityEvidence = analysis.supportedCapabilityIds.some(
      (capabilityId) => artifactsByCapability.get(capabilityId)?.size === 1
    );
    analysis.soleEvidenceForQuestionIds = uniqueSorted(analysis.soleEvidenceForQuestionIds);
  }
}

function markRequiredModalityRepresentatives(
  analyses: ArtifactAnalysis[],
  redundantIds: ReadonlySet<string>,
  requiredModalities: ReadonlySet<string>
) {
  for (const modality of requiredModalities) {
    const candidates = analyses
      .filter(
        (analysis) =>
          !redundantIds.has(analysis.artifact.id) &&
          analysis.modality === modality &&
          analysis.modalityEvidenceValid
      )
      .sort((left, right) => preliminaryEvidenceOrder(requiredModalities, left, right));
    if (candidates[0]) candidates[0].requiredByMaterialContract = true;
  }
}

function sharesRequiredQuestion(left: ArtifactAnalysis, right: ArtifactAnalysis) {
  return left.requiredQuestionIds.some((id) => right.requiredQuestionIds.includes(id));
}

function evidenceValueOrder(
  analyses: readonly ArtifactAnalysis[],
  left: ArtifactAnalysis,
  right: ArtifactAnalysis
) {
  const booleanOrder = (leftValue: boolean, rightValue: boolean) =>
    Number(rightValue) - Number(leftValue);
  let result = booleanOrder(
    left.requiredByMaterialContract,
    right.requiredByMaterialContract
  );
  if (result !== 0) return result;
  result = booleanOrder(
    left.soleEvidenceForQuestionIds.length > 0,
    right.soleEvidenceForQuestionIds.length > 0
  );
  if (result !== 0) return result;
  const modalityCount = (analysis: ArtifactAnalysis) =>
    analyses.filter(
      (candidate) =>
        candidate.modalityEvidenceValid &&
        candidate.modality === analysis.modality
    ).length;
  result = booleanOrder(modalityCount(left) === 1, modalityCount(right) === 1);
  if (result !== 0) return result;
  if (left.requiredQuestionIds.length !== right.requiredQuestionIds.length) {
    return right.requiredQuestionIds.length - left.requiredQuestionIds.length;
  }
  if (left.uniqueContributionRatio !== right.uniqueContributionRatio) {
    return right.uniqueContributionRatio - left.uniqueContributionRatio;
  }
  result = booleanOrder(left.independentCorroboration, right.independentCorroboration);
  if (result !== 0) return result;
  return stableTextOrder(left.artifact.id, right.artifact.id);
}

function evaluatorEvidenceGroups(
  evaluatorPack: CandidateEvidenceEvaluatorSurface | null | undefined
) {
  const groups: Array<{ id: string; artifactIds: string[] }> = [];
  for (const section of evaluatorPack?.answerSectionRubric ?? []) {
    for (const criterion of section.criteria) {
      groups.push({
        id: `criterion:${section.answerSectionId}:${criterion.id}`,
        artifactIds: uniqueSorted(criterion.evidenceRefs.map((ref) => ref.artifactId)),
      });
    }
  }
  for (const finding of evaluatorPack?.expectedFindings ?? []) {
    groups.push({
      id: `finding:${finding.id}`,
      artifactIds: uniqueSorted(
        finding.requiredEvidenceRefs.map((ref) => ref.artifactId)
      ),
    });
  }
  return groups;
}

function selectCoreArtifacts(
  analyses: ArtifactAnalysis[],
  redundantIds: ReadonlySet<string>,
  input: CandidateEvidencePlanInput,
  requiredQuestions: readonly CandidateEvidenceSurfaceQuestion[]
) {
  const active = analyses.filter((analysis) => !redundantIds.has(analysis.artifact.id));
  const coreIds = new Set<string>();
  const mandatory = active.filter(
    (analysis) =>
      analysis.requiredByMaterialContract ||
      analysis.soleEvidenceForQuestionIds.length > 0 ||
      analysis.soleCapabilityEvidence
  );
  mandatory.forEach((analysis) => coreIds.add(analysis.artifact.id));

  const ordered = () =>
    active.slice().sort((left, right) => evidenceValueOrder(active, left, right));
  for (const question of requiredQuestions) {
    if (
      active.some(
        (analysis) =>
          coreIds.has(analysis.artifact.id) &&
          analysis.requiredQuestionIds.includes(question.id)
      )
    ) {
      continue;
    }
    const provider = ordered().find((analysis) =>
      analysis.requiredQuestionIds.includes(question.id)
    );
    if (provider) coreIds.add(provider.artifact.id);
  }

  for (const group of evaluatorEvidenceGroups(input.evaluatorPack)) {
    if (group.artifactIds.some((artifactId) => coreIds.has(artifactId))) continue;
    const provider = ordered().find((analysis) =>
      group.artifactIds.includes(analysis.artifact.id)
    );
    if (provider) coreIds.add(provider.artifact.id);
  }

  for (const candidate of ordered()) {
    if (coreIds.size >= input.budgetProfile.targetCoreArtifacts) break;
    if (
      candidate.requiredQuestionIds.length === 0 ||
      candidate.uniqueEvidenceAtomCount === 0 ||
      coreIds.has(candidate.artifact.id)
    ) {
      continue;
    }
    coreIds.add(candidate.artifact.id);
  }
  for (const candidate of ordered()) {
    if (coreIds.size >= input.budgetProfile.minimumCoreArtifacts) break;
    if (candidate.requiredQuestionIds.length === 0) continue;
    coreIds.add(candidate.artifact.id);
  }
  return coreIds;
}

function markIndependentCorroboration(
  analyses: ArtifactAnalysis[],
  coreIds: ReadonlySet<string>,
  redundantIds: ReadonlySet<string>
) {
  const core = analyses.filter((analysis) => coreIds.has(analysis.artifact.id));
  for (const analysis of analyses) {
    if (coreIds.has(analysis.artifact.id) || redundantIds.has(analysis.artifact.id)) {
      continue;
    }
    if (!analysis.modalityEvidenceValid) continue;
    analysis.independentCorroboration = core.some((coreAnalysis) => {
      if (
        !coreAnalysis.modalityEvidenceValid ||
        coreAnalysis.modality === analysis.modality ||
        !sharesRequiredQuestion(coreAnalysis, analysis)
      ) {
        return false;
      }
      const overlap = setOverlap(
        coreAnalysis.comparableAtomIds,
        analysis.comparableAtomIds
      );
      return overlap.intersection >= 1 && analysis.uniqueEvidenceAtomCount >= 1;
    });
  }
}

function roundRatio(value: number) {
  return Math.round(value * 10_000) / 10_000;
}

/**
 * Builds the server-authoritative core/supporting plan. Input artifact tier,
 * priority or required claims are deliberately ignored.
 */
export function buildCandidateEvidencePlan(
  input: CandidateEvidencePlanInput
): CandidateEvidencePlan {
  const { analyses, questions, requiredQuestions } = buildArtifactAnalysis(input);
  const requiredModalities = new Set(
    input.budgetProfile.requiredEvidenceModalities.map(normalizeRequiredModality)
  );
  const { redundantIds } = identifyRedundancy(analyses, requiredModalities);
  calculateUniqueContributions(analyses, redundantIds);
  markSoleEvidence(analyses, redundantIds, requiredQuestions);
  markRequiredModalityRepresentatives(analyses, redundantIds, requiredModalities);
  const coreIds = selectCoreArtifacts(
    analyses,
    redundantIds,
    input,
    requiredQuestions
  );
  markIndependentCorroboration(analyses, coreIds, redundantIds);

  for (const analysis of analyses) {
    analysis.evidenceTier = redundantIds.has(analysis.artifact.id)
      ? "redundant"
      : coreIds.has(analysis.artifact.id)
        ? "core"
        : "supporting";
  }

  const active = analyses.filter((analysis) => !redundantIds.has(analysis.artifact.id));
  const ordered = analyses.slice().sort((left, right) => {
    const tierOrder: Record<CandidateEvidenceTier, number> = {
      core: 0,
      supporting: 1,
      redundant: 2,
    };
    const tierDifference = tierOrder[left.evidenceTier] - tierOrder[right.evidenceTier];
    if (tierDifference !== 0) return tierDifference;
    return evidenceValueOrder(active, left, right);
  });

  const contributions = ordered.map(
    (analysis, index): CandidateEvidenceArtifactContribution => ({
      artifactId: analysis.artifact.id,
      modality: analysis.modality,
      supportedQuestionIds: [...analysis.supportedQuestionIds],
      supportedCapabilityIds: [...analysis.supportedCapabilityIds],
      evidenceFieldIds: [...analysis.evidenceFieldIds],
      uniqueEvidenceAtomCount: analysis.uniqueEvidenceAtomCount,
      totalEvidenceAtomCount: analysis.atoms.length,
      uniqueContributionRatio: roundRatio(analysis.uniqueContributionRatio),
      requiredByMaterialContract: analysis.requiredByMaterialContract,
      soleEvidenceForQuestionIds: [...analysis.soleEvidenceForQuestionIds],
      evidenceTier: analysis.evidenceTier,
      priority: index + 1,
    })
  );
  const contributionById = new Map(
    contributions.map((contribution) => [contribution.artifactId, contribution])
  );

  const artifactIdsForTier = (tier: CandidateEvidenceTier) =>
    contributions
      .filter((contribution) => contribution.evidenceTier === tier)
      .map((contribution) => contribution.artifactId);
  return {
    version: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    budgetProfile: {
      ...input.budgetProfile,
      requiredEvidenceModalities: [
        ...input.budgetProfile.requiredEvidenceModalities,
      ],
      rationaleCodes: [...input.budgetProfile.rationaleCodes],
    },
    coreArtifactIds: artifactIdsForTier("core"),
    supportingArtifactIds: artifactIdsForTier("supporting"),
    redundantArtifactIds: artifactIdsForTier("redundant"),
    artifactContributions: contributions,
    questionCoverage: questions.map((question) => {
      const referencedIds = questionArtifactIds(question);
      return {
        questionId: question.id,
        coreArtifactIds: referencedIds.filter(
          (artifactId) => contributionById.get(artifactId)?.evidenceTier === "core"
        ),
        supportingArtifactIds: referencedIds.filter(
          (artifactId) =>
            contributionById.get(artifactId)?.evidenceTier === "supporting"
        ),
      };
    }),
  };
}

function issueIdentity(issue: CandidateEvidencePlanIssue) {
  return [
    issue.code,
    issue.artifactId ?? "",
    issue.relatedArtifactId ?? "",
    issue.questionId ?? "",
    issue.criterionId ?? "",
    issue.expectedFindingId ?? "",
    issue.modality ?? "",
  ].join("|");
}

function dedupeIssues(issues: readonly CandidateEvidencePlanIssue[]) {
  const byIdentity = new Map<string, CandidateEvidencePlanIssue>();
  for (const issue of issues) {
    const identity = issueIdentity(issue);
    if (!byIdentity.has(identity)) byIdentity.set(identity, issue);
  }
  return [...byIdentity.values()].sort((left, right) =>
    stableTextOrder(issueIdentity(left), issueIdentity(right))
  );
}

function contributionMap(plan: CandidateEvidencePlan) {
  return new Map(
    plan.artifactContributions.map((contribution) => [
      contribution.artifactId,
      contribution,
    ])
  );
}

function supportingJustified(
  analysis: ArtifactAnalysis,
  analyses: readonly ArtifactAnalysis[],
  plan: CandidateEvidencePlan
) {
  if (!analysis.modalityEvidenceValid) return false;
  if (analysis.independentCorroboration) return true;
  const core = analyses.filter((candidate) =>
    plan.coreArtifactIds.includes(candidate.artifact.id)
  );
  return core.some((coreAnalysis) => {
    if (
      !coreAnalysis.modalityEvidenceValid ||
      coreAnalysis.modality === analysis.modality ||
      !sharesRequiredQuestion(coreAnalysis, analysis)
    ) {
      return false;
    }
    return (
      setOverlap(coreAnalysis.comparableAtomIds, analysis.comparableAtomIds)
        .intersection >= 1 && analysis.uniqueEvidenceAtomCount >= 1
    );
  });
}

export function validateCandidateEvidencePlan(
  input: CandidateEvidencePlanValidationInput
): CandidateEvidencePlanValidationResult {
  const { analyses, requiredQuestions } = buildArtifactAnalysis(input);
  const requiredModalities = new Set(
    input.budgetProfile.requiredEvidenceModalities.map(normalizeRequiredModality)
  );
  const redundancy = identifyRedundancy(analyses, requiredModalities);
  calculateUniqueContributions(analyses, redundancy.redundantIds);
  markSoleEvidence(analyses, redundancy.redundantIds, requiredQuestions);
  markRequiredModalityRepresentatives(
    analyses,
    redundancy.redundantIds,
    requiredModalities
  );
  const planContributions = contributionMap(input.plan);
  const issues: CandidateEvidencePlanIssue[] = [];
  const visibleCount = analyses.length;
  const canonicalPlan = buildCandidateEvidencePlan(input);

  if (JSON.stringify(input.plan) !== JSON.stringify(canonicalPlan)) {
    issues.push({
      code: "ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING",
      issueClass: "contribution",
      safeMessage:
        "Candidate evidence plan does not match the deterministic server classification.",
    });
  }

  if (visibleCount > CANDIDATE_EVIDENCE_ABSOLUTE_MAX) {
    issues.push({
      code: "CANDIDATE_EVIDENCE_ABSOLUTE_MAX_EXCEEDED",
      issueClass: "budget",
      count: visibleCount,
      budgetProfile: input.budgetProfile.profileId,
      safeMessage: "Candidate-visible evidence exceeds the absolute maximum.",
    });
  }
  if (
    visibleCount > input.budgetProfile.maximumCandidateVisibleArtifacts ||
    input.plan.coreArtifactIds.length > input.budgetProfile.maximumCoreArtifacts ||
    input.plan.supportingArtifactIds.length >
      input.budgetProfile.maximumSupportingArtifacts
  ) {
    issues.push({
      code: "CANDIDATE_EVIDENCE_BUDGET_EXCEEDED",
      issueClass: "budget",
      count: visibleCount,
      budgetProfile: input.budgetProfile.profileId,
      safeMessage: "Candidate-visible evidence exceeds the resolved budget profile.",
    });
  }
  if (
    input.plan.coreArtifactIds.length <
    input.budgetProfile.minimumCoreArtifacts
  ) {
    issues.push({
      code: "CANDIDATE_EVIDENCE_MINIMUM_CORE_UNSATISFIED",
      issueClass: "budget",
      count: input.plan.coreArtifactIds.length,
      budgetProfile: input.budgetProfile.profileId,
      safeMessage:
        "Candidate evidence plan does not meet the resolved minimum core count.",
    });
  }

  for (const pair of redundancy.pairs) {
    issues.push({
      code: pair.code,
      issueClass: pair.code === "ARTIFACT_EXACT_DUPLICATE" ? "duplicate" : "redundancy",
      artifactId: pair.redundantArtifactId,
      relatedArtifactId: pair.keptArtifactId,
      overlapRatio: roundRatio(pair.overlapRatio),
      safeMessage:
        pair.code === "ARTIFACT_EXACT_DUPLICATE"
          ? "Candidate artifacts contain identical normalized projected content."
          : "Candidate artifacts repeat the same evidence without a distinct modality contribution.",
    });
  }

  const plannedCore = new Set(input.plan.coreArtifactIds);
  const plannedSupporting = new Set(input.plan.supportingArtifactIds);
  const plannedRedundant = new Set(input.plan.redundantArtifactIds);
  const visibleArtifactIds = new Set(
    analyses.map((analysis) => analysis.artifact.id)
  );
  for (const artifactId of uniqueSorted([
    ...input.plan.coreArtifactIds,
    ...input.plan.supportingArtifactIds,
    ...input.plan.redundantArtifactIds,
  ])) {
    if (visibleArtifactIds.has(artifactId)) continue;
    issues.push({
      code: "ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING",
      issueClass: "contribution",
      artifactId,
      safeMessage: "Evidence plan contains an artifact outside the candidate projection.",
    });
  }
  for (const analysis of analyses) {
    const contribution = planContributions.get(analysis.artifact.id);
    const membershipCount = Number(plannedCore.has(analysis.artifact.id)) +
      Number(plannedSupporting.has(analysis.artifact.id)) +
      Number(plannedRedundant.has(analysis.artifact.id));
    const plannedTier: CandidateEvidenceTier | null = plannedCore.has(
      analysis.artifact.id
    )
      ? "core"
      : plannedSupporting.has(analysis.artifact.id)
        ? "supporting"
        : plannedRedundant.has(analysis.artifact.id)
          ? "redundant"
          : null;
    if (
      membershipCount !== 1 ||
      !contribution ||
      contribution.evidenceTier !== plannedTier
    ) {
      issues.push({
        code: "ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING",
        issueClass: "contribution",
        artifactId: analysis.artifact.id,
        modality: analysis.modality,
        safeMessage: "Candidate evidence plan membership is incomplete or inconsistent.",
      });
    }
    const isRequiredModality = analysis.requiredByMaterialContract;
    const hasSoleCoverage = analysis.soleEvidenceForQuestionIds.length > 0;
    const hasContribution =
      analysis.modalityEvidenceValid &&
      (analysis.uniqueEvidenceAtomCount > 0 ||
        isRequiredModality ||
        hasSoleCoverage ||
        supportingJustified(analysis, analyses, input.plan));
    if (
      !hasContribution ||
      plannedRedundant.has(analysis.artifact.id) ||
      (plannedCore.has(analysis.artifact.id) &&
        analysis.requiredQuestionIds.length === 0)
    ) {
      issues.push({
        code: "ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING",
        issueClass: "contribution",
        artifactId: analysis.artifact.id,
        modality: analysis.modality,
        contributionRatio: contribution?.uniqueContributionRatio ?? 0,
        safeMessage: "Candidate artifact does not contribute unique or required evidence.",
      });
    }
    if (plannedSupporting.has(analysis.artifact.id)) {
      const sole = hasSoleCoverage;
      const justified = supportingJustified(analysis, analyses, input.plan);
      if (sole || isRequiredModality || !justified) {
        issues.push({
          code: "ARTIFACT_SUPPORTING_EVIDENCE_NOT_JUSTIFIED",
          issueClass: "supporting",
          artifactId: analysis.artifact.id,
          modality: analysis.modality,
          contributionRatio: contribution?.uniqueContributionRatio ?? 0,
          safeMessage: "Supporting evidence is required for solvability or lacks independent corroboration.",
        });
      }
    }
  }

  for (const modality of requiredModalities) {
    const present = analyses.some(
      (analysis) =>
        analysis.modality === modality &&
        analysis.modalityEvidenceValid &&
        (plannedCore.has(analysis.artifact.id) || plannedSupporting.has(analysis.artifact.id))
    );
    if (!present) {
      issues.push({
        code: "REQUIRED_EVIDENCE_MODALITY_MISSING",
        issueClass: "modality",
        modality,
        budgetProfile: input.budgetProfile.profileId,
        safeMessage: "A server-required evidence modality is missing from the candidate plan.",
      });
    }
  }

  for (const question of requiredQuestions) {
    const referencedIds = questionArtifactIds(question);
    if (!referencedIds.some((artifactId) => plannedCore.has(artifactId))) {
      issues.push({
        code: "QUESTION_CORE_EVIDENCE_UNAVAILABLE",
        issueClass: "solvability",
        questionId: question.id,
        safeMessage: "Required question is not solvable from core candidate evidence alone.",
      });
    }
  }

  for (const section of input.evaluatorPack?.answerSectionRubric ?? []) {
    for (const criterion of section.criteria) {
      const artifactIds = uniqueSorted(
        criterion.evidenceRefs.map((ref) => ref.artifactId)
      );
      if (
        artifactIds.length > 0 &&
        !artifactIds.some((artifactId) => plannedCore.has(artifactId))
      ) {
        issues.push({
          code: "EVALUATOR_SUPPORTING_EVIDENCE_ONLY",
          issueClass: "evaluator",
          questionId: section.answerSectionId,
          criterionId: criterion.id,
          safeMessage: "Evaluator criterion depends only on non-core candidate evidence.",
        });
      }
    }
  }
  for (const finding of input.evaluatorPack?.expectedFindings ?? []) {
    const artifactIds = uniqueSorted(
      finding.requiredEvidenceRefs.map((ref) => ref.artifactId)
    );
    if (
      artifactIds.length > 0 &&
      !artifactIds.some((artifactId) => plannedCore.has(artifactId))
    ) {
      issues.push({
        code: "EVALUATOR_SUPPORTING_EVIDENCE_ONLY",
        issueClass: "evaluator",
        expectedFindingId: finding.id,
        safeMessage: "Evaluator expected finding depends only on non-core candidate evidence.",
      });
    }
  }

  const deduped = dedupeIssues(issues);
  return { ok: deduped.length === 0, issues: deduped };
}

export function buildAndValidateCandidateEvidencePlan(
  input: CandidateEvidencePlanInput
): CandidateEvidencePlanBuildResult {
  const plan = buildCandidateEvidencePlan(input);
  const validation = validateCandidateEvidencePlan({ ...input, plan });
  return { plan, ...validation };
}

/** Lookup helper for downstream compiler/planner adapters. */
export function calculateArtifactEvidenceContribution(
  plan: CandidateEvidencePlan,
  artifactId: string
) {
  return (
    plan.artifactContributions.find(
      (contribution) => contribution.artifactId === artifactId
    ) ?? null
  );
}

/** Tier is always read from the server-built plan, never from model output. */
export function classifyCandidateEvidenceTier(
  plan: CandidateEvidencePlan,
  artifactId: string
): CandidateEvidenceTier | null {
  return calculateArtifactEvidenceContribution(plan, artifactId)?.evidenceTier ?? null;
}
