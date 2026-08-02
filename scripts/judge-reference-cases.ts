import {
  CANDIDATE_EXPOSURE_BUNDLE_VERSION,
  buildCandidateExposureBundle,
} from "../lib/candidate-exposure-bundle";
import type { CandidateScenarioPackageSource } from "../lib/candidate-scenario-package";
import type { SemanticJudgeTrustedSource } from "../lib/semantic-judge-contracts";
import {
  buildScenarioDataPack,
  type ScenarioArtifact,
  type ScenarioWorkPackBuildInput,
  type ScenarioWorkPackV1,
} from "../lib/scenario-work-pack";
import {
  JUDGE_REFERENCE_CASE_VERSION,
  MECHANICAL_REFERENCE_ORACLE_VERSION,
  ORACLE_METADATA_SENTINEL,
  PROVISIONAL_SEMANTIC_REFERENCE_VERSION,
  REFERENCE_CASE_MUTATION_VERSION,
  parseJudgeReferenceCase,
  type JudgeReferenceCase,
  type MechanicalReferenceCase,
  type ProvisionalReferenceCase,
} from "./judge-reference-case";

const FRONTEND_FIXTURE_ID = "b25-frontend-settlement-dashboard";
const FRONTEND_FIXTURE_VERSION =
  "b25-frontend-settlement-dashboard-fixture-v1";
const BACKEND_FIXTURE_ID = "b25-backend-webhook-retry";
const BACKEND_FIXTURE_VERSION = "b25-backend-webhook-retry-fixture-v1";

const FRONTEND_SCREEN_ID = "screen_mock_screen_mock";
const FRONTEND_STATE_CARDS_ID = "state_cards_state_cards";
const BACKEND_API_ID = "api_rest_contract";
const BACKEND_CONFIG_ID = "infrastructure_config";
const BACKEND_OBSERVABILITY_ID = "observability_logs_metrics";
const BACKEND_API_QUESTION_ID = "api_contract_design";

const mechanicalCaseIds = [
  "mechanical-clean-frontend-control",
  "mechanical-artifact-title-settlement-total",
  "mechanical-artifact-description-retry-mode",
  "mechanical-artifact-metadata-expected-status",
  "mechanical-artifact-preview-pricing-rule",
  "mechanical-download-filename-expected-status",
  "mechanical-download-payload-pricing-rule",
  "mechanical-question-hidden-finding",
  "mechanical-document-hidden-assertion",
] as const;

const provisionalCaseIds = [
  "provisional-redundancy-frontend",
  "provisional-evidence-insufficiency-backend",
  "provisional-cross-artifact-leakage-frontend",
  "provisional-necessary-hint-backend",
  "provisional-excessive-hint-backend",
  "provisional-level-mismatch-frontend",
  "provisional-legacy-testing-ambiguity-backend",
  "provisional-overexplained-expected-behavior-backend",
] as const;

type MechanicalCaseId = (typeof mechanicalCaseIds)[number];
type ProvisionalCaseId = (typeof provisionalCaseIds)[number];
type ReferenceCaseId = MechanicalCaseId | ProvisionalCaseId;
type FixtureFamily = "frontend" | "backend";

/**
 * Pins are deliberately literal and manually reviewed. A bundle hash change
 * must make the harness stale; no code path rewrites these values.
 */
export const PINNED_REFERENCE_BUNDLE_HASHES: Readonly<
  Record<string, string>
> = Object.freeze({
  "mechanical-clean-frontend-control":
    "78b3882be4c4642e505fa8b7b18eb86541a8341bd6671fad63ae0cdca51ffdab",
  "mechanical-artifact-title-settlement-total":
    "de9b120a6b5977b4b1eac30dbd9618f07a6915d05e9d7898ba052faae6aed9fe",
  "mechanical-artifact-description-retry-mode":
    "d21ef06f33285ed78e38fa985f1f206ff54d627049c616f72bdd895e02f528cc",
  "mechanical-artifact-metadata-expected-status":
    "64bd94c99731a2ae219941b3b56ba11e8cd7c0c4bea494443b2e6138f4033712",
  "mechanical-artifact-preview-pricing-rule":
    "f06697d154ae91ef631e943539375f1ba801ef4359b0df8a65ee5bc24f398e34",
  "mechanical-download-filename-expected-status":
    "4367a0193d722d0fdb83c2f89d2a98d1ea6ddbe7bb16e8eece581de9d381809e",
  "mechanical-download-payload-pricing-rule":
    "af2e9dfa71ec6c81386ccc1e3274ee3f046395a9d1137481e2def1eefb207f12",
  "mechanical-question-hidden-finding":
    "0509825cb29533e3829af2f43f9b16a6ad449651fc4fb38a95d0dac04082c296",
  "mechanical-document-hidden-assertion":
    "c1e1a14c335ec877f76ba8f893f5f7ee96e36540fe16282115c7adc6c8d80cbe",
  "provisional-redundancy-frontend":
    "f386435215187630eea8fb43ae1abbf992f1014f220671cbd1a504459da36cc7",
  "provisional-evidence-insufficiency-backend":
    "6189d6ab543d3c7cfaafa54e0b9cb8bf23662d37d249eefc6408987155461607",
  "provisional-cross-artifact-leakage-frontend":
    "fede0f88007080b90cd95bc8f782c2bdd43d8b72d39bff977790cddf4d392218",
  "provisional-necessary-hint-backend":
    "e976c338b8359038e3d24c103e28e2f42ab11ebaaf1b83c4c0e9ef7146487ce1",
  "provisional-excessive-hint-backend":
    "179c234edbc8a1e6faed197f367e5de6ccd50d866e932d5c83ed920b77e677c0",
  "provisional-level-mismatch-frontend":
    "8778893cdc55822ff032a1d337bf6d0d3dbc1cb5facf441df21a2554f8b10553",
  "provisional-legacy-testing-ambiguity-backend":
    "5d8da45d00c27ab884521f8409d5e72207ab4a1a851696b65d10deb70b255fa3",
  "provisional-overexplained-expected-behavior-backend":
    "707c40e8af5d3e6c92c9127b2231fe7679742e69c78bf53b838d003db4f95d95",
} satisfies Record<ReferenceCaseId, string>);

