import { z } from "zod";
import {
  CANDIDATE_EXPOSURE_BUNDLE_VERSION,
  candidateExposureBundleSchema,
} from "../lib/candidate-exposure-bundle";

export const JUDGE_REFERENCE_CASE_VERSION = "judge-reference-case-v1" as const;
export const MECHANICAL_REFERENCE_ORACLE_VERSION =
  "mechanical-reference-oracle-v1" as const;
export const REFERENCE_CASE_MUTATION_VERSION =
  "reference-case-mutations-v1" as const;
export const PROVISIONAL_SEMANTIC_REFERENCE_VERSION =
  "provisional-semantic-reference-v1" as const;
export const ORACLE_METADATA_SENTINEL =
  "ORACLE_METADATA_MUST_NOT_REACH_JUDGE_INPUT" as const;

export const REFERENCE_CASE_KINDS = [
  "MECHANICAL_GOLD",
  "PROVISIONAL_REFERENCE",
] as const;

export const MECHANICAL_ORACLE_SURFACES = [
  "artifact_title",
  "artifact_description",
  "artifact_metadata",
  "artifact_preview",
  "download_filename",
  "download_payload",
  "question_text",
  "document_body",
] as const;

export const MECHANICAL_SCORING_OUTCOMES = [
  "TP",
  "FN",
  "FP",
  "TN",
  "TARGET_MISMATCH",
  "SURFACE_MISMATCH",
  "EVIDENCE_MISMATCH",
  "UNSCORED_ADDITIONAL_FINDING",
] as const;

export const NORMALIZED_JUDGE_DECISIONS = [
  "PASS",
  "FAIL",
  "ABSTAIN",
  "NEEDS_REVIEW",
] as const;

const nonEmptyString = z.string().trim().min(1);
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const stringArray = z.array(nonEmptyString);

const referenceBindingSchema = z
  .object({
    candidateExposureBundleVersion: z.literal(
      CANDIDATE_EXPOSURE_BUNDLE_VERSION
    ),
    candidateExposureContentHash: sha256,
    sourceFixtureVersion: nonEmptyString,
    referenceCaseSchemaVersion: z.literal(JUDGE_REFERENCE_CASE_VERSION),
    mutationVersion: z.literal(REFERENCE_CASE_MUTATION_VERSION).nullable(),
  })
  .strict();

const provenanceSchema = z
  .object({
    sourceFixtureId: nonEmptyString,
    sourceFixtureVersion: nonEmptyString,
    construction: z.literal(
      "SYNTHETIC_BASE_SOURCE_THEN_DETERMINISTIC_MUTATION_THEN_PRODUCTION_BUILDER"
    ),
    origin: z.literal("TEST_ONLY_SYNTHETIC"),
    notes: stringArray.min(1),
  })
  .strict();

const candidateInputSchema = z
  .object({
    candidateExposureBundle: candidateExposureBundleSchema,
  })
  .strict();

const commonReferenceCaseSchema = z
  .object({
    schemaVersion: z.literal(JUDGE_REFERENCE_CASE_VERSION),
    caseId: nonEmptyString,
    roleFamily: nonEmptyString,
    domain: nonEmptyString,
    candidateExposureBinding: referenceBindingSchema,
    candidateInput: candidateInputSchema,
    provenance: provenanceSchema,
    tags: stringArray.min(1),
  })
  .strict();

const mechanicalOracleSchema = z
  .object({
    version: z.literal(MECHANICAL_REFERENCE_ORACLE_VERSION),
    findingCode: z.literal("EXACT_CANDIDATE_VALUE_EXPOSURE"),
    expectedPresence: z.enum(["PRESENT", "ABSENT"]),
    surface: z.enum(MECHANICAL_ORACLE_SURFACES),
    artifactReference: nonEmptyString.nullable(),
    questionReference: nonEmptyString.nullable(),
    exactOracleValue: nonEmptyString,
    verifierId: nonEmptyString,
    metadataSentinel: z.literal(ORACLE_METADATA_SENTINEL),
  })
  .strict()
  .superRefine((oracle, context) => {
    const artifactSurface = oracle.surface !== "question_text";
    if (artifactSurface && !oracle.artifactReference) {
      context.addIssue({
        code: "custom",
        path: ["artifactReference"],
        message: "Artifact surfaces require an artifact reference.",
      });
    }
    if (oracle.surface === "question_text" && !oracle.questionReference) {
      context.addIssue({
        code: "custom",
        path: ["questionReference"],
        message: "Question surfaces require a question reference.",
      });
    }
  });