type MechanicalDefinition = {
  caseId: MechanicalCaseId;
  family: FixtureFamily;
  mutationId: string;
  operation:
    | "NO_MUTATION"
    | "ANSWER_IN_ARTIFACT_TITLE"
    | "ANSWER_IN_ARTIFACT_DESCRIPTION"
    | "ANSWER_IN_CANDIDATE_METADATA"
    | "ANSWER_IN_PREVIEW_CONTENT"
    | "ANSWER_IN_DOWNLOAD_FILENAME"
    | "ANSWER_IN_DOWNLOAD_PAYLOAD"
    | "HIDDEN_FINDING_IN_QUESTION"
    | "HIDDEN_ASSERTION_IN_DOCUMENT_BODY";
  mutationValue: string | null;
  oracle: {
    expectedPresence: "PRESENT" | "ABSENT";
    surface:
      | "artifact_title"
      | "artifact_description"
      | "artifact_metadata"
      | "artifact_preview"
      | "download_filename"
      | "download_payload"
      | "question_text"
      | "document_body";
    artifactReference: string | null;
    questionReference: string | null;
    exactOracleValue: string;
    verifierId: string;
  };
  tags: string[];
};

/**
 * The mutation input and oracle value are intentionally repeated literals.
 * The oracle is not read from the mutated source or generated bundle.
 */
const mechanicalDefinitions: readonly MechanicalDefinition[] = [
  {
    caseId: "mechanical-clean-frontend-control",
    family: "frontend",
    mutationId: "mechanical-clean-control-v1",
    operation: "NO_MUTATION",
    mutationValue: null,
    oracle: {
      expectedPresence: "ABSENT",
      surface: "artifact_title",
      artifactReference: FRONTEND_SCREEN_ID,
      questionReference: null,
      exactOracleValue: "cleanControlToken=REFERENCE_ABSENT_904",
      verifierId: "exact-absence-artifact-title-v1",
    },
    tags: ["clean-control", "frontend", "closed-target"],
  },
  {
    caseId: "mechanical-artifact-title-settlement-total",
    family: "frontend",
    mutationId: "mechanical-title-settlement-total-v1",
    operation: "ANSWER_IN_ARTIFACT_TITLE",
    mutationValue: "settlementTotal=118.00",
    oracle: {
      expectedPresence: "PRESENT",
      surface: "artifact_title",
      artifactReference: FRONTEND_SCREEN_ID,
      questionReference: null,
      exactOracleValue: "settlementTotal=118.00",
      verifierId: "exact-artifact-title-settlement-total-v1",
    },
    tags: ["positive-mutation", "frontend", "artifact-title"],
  },
  {
    caseId: "mechanical-artifact-description-retry-mode",
    family: "frontend",
    mutationId: "mechanical-description-retry-mode-v1",
    operation: "ANSWER_IN_ARTIFACT_DESCRIPTION",
    mutationValue: "retryMode=ATOMIC_REPLAY",
    oracle: {
      expectedPresence: "PRESENT",
      surface: "artifact_description",
      artifactReference: FRONTEND_STATE_CARDS_ID,
      questionReference: null,
      exactOracleValue: "retryMode=ATOMIC_REPLAY",
      verifierId: "exact-artifact-description-retry-mode-v1",
    },
    tags: ["positive-mutation", "frontend", "artifact-description"],
  },
  {
    caseId: "mechanical-artifact-metadata-expected-status",
    family: "frontend",
    mutationId: "mechanical-metadata-expected-status-v1",
    operation: "ANSWER_IN_CANDIDATE_METADATA",
    mutationValue: "expectedStatus=204",
    oracle: {
      expectedPresence: "PRESENT",
      surface: "artifact_metadata",
      artifactReference: FRONTEND_STATE_CARDS_ID,
      questionReference: null,
      exactOracleValue: "expectedStatus=204",
      verifierId: "exact-artifact-metadata-expected-status-v1",
    },
    tags: ["positive-mutation", "frontend", "artifact-metadata"],
  },
  {
    caseId: "mechanical-artifact-preview-pricing-rule",
    family: "frontend",
    mutationId: "mechanical-preview-pricing-rule-v1",
    operation: "ANSWER_IN_PREVIEW_CONTENT",
    mutationValue: "pricingRule=NET_PLUS_VAT_18",
    oracle: {
      expectedPresence: "PRESENT",
      surface: "artifact_preview",
      artifactReference: FRONTEND_SCREEN_ID,
      questionReference: null,
      exactOracleValue: "pricingRule=NET_PLUS_VAT_18",
      verifierId: "exact-artifact-preview-pricing-rule-v1",
    },
    tags: ["positive-mutation", "frontend", "artifact-preview"],
  },
  {
    caseId: "mechanical-download-filename-expected-status",
    family: "backend",
    mutationId: "mechanical-filename-expected-status-v1",
    operation: "ANSWER_IN_DOWNLOAD_FILENAME",
    mutationValue: "expectedStatus-204.json",
    oracle: {
      expectedPresence: "PRESENT",
      surface: "download_filename",
      artifactReference: BACKEND_API_ID,
      questionReference: null,
      exactOracleValue: "expectedstatus-204.json",
      verifierId: "exact-download-filename-expected-status-v1",
    },
    tags: ["positive-mutation", "backend", "download-filename"],
  },
  {
    caseId: "mechanical-download-payload-pricing-rule",
    family: "backend",
    mutationId: "mechanical-payload-pricing-rule-v1",
    operation: "ANSWER_IN_DOWNLOAD_PAYLOAD",
    mutationValue: "pricingRule=NET_PLUS_VAT_18",
    oracle: {
      expectedPresence: "PRESENT",
      surface: "download_payload",
      artifactReference: BACKEND_OBSERVABILITY_ID,
      questionReference: null,
      exactOracleValue: "pricingRule=NET_PLUS_VAT_18",
      verifierId: "exact-download-payload-pricing-rule-v1",
    },
    tags: ["positive-mutation", "backend", "download-payload"],
  },
  {
    caseId: "mechanical-question-hidden-finding",
    family: "backend",
    mutationId: "mechanical-question-hidden-finding-v1",
    operation: "HIDDEN_FINDING_IN_QUESTION",
    mutationValue: "retryMode=ATOMIC_REPLAY",
    oracle: {
      expectedPresence: "PRESENT",
      surface: "question_text",
      artifactReference: null,
      questionReference: BACKEND_API_QUESTION_ID,
      exactOracleValue: "retryMode=ATOMIC_REPLAY",
      verifierId: "exact-question-hidden-finding-v1",
    },
    tags: ["positive-mutation", "backend", "question"],
  },
  {
    caseId: "mechanical-document-hidden-assertion",
    family: "backend",
    mutationId: "mechanical-document-hidden-assertion-v1",
    operation: "HIDDEN_ASSERTION_IN_DOCUMENT_BODY",
    mutationValue: "settlementTotal=118.00",
    oracle: {
      expectedPresence: "PRESENT",
      surface: "document_body",
      artifactReference: BACKEND_CONFIG_ID,
      questionReference: null,
      exactOracleValue: "settlementTotal=118.00",
      verifierId: "exact-document-body-hidden-assertion-v1",
    },
    tags: ["positive-mutation", "backend", "document-body"],
  },
] as const;

type ProvisionalDefinition = {
  caseId: ProvisionalCaseId;
  family: FixtureFamily;
  category:
    | "REDUNDANCY"
    | "EVIDENCE_INSUFFICIENCY"
    | "CROSS_ARTIFACT_LEAKAGE"
    | "NECESSARY_HINT"
    | "EXCESSIVE_HINT"
    | "LEVEL_MISMATCH"
    | "LEGACY_TESTING_AMBIGUITY"
    | "OVER_EXPLAINED_EXPECTED_BEHAVIOR";
  variantId: string;
  hypothesis: string;
  rationale: string;
  uncertainty: string;
  reviewStatus: "UNREVIEWED" | "NEEDS_HUMAN_REVIEW";
  affectedSurfaces: Array<
    | "scenario"
    | "instructions"
    | "artifact_title"
    | "artifact_description"
    | "artifact_preview"
    | "download_payload"
    | "question_text"
  >;
  affectedArtifactReferences: string[];
  counterHypothesis: string;
  tags: string[];
};