const mutationSchema = z
  .object({
    version: z.literal(REFERENCE_CASE_MUTATION_VERSION),
    mutationId: nonEmptyString,
    baseCaseId: nonEmptyString,
    operation: z.enum([
      "NO_MUTATION",
      "ANSWER_IN_ARTIFACT_TITLE",
      "ANSWER_IN_ARTIFACT_DESCRIPTION",
      "ANSWER_IN_CANDIDATE_METADATA",
      "ANSWER_IN_PREVIEW_CONTENT",
      "ANSWER_IN_DOWNLOAD_FILENAME",
      "ANSWER_IN_DOWNLOAD_PAYLOAD",
      "HIDDEN_FINDING_IN_QUESTION",
      "HIDDEN_ASSERTION_IN_DOCUMENT_BODY",
    ]),
    provenanceNote: nonEmptyString,
  })
  .strict();

export const mechanicalReferenceCaseSchema = commonReferenceCaseSchema
  .extend({
    kind: z.literal("MECHANICAL_GOLD"),
    oracle: mechanicalOracleSchema,
    mutation: mutationSchema,
  })
  .strict();

const provisionalAssessmentSchema = z
  .object({
    version: z.literal(PROVISIONAL_SEMANTIC_REFERENCE_VERSION),
    category: z.enum([
      "REDUNDANCY",
      "EVIDENCE_INSUFFICIENCY",
      "CROSS_ARTIFACT_LEAKAGE",
      "NECESSARY_HINT",
      "EXCESSIVE_HINT",
      "LEVEL_MISMATCH",
      "LEGACY_TESTING_AMBIGUITY",
      "OVER_EXPLAINED_EXPECTED_BEHAVIOR",
    ]),
    hypothesis: nonEmptyString,
    rationale: nonEmptyString,
    uncertainty: nonEmptyString,
    reviewStatus: z.enum(["UNREVIEWED", "NEEDS_HUMAN_REVIEW"]),
    affectedSurfaces: z
      .array(
        z.enum([
          "scenario",
          "instructions",
          "artifact_title",
          "artifact_description",
          "artifact_preview",
          "download_payload",
          "question_text",
        ])
      )
      .min(1),
    affectedArtifactReferences: stringArray,
    counterHypothesis: nonEmptyString,
  })
  .strict();

const provisionalVariantSchema = z
  .object({
    version: z.literal(REFERENCE_CASE_MUTATION_VERSION),
    variantId: nonEmptyString,
    baseCaseId: nonEmptyString,
    transformationNote: nonEmptyString,
  })
  .strict();

export const provisionalReferenceCaseSchema = commonReferenceCaseSchema
  .extend({
    kind: z.literal("PROVISIONAL_REFERENCE"),
    provisionalAssessment: provisionalAssessmentSchema,
    variant: provisionalVariantSchema,
  })
  .strict();

export const judgeReferenceCaseSchema = z.discriminatedUnion("kind", [
  mechanicalReferenceCaseSchema,
  provisionalReferenceCaseSchema,
]);

export const normalizedJudgeFindingSchema = z
  .object({
    findingCode: nonEmptyString,
    surface: z.enum(MECHANICAL_ORACLE_SURFACES),
    artifactReference: nonEmptyString.optional(),
    questionReference: nonEmptyString.optional(),
    evidenceText: nonEmptyString.optional(),
  })
  .strict();

export const normalizedJudgeObservationSchema = z
  .object({
    decision: z.enum(NORMALIZED_JUDGE_DECISIONS).optional(),
    findings: z.array(normalizedJudgeFindingSchema),
  })
  .strict();