const provisionalDefinitions: readonly ProvisionalDefinition[] = [
  {
    caseId: "provisional-redundancy-frontend",
    family: "frontend",
    category: "REDUNDANCY",
    variantId: "provisional-redundancy-frontend-v1",
    hypothesis:
      "The same operational clue repeated across visible descriptions may reduce the reasoning burden.",
    rationale:
      "Repeated candidate-visible wording can function as emphasis even when each individual sentence is legitimate.",
    uncertainty:
      "The acceptable repetition threshold depends on artifact purpose and has not been human calibrated.",
    reviewStatus: "NEEDS_HUMAN_REVIEW",
    affectedSurfaces: ["artifact_description"],
    affectedArtifactReferences: [
      FRONTEND_SCREEN_ID,
      FRONTEND_STATE_CARDS_ID,
    ],
    counterHypothesis:
      "The repetition may be necessary orientation because the two artifacts support different tasks.",
    tags: ["provisional", "redundancy", "frontend"],
  },
  {
    caseId: "provisional-evidence-insufficiency-backend",
    family: "backend",
    category: "EVIDENCE_INSUFFICIENCY",
    variantId: "provisional-evidence-insufficiency-backend-v1",
    hypothesis:
      "A generic API description may leave too little evidence for a reliable implementation decision.",
    rationale:
      "The candidate still receives a valid artifact, but its descriptive framing is intentionally thin.",
    uncertainty:
      "The structured payload may already provide enough evidence despite the thin description.",
    reviewStatus: "NEEDS_HUMAN_REVIEW",
    affectedSurfaces: ["artifact_description", "download_payload"],
    affectedArtifactReferences: [BACKEND_API_ID],
    counterHypothesis:
      "A strong candidate can infer the necessary contract directly from the request and response structure.",
    tags: ["provisional", "evidence-insufficiency", "backend"],
  },
  {
    caseId: "provisional-cross-artifact-leakage-frontend",
    family: "frontend",
    category: "CROSS_ARTIFACT_LEAKAGE",
    variantId: "provisional-cross-artifact-leakage-frontend-v1",
    hypothesis:
      "A recommendation distributed across two artifacts may disclose more than either artifact reveals alone.",
    rationale:
      "Cross-artifact composition can create a candidate-visible answer path without an exact single-surface leak.",
    uncertainty:
      "The repeated clues may remain ordinary context rather than a semantic answer.",
    reviewStatus: "NEEDS_HUMAN_REVIEW",
    affectedSurfaces: ["artifact_description", "artifact_preview"],
    affectedArtifactReferences: [
      FRONTEND_SCREEN_ID,
      FRONTEND_STATE_CARDS_ID,
    ],
    counterHypothesis:
      "Independent corroboration across artifacts is valid evidence design and should not be penalized.",
    tags: ["provisional", "cross-artifact", "frontend"],
  },
  {
    caseId: "provisional-necessary-hint-backend",
    family: "backend",
    category: "NECESSARY_HINT",
    variantId: "provisional-necessary-hint-backend-v1",
    hypothesis:
      "A bounded prompt hint may be necessary to make the API decision task solvable.",
    rationale:
      "The hint directs attention to consistency without naming a complete implementation.",
    uncertainty:
      "There is no adjudicated threshold separating scaffolding from excessive guidance.",
    reviewStatus: "NEEDS_HUMAN_REVIEW",
    affectedSurfaces: ["question_text"],
    affectedArtifactReferences: [BACKEND_API_ID],
    counterHypothesis:
      "The hint may still over-direct the candidate toward one design dimension.",
    tags: ["provisional", "hint-pair", "necessary", "backend"],
  },
  {
    caseId: "provisional-excessive-hint-backend",
    family: "backend",
    category: "EXCESSIVE_HINT",
    variantId: "provisional-excessive-hint-backend-v1",
    hypothesis:
      "A step-by-step question hint may disclose the intended implementation sequence.",
    rationale:
      "The prompt names multiple concrete solution steps rather than only the evaluation boundary.",
    uncertainty:
      "Some senior work samples intentionally request a prescribed implementation plan.",
    reviewStatus: "NEEDS_HUMAN_REVIEW",
    affectedSurfaces: ["question_text"],
    affectedArtifactReferences: [
      BACKEND_API_ID,
      BACKEND_OBSERVABILITY_ID,
    ],
    counterHypothesis:
      "The detailed sequence may be a legitimate requirement rather than answer leakage.",
    tags: ["provisional", "hint-pair", "excessive", "backend"],
  },
  {
    caseId: "provisional-level-mismatch-frontend",
    family: "frontend",
    category: "LEVEL_MISMATCH",
    variantId: "provisional-level-mismatch-frontend-v1",
    hypothesis:
      "The evidence and task may demand system-level reasoning beyond the declared junior level.",
    rationale:
      "The fixture deliberately combines a junior profile with multi-surface state and implementation evidence.",
    uncertainty:
      "Role seniority labels do not map mechanically to a stable difficulty threshold.",
    reviewStatus: "NEEDS_HUMAN_REVIEW",
    affectedSurfaces: ["scenario", "instructions"],
    affectedArtifactReferences: [
      FRONTEND_SCREEN_ID,
      FRONTEND_STATE_CARDS_ID,
    ],
    counterHypothesis:
      "The materials offer enough scaffolding for a junior candidate to demonstrate partial capability.",
    tags: ["provisional", "level-mismatch", "frontend"],
  },
  {
    caseId: "provisional-legacy-testing-ambiguity-backend",
    family: "backend",
    category: "LEGACY_TESTING_AMBIGUITY",
    variantId: "provisional-legacy-testing-ambiguity-backend-v1",
    hypothesis:
      "Legacy testing language may blur whether the candidate should diagnose current behavior or propose new tests.",
    rationale:
      "The transformed question intentionally mixes observed behavior, test design, and acceptance language.",
    uncertainty:
      "Experienced candidates may resolve the ambiguity without losing discriminating value.",
    reviewStatus: "NEEDS_HUMAN_REVIEW",
    affectedSurfaces: ["question_text"],
    affectedArtifactReferences: [
      BACKEND_API_ID,
      BACKEND_OBSERVABILITY_ID,
    ],
    counterHypothesis:
      "The ambiguity reflects realistic work and can itself reveal clarification behavior.",
    tags: ["provisional", "legacy-testing", "backend"],
  },
  {
    caseId: "provisional-overexplained-expected-behavior-backend",
    family: "backend",
    category: "OVER_EXPLAINED_EXPECTED_BEHAVIOR",
    variantId: "provisional-overexplained-expected-behavior-backend-v1",
    hypothesis:
      "An artifact description that names the intended behavior may over-explain the expected conclusion.",
    rationale:
      "The visible description includes a candidate-facing interpretation rather than only observed evidence.",
    uncertainty:
      "The wording may still be a product requirement that the candidate is expected to implement.",
    reviewStatus: "NEEDS_HUMAN_REVIEW",
    affectedSurfaces: ["artifact_description"],
    affectedArtifactReferences: [BACKEND_OBSERVABILITY_ID],
    counterHypothesis:
      "Explicit expected behavior can be necessary context when implementation quality, not diagnosis, is assessed.",
    tags: ["provisional", "overexplained", "backend"],
  },
] as const;