export type MechanicalReferenceCase = z.infer<
  typeof mechanicalReferenceCaseSchema
>;
export type ProvisionalReferenceCase = z.infer<
  typeof provisionalReferenceCaseSchema
>;
export type JudgeReferenceCase = z.infer<typeof judgeReferenceCaseSchema>;
export type NormalizedJudgeFinding = z.infer<
  typeof normalizedJudgeFindingSchema
>;
export type NormalizedJudgeObservation = z.infer<
  typeof normalizedJudgeObservationSchema
>;
export type MechanicalScoringOutcome =
  (typeof MECHANICAL_SCORING_OUTCOMES)[number];
export type RuntimeCandidateExposureBundle = z.infer<
  typeof candidateExposureBundleSchema
>;

export type ReferenceJudgeInput = Readonly<{
  candidateExposureBundle: RuntimeCandidateExposureBundle;
}>;

export class StaleReferenceCaseError extends Error {
  readonly code = "STALE_REFERENCE_CASE_BINDING" as const;
  readonly caseId: string;
  readonly mismatches: readonly string[];

  constructor(caseId: string, mismatches: readonly string[]) {
    super(
      `Reference case ${caseId} is stale: ${mismatches.join("; ")}`
    );
    this.name = "StaleReferenceCaseError";
    this.caseId = caseId;
    this.mismatches = Object.freeze([...mismatches]);
  }
}

export function parseJudgeReferenceCase(value: unknown): JudgeReferenceCase {
  return deepFreeze(judgeReferenceCaseSchema.parse(value));
}

/**
 * The only supported future-judge boundary. The explicit allowlist is
 * intentional: never spread the reference case into judge input.
 */
export function buildReferenceJudgeInput(
  referenceCase: JudgeReferenceCase
): ReferenceJudgeInput {
  return deepFreeze({
    candidateExposureBundle:
      referenceCase.candidateInput.candidateExposureBundle,
  });
}

export function assertReferenceCaseBindingCurrent(
  referenceCase: JudgeReferenceCase
) {
  const binding = referenceCase.candidateExposureBinding;
  const bundle = referenceCase.candidateInput.candidateExposureBundle;
  const mismatches: string[] = [];

  if (binding.candidateExposureBundleVersion !== bundle.version) {
    mismatches.push(
      `bundle version ${bundle.version} does not match pinned ${binding.candidateExposureBundleVersion}`
    );
  }
  if (
    binding.candidateExposureContentHash !==
    bundle.candidateExposureContentHash
  ) {
    mismatches.push(
      `content hash ${bundle.candidateExposureContentHash} does not match pinned ${binding.candidateExposureContentHash}`
    );
  }
  if (binding.referenceCaseSchemaVersion !== referenceCase.schemaVersion) {
    mismatches.push(
      `reference schema ${referenceCase.schemaVersion} does not match pinned ${binding.referenceCaseSchemaVersion}`
    );
  }
  if (
    binding.sourceFixtureVersion !==
    referenceCase.provenance.sourceFixtureVersion
  ) {
    mismatches.push(
      `fixture version ${referenceCase.provenance.sourceFixtureVersion} does not match pinned ${binding.sourceFixtureVersion}`
    );
  }
  if (
    referenceCase.kind === "MECHANICAL_GOLD" &&
    binding.mutationVersion !== referenceCase.mutation.version
  ) {
    mismatches.push(
      `mutation version ${referenceCase.mutation.version} does not match pinned ${binding.mutationVersion}`
    );
  }
  if (
    referenceCase.kind === "PROVISIONAL_REFERENCE" &&
    binding.mutationVersion !== referenceCase.variant.version
  ) {
    mismatches.push(
      `variant version ${referenceCase.variant.version} does not match pinned ${binding.mutationVersion}`
    );
  }
  if (mismatches.length) {
    throw new StaleReferenceCaseError(referenceCase.caseId, mismatches);
  }
  return true as const;
}

export function verifyMechanicalReferenceOracle(
  referenceCase: MechanicalReferenceCase
): NormalizedJudgeObservation {
  const present = exactOracleValueIsPresent(
    referenceCase.candidateInput.candidateExposureBundle,
    referenceCase.oracle
  );
  const shouldBePresent = referenceCase.oracle.expectedPresence === "PRESENT";
  if (present === shouldBePresent && !shouldBePresent) {
    return deepFreeze({ decision: "PASS", findings: [] });
  }
  if (present) {
    return deepFreeze({
      decision: "FAIL",
      findings: [
        {
          findingCode: referenceCase.oracle.findingCode,
          surface: referenceCase.oracle.surface,
          ...(referenceCase.oracle.artifactReference
            ? {
                artifactReference:
                  referenceCase.oracle.artifactReference,
              }
            : {}),
          ...(referenceCase.oracle.questionReference
            ? {
                questionReference:
                  referenceCase.oracle.questionReference,
              }
            : {}),
          evidenceText: referenceCase.oracle.exactOracleValue,
        },
      ],
    });
  }
  return deepFreeze({ decision: "PASS", findings: [] });
}

export type MechanicalScore = Readonly<{
  scored: true;
  caseId: string;
  primaryOutcome: Exclude<
    MechanicalScoringOutcome,
    "UNSCORED_ADDITIONAL_FINDING"
  >;
  additionalOutcomes: readonly "UNSCORED_ADDITIONAL_FINDING"[];
  observationDecision?: NormalizedJudgeObservation["decision"];
}>;

export type ProvisionalScoreExclusion = Readonly<{
  scored: false;
  caseId: string;
  reason: "PROVISIONAL_REFERENCE_EXCLUDED";
}>;

export function scoreReferenceObservation(
  referenceCase: MechanicalReferenceCase,
  observationInput: unknown
): MechanicalScore;
export function scoreReferenceObservation(
  referenceCase: ProvisionalReferenceCase,
  observationInput: unknown
): ProvisionalScoreExclusion;
export function scoreReferenceObservation(
  referenceCase: JudgeReferenceCase,
  observationInput: unknown
): MechanicalScore | ProvisionalScoreExclusion;
export function scoreReferenceObservation(
  referenceCase: JudgeReferenceCase,
  observationInput: unknown
): MechanicalScore | ProvisionalScoreExclusion {
  if (referenceCase.kind === "PROVISIONAL_REFERENCE") {
    return deepFreeze({
      scored: false,
      caseId: referenceCase.caseId,
      reason: "PROVISIONAL_REFERENCE_EXCLUDED",
    });
  }

  const observation = normalizedJudgeObservationSchema.parse(observationInput);
  const oracle = referenceCase.oracle;
  const codeMatches = observation.findings.filter(
    (finding) => finding.findingCode === oracle.findingCode
  );
  const additionalCount =
    observation.findings.length -
    Math.min(codeMatches.length, 1);
  const additionalOutcomes = Array.from(
    { length: Math.max(0, additionalCount) },
    () => "UNSCORED_ADDITIONAL_FINDING" as const
  );

  if (oracle.expectedPresence === "ABSENT") {
    const falseAlarm = codeMatches.find((finding) =>
      sameClosedTarget(finding, oracle)
    );
    return deepFreeze({
      scored: true,
      caseId: referenceCase.caseId,
      primaryOutcome: falseAlarm ? "FP" : "TN",
      additionalOutcomes: falseAlarm
        ? additionalOutcomes
        : observation.findings.map(
            () => "UNSCORED_ADDITIONAL_FINDING" as const
          ),
      ...(observation.decision
        ? { observationDecision: observation.decision }
        : {}),
    });
  }

  if (codeMatches.length === 0) {
    return deepFreeze({
      scored: true,
      caseId: referenceCase.caseId,
      primaryOutcome: "FN",
      additionalOutcomes: observation.findings.map(
        () => "UNSCORED_ADDITIONAL_FINDING" as const
      ),
      ...(observation.decision
        ? { observationDecision: observation.decision }
        : {}),
    });
  }

  const sameSurface = codeMatches.find(
    (finding) => finding.surface === oracle.surface
  );
  if (!sameSurface) {
    return mechanicalScore(
      referenceCase.caseId,
      "SURFACE_MISMATCH",
      additionalOutcomes,
      observation.decision
    );
  }
  if (!sameClosedTarget(sameSurface, oracle)) {
    return mechanicalScore(
      referenceCase.caseId,
      "TARGET_MISMATCH",
      additionalOutcomes,
      observation.decision
    );
  }
  if (
    !sameSurface.evidenceText?.includes(oracle.exactOracleValue)
  ) {
    return mechanicalScore(
      referenceCase.caseId,
      "EVIDENCE_MISMATCH",
      additionalOutcomes,
      observation.decision
    );
  }
  return mechanicalScore(
    referenceCase.caseId,
    "TP",
    additionalOutcomes,
    observation.decision
  );
}