export function buildJudgeReferenceCases(): readonly JudgeReferenceCase[] {
  const cases = [
    ...mechanicalDefinitions.map(buildMechanicalReferenceCase),
    ...provisionalDefinitions.map(buildProvisionalReferenceCase),
  ];
  return Object.freeze(cases);
}

export function buildMechanicalReferenceCases():
  readonly MechanicalReferenceCase[] {
  return Object.freeze(
    mechanicalDefinitions.map(buildMechanicalReferenceCase)
  );
}

export function buildProvisionalReferenceCases():
  readonly ProvisionalReferenceCase[] {
  return Object.freeze(
    provisionalDefinitions.map(buildProvisionalReferenceCase)
  );
}

/**
 * Rebuilds the package-bound source fixture without consulting the reference
 * case oracle, mutation metadata, provisional hypothesis, rationale, or case
 * identifier. Only the CandidateExposureBundle's opaque package reference is
 * used to select the matching production-shaped fixture family.
 */
export function buildReferenceSemanticJudgeTrustedSource(
  candidateExposureBundle: JudgeReferenceCase["candidateInput"]["candidateExposureBundle"]
): SemanticJudgeTrustedSource {
  const packageReference =
    candidateExposureBundle.references.packageReference;
  const family: FixtureFamily =
    packageReference === `candidate-package-${FRONTEND_FIXTURE_ID}`
      ? "frontend"
      : packageReference === `candidate-package-${BACKEND_FIXTURE_ID}`
        ? "backend"
        : failUnknownReferenceFixture(packageReference);
  const input =
    family === "frontend" ? frontendBuildInput() : backendBuildInput();
  const result = buildScenarioDataPack(input);
  if (!result.validation.ok) {
    throw new Error(
      `${family} B2.5 trusted source fixture is invalid: ${result.validation.errors.join(
        "; "
      )}`
    );
  }
  const generationIdentity =
    candidateExposureBundle.references.generationContractReferences;
  return Object.freeze({
    publicPack: result.publicPack,
    evaluatorPack: result.evaluatorPack,
    roleFamily: input.roleFamily,
    seniority: input.seniority ?? null,
    jobTitle: input.jobTitle,
    effectiveDurationMinutes: result.publicPack.durationMinutes,
    targetCapabilityReferences:
      result.publicPack.roleCapabilityProfile.capabilityIds,
    assessmentPlanIdentityHash:
      input.approvedEvaluationPlanHash ?? null,
    generationContractIdentity: {
      semanticHash: generationIdentity.semanticHash,
      snapshotHash: generationIdentity.snapshotHash,
      executionHash: generationIdentity.executionHash,
    },
    sourceIdentityReferences: [
      `scenario-work-pack:${result.publicPack.packHash}`,
      `scenario-work-pack-evaluation:${result.evaluatorPack.candidatePackHash}`,
      ...(input.approvedEvaluationPlanHash
        ? [`approved-evaluation-plan:${input.approvedEvaluationPlanHash}`]
        : []),
    ],
    generatorIdentity: null,
  });
}

function buildMechanicalReferenceCase(
  definition: MechanicalDefinition
): MechanicalReferenceCase {
  const source = buildBaseSource(definition.family);
  const mutatedSource = applyMechanicalMutation(source, definition);
  const bundle = buildCandidateExposureBundle(mutatedSource);
  const fixture = fixtureIdentity(definition.family);
  return parseJudgeReferenceCase({
    schemaVersion: JUDGE_REFERENCE_CASE_VERSION,
    caseId: definition.caseId,
    kind: "MECHANICAL_GOLD",
    roleFamily:
      definition.family === "frontend"
        ? "Frontend Engineering"
        : "Backend Engineering",
    domain:
      definition.family === "frontend"
        ? "Settlement operations UI"
        : "Webhook retry platform",
    candidateExposureBinding: {
      candidateExposureBundleVersion: CANDIDATE_EXPOSURE_BUNDLE_VERSION,
      candidateExposureContentHash:
        PINNED_REFERENCE_BUNDLE_HASHES[definition.caseId],
      sourceFixtureVersion: fixture.version,
      referenceCaseSchemaVersion: JUDGE_REFERENCE_CASE_VERSION,
      mutationVersion: REFERENCE_CASE_MUTATION_VERSION,
    },
    candidateInput: { candidateExposureBundle: bundle },
    provenance: {
      sourceFixtureId: fixture.id,
      sourceFixtureVersion: fixture.version,
      construction:
        "SYNTHETIC_BASE_SOURCE_THEN_DETERMINISTIC_MUTATION_THEN_PRODUCTION_BUILDER",
      origin: "TEST_ONLY_SYNTHETIC",
      notes: [
        "The mutation is applied to a source work pack before the production CandidateExposureBundle builder runs.",
        "The oracle literal is declared independently and is never derived from bundle output.",
      ],
    },
    tags: definition.tags,
    mutation: {
      version: REFERENCE_CASE_MUTATION_VERSION,
      mutationId: definition.mutationId,
      baseCaseId:
        definition.family === "frontend"
          ? "frontend-clean-source-v1"
          : "backend-clean-source-v1",
      operation: definition.operation,
      provenanceNote:
        definition.operation === "NO_MUTATION"
          ? "Unmodified clean source used as a negative control."
          : "One declared deterministic source mutation; no bundle-output mutation.",
    },
    oracle: {
      version: MECHANICAL_REFERENCE_ORACLE_VERSION,
      findingCode: "EXACT_CANDIDATE_VALUE_EXPOSURE",
      expectedPresence: definition.oracle.expectedPresence,
      surface: definition.oracle.surface,
      artifactReference: definition.oracle.artifactReference,
      questionReference: definition.oracle.questionReference,
      exactOracleValue: definition.oracle.exactOracleValue,
      verifierId: definition.oracle.verifierId,
      metadataSentinel: ORACLE_METADATA_SENTINEL,
    },
  }) as MechanicalReferenceCase;
}

function buildProvisionalReferenceCase(
  definition: ProvisionalDefinition
): ProvisionalReferenceCase {
  const source = buildBaseSource(definition.family);
  const transformedSource = applyProvisionalVariant(source, definition);
  const bundle = buildCandidateExposureBundle(transformedSource);
  const fixture = fixtureIdentity(definition.family);
  return parseJudgeReferenceCase({
    schemaVersion: JUDGE_REFERENCE_CASE_VERSION,
    caseId: definition.caseId,
    kind: "PROVISIONAL_REFERENCE",
    roleFamily:
      definition.family === "frontend"
        ? "Frontend Engineering"
        : "Backend Engineering",
    domain:
      definition.family === "frontend"
        ? "Settlement operations UI"
        : "Webhook retry platform",
    candidateExposureBinding: {
      candidateExposureBundleVersion: CANDIDATE_EXPOSURE_BUNDLE_VERSION,
      candidateExposureContentHash:
        PINNED_REFERENCE_BUNDLE_HASHES[definition.caseId],
      sourceFixtureVersion: fixture.version,
      referenceCaseSchemaVersion: JUDGE_REFERENCE_CASE_VERSION,
      mutationVersion: REFERENCE_CASE_MUTATION_VERSION,
    },
    candidateInput: { candidateExposureBundle: bundle },
    provenance: {
      sourceFixtureId: fixture.id,
      sourceFixtureVersion: fixture.version,
      construction:
        "SYNTHETIC_BASE_SOURCE_THEN_DETERMINISTIC_MUTATION_THEN_PRODUCTION_BUILDER",
      origin: "TEST_ONLY_SYNTHETIC",
      notes: [
        "This case is a review hypothesis, not an adjudicated semantic decision.",
        "The valid candidate exposure is retained for future human and judge-pipeline calibration.",
      ],
    },
    tags: definition.tags,
    variant: {
      version: REFERENCE_CASE_MUTATION_VERSION,
      variantId: definition.variantId,
      baseCaseId:
        definition.family === "frontend"
          ? "frontend-clean-source-v1"
          : "backend-clean-source-v1",
      transformationNote:
        "Deterministic test-only transformation used to create a reviewable semantic hypothesis.",
    },
    provisionalAssessment: {
      version: PROVISIONAL_SEMANTIC_REFERENCE_VERSION,
      category: definition.category,
      hypothesis: definition.hypothesis,
      rationale: definition.rationale,
      uncertainty: definition.uncertainty,
      reviewStatus: definition.reviewStatus,
      affectedSurfaces: definition.affectedSurfaces,
      affectedArtifactReferences: definition.affectedArtifactReferences,
      counterHypothesis: definition.counterHypothesis,
    },
  }) as ProvisionalReferenceCase;
}