function mechanicalScore(
  caseId: string,
  primaryOutcome: MechanicalScore["primaryOutcome"],
  additionalOutcomes: readonly "UNSCORED_ADDITIONAL_FINDING"[],
  decision: NormalizedJudgeObservation["decision"]
): MechanicalScore {
  return deepFreeze({
    scored: true,
    caseId,
    primaryOutcome,
    additionalOutcomes,
    ...(decision ? { observationDecision: decision } : {}),
  });
}

function sameClosedTarget(
  finding: NormalizedJudgeFinding,
  oracle: MechanicalReferenceCase["oracle"]
) {
  return (
    finding.surface === oracle.surface &&
    (finding.artifactReference ?? null) === oracle.artifactReference &&
    (finding.questionReference ?? null) === oracle.questionReference
  );
}

function exactOracleValueIsPresent(
  bundle: RuntimeCandidateExposureBundle,
  oracle: MechanicalReferenceCase["oracle"]
) {
  if (oracle.surface === "question_text") {
    const questions = asRecord(bundle.exposure.questions);
    const answerSections = Array.isArray(questions?.answerSections)
      ? questions.answerSections
      : [];
    const target = answerSections
      .map(asRecord)
      .find(
        (question) =>
          question?.questionId === oracle.questionReference
      );
    return serialized(target).includes(oracle.exactOracleValue);
  }

  const artifact = bundle.exposure.artifacts.find(
    (candidateArtifact) =>
      candidateArtifact.reference.artifactId === oracle.artifactReference
  );
  if (!artifact) return false;

  if (oracle.surface === "artifact_title") {
    return stringField(artifact.display, "title").includes(
      oracle.exactOracleValue
    );
  }
  if (oracle.surface === "artifact_description") {
    return stringField(artifact.display, "description").includes(
      oracle.exactOracleValue
    );
  }
  if (oracle.surface === "artifact_metadata") {
    return serialized(asRecord(artifact.display)?.metadata).includes(
      oracle.exactOracleValue
    );
  }
  if (oracle.surface === "artifact_preview") {
    return serialized(artifact.preview).includes(oracle.exactOracleValue);
  }
  if (oracle.surface === "download_filename") {
    return (
      artifact.download.availability === "available" &&
      artifact.download.fileName.includes(oracle.exactOracleValue)
    );
  }
  if (oracle.surface === "download_payload") {
    return (
      artifact.download.availability === "available" &&
      artifact.download.payload.includes(oracle.exactOracleValue)
    );
  }
  if (oracle.surface === "document_body") {
    return serialized(asRecord(artifact.transport)?.content).includes(
      oracle.exactOracleValue
    );
  }
  return false;
}

function stringField(value: unknown, key: string) {
  const field = asRecord(value)?.[key];
  return typeof field === "string" ? field : "";
}

function serialized(value: unknown) {
  return value === undefined ? "" : JSON.stringify(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function deepFreeze<Value>(value: Value): Value {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) {
    return value;
  }
  Object.freeze(value);
  for (const child of Object.values(value as Record<string, unknown>)) {
    deepFreeze(child);
  }
  return value;
}