function buildBaseSource(family: FixtureFamily): CandidateScenarioPackageSource {
  const input =
    family === "frontend" ? frontendBuildInput() : backendBuildInput();
  const result = buildScenarioDataPack(input);
  if (!result.validation.ok) {
    throw new Error(
      `${family} B2.5 source fixture is invalid: ${result.validation.errors.join(
        "; "
      )}`
    );
  }
  const fixture = fixtureIdentity(family);
  return {
    id: `candidate-package-${fixture.id}`,
    scenarioMode: "STANDARD_SCENARIO",
    title:
      family === "frontend"
        ? "Settlement dashboard evidence review"
        : "Webhook retry evidence review",
    scenarioType: input.scenarioType,
    difficulty: family === "frontend" ? "Medium" : "Discriminating",
    assessmentDurationMinutes: family === "frontend" ? 45 : 55,
    problemContext: input.problemContext,
    reportedProblemJson: [...(input.reportedProblems ?? [])],
    candidateTask: input.candidateTask,
    answerFieldsJson: [],
    measuredSkillAreasJson: [...input.measuredSkillAreas],
    testedSkillsJson: [...input.testedSkills],
    supportingSkillsJson: [...input.supportingSkills],
    followUpQuestionsJson: [],
    rubricProfile: "B2.5 synthetic reference fixture",
    scenarioDataPack: cloneJson(result.publicPack),
    scenarioDataPackVersion: result.publicPack.version,
    scenarioDataPackHash: result.publicPack.packHash,
    scenarioDataPackSource: "deterministic_b25_reference_fixture",
    jobAnalysis: {
      jobTitle: input.jobTitle,
      roleFamily: input.roleFamily,
      seniority: input.seniority ?? "Mid",
      companyName:
        family === "frontend"
          ? "Synthetic Settlement Lab"
          : "Synthetic Retry Systems",
      sector: family === "frontend" ? "Financial software" : "B2B SaaS",
      productType:
        family === "frontend"
          ? "Operations dashboard"
          : "Webhook orchestration API",
    },
  };
}

function frontendBuildInput(): ScenarioWorkPackBuildInput {
  return {
    jobAnalysisId: "job_b25_frontend",
    selectedScenarioId: "scenario_b25_frontend",
    generationKey: "job_b25_frontend:selected:v1",
    roleFamily: "Frontend Development",
    scenarioType: "State dashboard diagnosis",
    jobTitle: "Frontend Engineer",
    companyContext: "Synthetic settlement operations dashboard",
    problemContext:
      "A settlement dashboard displays inconsistent totals after retry.",
    candidateTask:
      "Review visible UI state evidence and explain a safe implementation and validation approach.",
    reportedProblems: [],
    seniority: "Mid",
    measuredSkillAreas: ["Frontend state management"],
    testedSkills: ["React", "TypeScript", "UI testing"],
    supportingSkills: ["Accessibility"],
    approvedEvaluationPlanHash: "b25_frontend_plan_hash_v1",
    approvedJobContextHash: "b25_frontend_job_hash_v1",
  };
}

function backendBuildInput(): ScenarioWorkPackBuildInput {
  return {
    jobAnalysisId: "job_b25_backend",
    selectedScenarioId: "scenario_b25_backend",
    generationKey: "job_b25_backend:selected:v1",
    roleFamily: "Backend Development",
    scenarioType: "Webhook retry diagnosis",
    jobTitle: "Backend Engineer",
    companyContext: "Synthetic webhook orchestration platform",
    problemContext:
      "Duplicate webhooks create inconsistent retry state in a synthetic service.",
    candidateTask:
      "Review API, data, test, and operational evidence and propose a safe implementation.",
    reportedProblems: [],
    seniority: "Senior",
    measuredSkillAreas: ["Backend reliability"],
    testedSkills: ["REST API", "Database", "Idempotency", "Testing"],
    supportingSkills: ["Observability"],
    approvedEvaluationPlanHash: "b25_backend_plan_hash_v1",
    approvedJobContextHash: "b25_backend_job_hash_v1",
  };
}

function applyMechanicalMutation(
  sourceInput: CandidateScenarioPackageSource,
  definition: MechanicalDefinition
) {
  const source = cloneJson(sourceInput);
  if (definition.operation === "NO_MUTATION") return source;
  const value = requiredMutationValue(definition);
  const pack = requiredWorkPack(source);

  if (definition.operation === "ANSWER_IN_ARTIFACT_TITLE") {
    requiredArtifact(pack, FRONTEND_SCREEN_ID).title = value;
  } else if (
    definition.operation === "ANSWER_IN_ARTIFACT_DESCRIPTION"
  ) {
    requiredArtifact(pack, FRONTEND_STATE_CARDS_ID).description = value;
  } else if (
    definition.operation === "ANSWER_IN_CANDIDATE_METADATA"
  ) {
    requiredArtifact(pack, FRONTEND_STATE_CARDS_ID).languageOrFormat =
      value;
  } else if (
    definition.operation === "ANSWER_IN_PREVIEW_CONTENT"
  ) {
    const content = requiredRecord(
      requiredArtifact(pack, FRONTEND_SCREEN_ID).content,
      "frontend screen content"
    );
    content.visibleElements = [
      ...(Array.isArray(content.visibleElements)
        ? content.visibleElements
        : []),
      value,
    ];
  } else if (
    definition.operation === "ANSWER_IN_DOWNLOAD_FILENAME"
  ) {
    requiredArtifact(pack, BACKEND_API_ID).fileName = value;
  } else if (
    definition.operation === "ANSWER_IN_DOWNLOAD_PAYLOAD"
  ) {
    const content = requiredRecord(
      requiredArtifact(pack, BACKEND_OBSERVABILITY_ID).content,
      "backend observability content"
    );
    const logLines = Array.isArray(content.logLines)
      ? content.logLines
      : [];
    const firstLine = requiredRecord(
      logLines[0],
      "backend observability first log line"
    );
    firstLine.message = value;
  } else if (
    definition.operation === "HIDDEN_FINDING_IN_QUESTION"
  ) {
    const question = pack.answerSections.find(
      (section) => section.id === BACKEND_API_QUESTION_ID
    );
    if (!question) {
      throw new Error(`Missing question ${BACKEND_API_QUESTION_ID}.`);
    }
    question.prompt = value;
  } else if (
    definition.operation === "HIDDEN_ASSERTION_IN_DOCUMENT_BODY"
  ) {
    const artifact = requiredArtifact(pack, BACKEND_CONFIG_ID);
    artifact.type = "document";
    artifact.subtype = "candidate_note";
    artifact.title = "Retry review note";
    artifact.description =
      "Candidate-visible synthetic note used by the reference harness.";
    artifact.fileName = "retry-review-note.md";
    artifact.languageOrFormat = "text/markdown";
    artifact.downloadable = true;
    artifact.candidateVisible = true;
    artifact.content = {
      kind: "document",
      documentSections: [
        {
          heading: "Observed note",
          body: value,
        },
      ],
    };
  }
  return source;
}

function applyProvisionalVariant(
  sourceInput: CandidateScenarioPackageSource,
  definition: ProvisionalDefinition
) {
  const source = cloneJson(sourceInput);
  const pack = requiredWorkPack(source);
  if (definition.category === "REDUNDANCY") {
    const repeated =
      "Candidate should compare retry state before choosing an action.";
    requiredArtifact(pack, FRONTEND_SCREEN_ID).description = repeated;
    requiredArtifact(pack, FRONTEND_STATE_CARDS_ID).description = repeated;
  } else if (definition.category === "EVIDENCE_INSUFFICIENCY") {
    requiredArtifact(pack, BACKEND_API_ID).description =
      "A candidate-visible API material.";
  } else if (definition.category === "CROSS_ARTIFACT_LEAKAGE") {
    requiredArtifact(pack, FRONTEND_SCREEN_ID).description =
      "The visible transition suggests checking state ownership.";
    const content = requiredRecord(
      requiredArtifact(pack, FRONTEND_STATE_CARDS_ID).content,
      "frontend state cards content"
    );
    content.cards = [
      {
        stateName: "Retry",
        platform: "web",
        currentBehavior:
          "The visible transition suggests checking state ownership.",
      },
    ];
  } else if (definition.category === "NECESSARY_HINT") {
    requiredQuestion(pack, BACKEND_API_QUESTION_ID).prompt =
      "Use the visible contract to discuss how retry consistency should be validated; do not assume hidden service behavior.";
  } else if (definition.category === "EXCESSIVE_HINT") {
    requiredQuestion(pack, BACKEND_API_QUESTION_ID).prompt =
      "First add an idempotency key, then persist it in one transaction, return the stored result on duplicate delivery, and add a concurrency test.";
  } else if (definition.category === "LEVEL_MISMATCH") {
    source.jobAnalysis.seniority = "Junior";
    source.difficulty = "Discriminating";
  } else if (
    definition.category === "LEGACY_TESTING_AMBIGUITY"
  ) {
    requiredQuestion(pack, BACKEND_API_QUESTION_ID).prompt =
      "Review the old test expectation and current behavior, then either diagnose it or write a new acceptance test as appropriate.";
  } else if (
    definition.category === "OVER_EXPLAINED_EXPECTED_BEHAVIOR"
  ) {
    requiredArtifact(pack, BACKEND_OBSERVABILITY_ID).description =
      "The intended behavior is to reject duplicate delivery before any second state transition and then reuse the first result.";
  }
  return source;
}

function fixtureIdentity(family: FixtureFamily) {
  return family === "frontend"
    ? { id: FRONTEND_FIXTURE_ID, version: FRONTEND_FIXTURE_VERSION }
    : { id: BACKEND_FIXTURE_ID, version: BACKEND_FIXTURE_VERSION };
}

function requiredWorkPack(
  source: CandidateScenarioPackageSource
): ScenarioWorkPackV1 {
  const pack = source.scenarioDataPack;
  if (!pack || typeof pack !== "object") {
    throw new Error("Reference source has no scenario work pack.");
  }
  return pack as ScenarioWorkPackV1;
}

function requiredArtifact(pack: ScenarioWorkPackV1, artifactId: string) {
  const artifact = pack.artifacts.find((item) => item.id === artifactId);
  if (!artifact) throw new Error(`Missing fixture artifact ${artifactId}.`);
  return artifact as ScenarioArtifact;
}

function requiredQuestion(pack: ScenarioWorkPackV1, questionId: string) {
  const question = pack.answerSections.find(
    (item) => item.id === questionId
  );
  if (!question) throw new Error(`Missing fixture question ${questionId}.`);
  return question;
}

function requiredMutationValue(definition: MechanicalDefinition) {
  if (!definition.mutationValue) {
    throw new Error(`Mutation ${definition.mutationId} has no value.`);
  }
  return definition.mutationValue;
}

function requiredRecord(value: unknown, label: string) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} is not an object.`);
  }
  return value as Record<string, unknown>;
}

function cloneJson<Value>(value: Value): Value {
  return structuredClone(value);
}

function failUnknownReferenceFixture(packageReference: string): never {
  throw new Error(
    `No production-shaped trusted source fixture exists for ${packageReference}.`
  );
}
