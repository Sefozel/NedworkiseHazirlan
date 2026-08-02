import {
  ARTIFACT_CANDIDATE_FIELD_CLASSES,
  ARTIFACT_EVALUATOR_ONLY_FIELD_NAMES,
  ARTIFACT_KNOWN_LEAF_FIELD_CLASSES,
  LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  candidateFieldPolicyForCanonicalArtifactType,
  normalizeArtifactContractPolicyText,
  type ArtifactCandidateFieldClass,
} from "@/lib/artifact-contract-field-policy";
import {
  getCandidateArtifactAllowedNonEmptyPaths,
  normalizeCandidateArtifactContractType,
  resolveCandidateArtifactContentContract,
} from "@/lib/candidate-artifact-content-contract";
import {
  ARTIFACT_TYPES,
  type ArtifactContractType,
} from "@/lib/artifact-contract-types";

export const ARTIFACT_CONTRACT_REGISTRY_VERSION =
  "artifact-contract-registry-b2.3-v4" as const;

export type { ArtifactContractType } from "@/lib/artifact-contract-types";

export const ARTIFACT_CONTRACT_STATUSES = [
  "established",
  "partial",
  "legacy_incomplete",
] as const;

export type ArtifactContractStatus =
  (typeof ARTIFACT_CONTRACT_STATUSES)[number];

export const ARTIFACT_UNKNOWN_FIELD_POLICIES = [
  "reject_unclassified",
  "legacy_parent_inheritance_or_known_leaf",
] as const;

export type ArtifactUnknownFieldPolicy =
  (typeof ARTIFACT_UNKNOWN_FIELD_POLICIES)[number];

export const ARTIFACT_EVALUATOR_INDEXING_MODES = [
  "typed_logical_fields",
  "state_card_fields_with_generic_fallback",
  "generic_projected_fields",
] as const;

export type ArtifactEvaluatorIndexingMode =
  (typeof ARTIFACT_EVALUATOR_INDEXING_MODES)[number];

export const ARTIFACT_CANONICALIZER_INDEXING_MODES = [
  "typed_logical_fields",
  "state_card_fields",
  "generic_projected_fields",
] as const;

export type ArtifactCanonicalizerIndexingMode =
  (typeof ARTIFACT_CANONICALIZER_INDEXING_MODES)[number];

export const CANDIDATE_EVIDENCE_MODALITIES = [
  "source_code",
  "screen_render",
  "api_trace",
  "state_trace",
  "event_log",
  "failing_test",
  "data_table",
  "schema_configuration",
  "derived_summary",
  "document_context",
  "other",
] as const;

export type CandidateEvidenceModality =
  (typeof CANDIDATE_EVIDENCE_MODALITIES)[number];

export const ARTIFACT_REPAIR_OPERATIONS = [
  "patch_issue_owned_field",
  "clear_disallowed_field",
  "relocate_disallowed_content",
  "add_referenced_repair_artifact",
] as const;

export type ArtifactRepairOperation =
  (typeof ARTIFACT_REPAIR_OPERATIONS)[number];

export const ARTIFACT_PREVIEW_STRATEGIES = [
  "typed_visual",
  "typed_table",
  "typed_api",
  "typed_code",
  "typed_repro_observation",
  "typed_existing_test_case",
  "inline_text_or_content_shape",
  "content_shape_or_empty",
] as const;

export type ArtifactPreviewStrategy =
  (typeof ARTIFACT_PREVIEW_STRATEGIES)[number];

export const ARTIFACT_DOWNLOAD_STRATEGIES = [
  "csv",
  "log_text",
  "source_file",
  "api_json",
  "schema_json",
  "configuration_file",
  "repro_observation_json",
  "existing_test_case_json",
  "structured_json",
  "text_markdown_or_structured_json",
] as const;

export type ArtifactDownloadStrategy =
  (typeof ARTIFACT_DOWNLOAD_STRATEGIES)[number];

export const ARTIFACT_REPAIR_ENFORCEMENT_MODES = [
  "typed_content_contract_and_external_repair",
  "legacy_external_repair",
] as const;

export type ArtifactRepairEnforcementMode =
  (typeof ARTIFACT_REPAIR_ENFORCEMENT_MODES)[number];

export const ARTIFACT_REPAIR_OWNERSHIP_MODES = [
  "issue_owned_only",
] as const;

export type ArtifactRepairOwnershipMode =
  (typeof ARTIFACT_REPAIR_OWNERSHIP_MODES)[number];

export const ARTIFACT_PREVIEW_ELIGIBILITY_MODES = [
  "content_shape_required",
] as const;

export type ArtifactPreviewEligibilityMode =
  (typeof ARTIFACT_PREVIEW_ELIGIBILITY_MODES)[number];

export const ARTIFACT_PREVIEW_SELECTION_MODES = [
  "type_and_content_shape",
] as const;

export type ArtifactPreviewSelectionMode =
  (typeof ARTIFACT_PREVIEW_SELECTION_MODES)[number];

export const ARTIFACT_DOWNLOAD_PAYLOAD_POLICIES = [
  "type_or_content_specific_with_generic_fallback",
  "typed_contract_only",
] as const;

export type ArtifactDownloadPayloadPolicy =
  (typeof ARTIFACT_DOWNLOAD_PAYLOAD_POLICIES)[number];

export const ARTIFACT_FILE_NAME_POLICIES = [
  "optional_candidate_metadata_and_sanitized_download_fallback",
] as const;

export type ArtifactFileNamePolicy =
  (typeof ARTIFACT_FILE_NAME_POLICIES)[number];

export const ARTIFACT_CONTRACT_REASON_CODES = [
  "TYPED_CONTENT_CONTRACT_PRESENT",
  "RAW_COMPILED_CONTENT_PATHS_DIFFER",
  "LEGACY_FIELD_POLICY_COMPATIBILITY",
  "LEGACY_GENERIC_EVIDENCE_INDEXING",
  "STATE_CARD_EVALUATOR_HYBRID_INDEXING",
  "A4_API_STAGE_BOUNDARY_PARTIAL",
  "A5_TEST_CASES_GENERIC_EVIDENCE_FALLBACK",
  "B2_3_EXPLICIT_TESTING_ONTOLOGY",
  "B2_3_EVALUATOR_ONLY_EXISTING_TEST",
  "B2_3_LEGACY_TESTING_READ_COMPATIBILITY",
  "B2_3_NO_AMBIGUOUS_TEST_CASE_INFERENCE",
] as const;

export type ArtifactContractReasonCode =
  (typeof ARTIFACT_CONTRACT_REASON_CODES)[number];

export type DeepReadonly<Value> = Value extends (
  ...args: never[]
) => unknown
  ? Value
  : Value extends readonly unknown[]
    ? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
    : Value extends object
      ? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
      : Value;

export type ArtifactSurfaceContract = {
  candidate: {
    availability: "conditional" | "forbidden";
    payload: "candidate_projected_artifact";
    excludedAssessmentRoles: readonly "evaluator_only"[];
  };
  evaluator: {
    availability: "allowed";
    visibility: "evidence_metadata_and_references";
    artifactPayload:
      | "no_direct_artifact_payload"
      | "evaluator_artifact_payload";
    proof: "partial";
  };
};

export type ArtifactFieldBoundaryContract = {
  source:
    | "typed_compiled_content_contract"
    | "legacy_candidate_field_policy";
  candidateAllowedPaths: readonly string[];
  candidateForbiddenPaths: readonly string[];
  candidateFieldClasses: Readonly<
    Record<string, ArtifactCandidateFieldClass>
  >;
  knownLeafFieldClasses: Readonly<
    Record<string, ArtifactCandidateFieldClass>
  >;
  providerFieldClassCompatibility: Readonly<
    Record<
      string,
      Readonly<Record<string, ArtifactCandidateFieldClass>>
    >
  >;
  evaluatorOnlyLeafNames: readonly string[];
  unknownFieldPolicy: ArtifactUnknownFieldPolicy;
};

export type ArtifactEvidenceContract = {
  candidateEligibility: "conditional" | "forbidden";
  modalities: readonly CandidateEvidenceModality[];
  evaluator: {
    indexing: ArtifactEvaluatorIndexingMode;
    surface:
      | "candidate_evidence_index_metadata"
      | "evaluator_artifact_index_metadata";
  };
  logicalCanonicalizer: {
    indexing: ArtifactCanonicalizerIndexingMode;
  };
};

export type ArtifactRepairContract = {
  enforcement: ArtifactRepairEnforcementMode;
  ownership: ArtifactRepairOwnershipMode;
  requiresIssuedDirective: true;
  requiresExactTargetPath: true;
  requiresAllowedOperation: true;
  requiresPostRepairMechanicalValidation: true;
  requiresFreshCandidateBoundaryValidation: true;
  proof: "partial";
  allowedOperations: readonly ArtifactRepairOperation[];
};

export type ArtifactPresentationContract = {
  preview: {
    rendererCapability: ArtifactPreviewStrategy;
    eligibility: ArtifactPreviewEligibilityMode;
    selection: ArtifactPreviewSelectionMode;
    suppressedWhenDownloadFirst: boolean;
  };
  download: {
    availability: "conditional" | "forbidden";
    requiresCandidateVisible: true;
    requiresDownloadable: true;
    downloadFirst: boolean;
    strategy: ArtifactDownloadStrategy;
    payloadPolicy: ArtifactDownloadPayloadPolicy;
    fileNamePolicy: ArtifactFileNamePolicy;
  };
};

export type ArtifactMetadataContract = {
  candidateExposedFields: readonly [
    "id",
    "type",
    "subtype",
    "title",
    "description",
    "fileName",
    "languageOrFormat",
    "downloadable",
    "candidateVisible",
    "evidenceTier",
    "content",
  ];
  fileNameExposure: ArtifactFileNamePolicy;
};

export type ArtifactContract<
  Type extends string = ArtifactContractType,
> = DeepReadonly<{
  canonicalType: Type;
  aliases: readonly string[];
  status: ArtifactContractStatus;
  generationEligibility: "allowed" | "legacy_read_only";
  surfaces: ArtifactSurfaceContract;
  fields: ArtifactFieldBoundaryContract;
  evidence: ArtifactEvidenceContract;
  repair: ArtifactRepairContract;
  presentation: ArtifactPresentationContract;
  metadata: ArtifactMetadataContract;
  reasonCodes: readonly ArtifactContractReasonCode[];
  sourceModules: readonly string[];
}>;

export type ArtifactContractRegistry<
  Type extends string = ArtifactContractType,
> = Readonly<{ [CanonicalType in Type]: ArtifactContract<CanonicalType> }>;

export {
  ARTIFACT_CANDIDATE_FIELD_CLASSES,
  normalizeArtifactContractPolicyText,
};
export type { ArtifactCandidateFieldClass };

const CANDIDATE_METADATA_FIELDS = Object.freeze([
  "id",
  "type",
  "subtype",
  "title",
  "description",
  "fileName",
  "languageOrFormat",
  "downloadable",
  "candidateVisible",
  "evidenceTier",
  "content",
] as const);

type ArtifactContractSeed = {
  aliases: readonly string[];
  status: ArtifactContractStatus;
  generationEligibility?: "allowed" | "legacy_read_only";
  candidateAvailability?: "conditional" | "forbidden";
  evaluatorArtifactPayload?: boolean;
  typedDownloadPayloadOnly?: boolean;
  evidenceModality: CandidateEvidenceModality;
  evidenceIndexing: ArtifactCanonicalizerIndexingMode;
  preview: ArtifactPreviewStrategy;
  downloadStrategy: ArtifactDownloadStrategy;
  downloadFirst?: boolean;
  reasonCodes: readonly ArtifactContractReasonCode[];
};

const TYPED_CONTENT_REASON_CODES = Object.freeze([
  "TYPED_CONTENT_CONTRACT_PRESENT",
  "RAW_COMPILED_CONTENT_PATHS_DIFFER",
] as const);

const LEGACY_GENERIC_REASON_CODES = Object.freeze([
  "LEGACY_FIELD_POLICY_COMPATIBILITY",
  "LEGACY_GENERIC_EVIDENCE_INDEXING",
] as const);

const ARTIFACT_CONTRACT_SEEDS = {
  screen_mock: {
    aliases: [],
    status: "legacy_incomplete",
    evidenceModality: "screen_render",
    evidenceIndexing: "generic_projected_fields",
    preview: "typed_visual",
    downloadStrategy: "structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  wireframe_cards: {
    aliases: [],
    status: "legacy_incomplete",
    evidenceModality: "screen_render",
    evidenceIndexing: "generic_projected_fields",
    preview: "typed_visual",
    downloadStrategy: "structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  flow_map: {
    aliases: [],
    status: "legacy_incomplete",
    evidenceModality: "other",
    evidenceIndexing: "generic_projected_fields",
    preview: "typed_visual",
    downloadStrategy: "structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  state_cards: {
    aliases: [],
    status: "legacy_incomplete",
    evidenceModality: "screen_render",
    evidenceIndexing: "state_card_fields",
    preview: "typed_visual",
    downloadStrategy: "structured_json",
    reasonCodes: [
      "LEGACY_FIELD_POLICY_COMPATIBILITY",
      "STATE_CARD_EVALUATOR_HYBRID_INDEXING",
    ],
  },
  component_audit: {
    aliases: [],
    status: "legacy_incomplete",
    evidenceModality: "derived_summary",
    evidenceIndexing: "generic_projected_fields",
    preview: "typed_visual",
    downloadStrategy: "structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  accessibility_issue_cards: {
    aliases: [],
    status: "legacy_incomplete",
    evidenceModality: "derived_summary",
    evidenceIndexing: "generic_projected_fields",
    preview: "typed_visual",
    downloadStrategy: "structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  decision_board: {
    aliases: [],
    status: "legacy_incomplete",
    evidenceModality: "derived_summary",
    evidenceIndexing: "generic_projected_fields",
    preview: "typed_visual",
    downloadStrategy: "structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  data: {
    aliases: ["data_table", "analytics_definition", "experiment_dataset"],
    status: "established",
    evidenceModality: "data_table",
    evidenceIndexing: "typed_logical_fields",
    preview: "typed_table",
    downloadStrategy: "csv",
    downloadFirst: true,
    reasonCodes: TYPED_CONTENT_REASON_CODES,
  },
  database: {
    aliases: ["database_schema"],
    status: "legacy_incomplete",
    evidenceModality: "schema_configuration",
    evidenceIndexing: "generic_projected_fields",
    preview: "content_shape_or_empty",
    downloadStrategy: "schema_json",
    downloadFirst: true,
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  code: {
    aliases: ["source_code"],
    status: "established",
    evidenceModality: "source_code",
    evidenceIndexing: "typed_logical_fields",
    preview: "typed_code",
    downloadStrategy: "source_file",
    downloadFirst: true,
    reasonCodes: TYPED_CONTENT_REASON_CODES,
  },
  api: {
    aliases: ["api_contract"],
    status: "partial",
    evidenceModality: "api_trace",
    evidenceIndexing: "typed_logical_fields",
    preview: "typed_api",
    downloadStrategy: "api_json",
    downloadFirst: true,
    reasonCodes: [
      ...TYPED_CONTENT_REASON_CODES,
      "A4_API_STAGE_BOUNDARY_PARTIAL",
    ],
  },
  observability: {
    aliases: ["logs", "incident_timeline"],
    status: "established",
    evidenceModality: "event_log",
    evidenceIndexing: "typed_logical_fields",
    preview: "content_shape_or_empty",
    downloadStrategy: "log_text",
    downloadFirst: true,
    reasonCodes: TYPED_CONTENT_REASON_CODES,
  },
  infrastructure: {
    aliases: ["configuration"],
    status: "legacy_incomplete",
    evidenceModality: "schema_configuration",
    evidenceIndexing: "generic_projected_fields",
    preview: "content_shape_or_empty",
    downloadStrategy: "configuration_file",
    downloadFirst: true,
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  ui_ux: {
    aliases: ["ui_state_matrix"],
    status: "legacy_incomplete",
    evidenceModality: "screen_render",
    evidenceIndexing: "generic_projected_fields",
    preview: "content_shape_or_empty",
    downloadStrategy: "structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  repro_observation: {
    aliases: [],
    status: "established",
    generationEligibility: "allowed",
    evidenceModality: "failing_test",
    evidenceIndexing: "typed_logical_fields",
    preview: "typed_repro_observation",
    downloadStrategy: "repro_observation_json",
    typedDownloadPayloadOnly: true,
    reasonCodes: [
      ...TYPED_CONTENT_REASON_CODES,
      "B2_3_EXPLICIT_TESTING_ONTOLOGY",
    ],
  },
  existing_test_case: {
    aliases: [],
    status: "established",
    generationEligibility: "allowed",
    candidateAvailability: "forbidden",
    evaluatorArtifactPayload: true,
    evidenceModality: "failing_test",
    evidenceIndexing: "typed_logical_fields",
    preview: "typed_existing_test_case",
    downloadStrategy: "existing_test_case_json",
    downloadFirst: true,
    typedDownloadPayloadOnly: true,
    reasonCodes: [
      ...TYPED_CONTENT_REASON_CODES,
      "B2_3_EXPLICIT_TESTING_ONTOLOGY",
      "B2_3_EVALUATOR_ONLY_EXISTING_TEST",
    ],
  },
  testing: {
    aliases: ["test_cases"],
    status: "legacy_incomplete",
    generationEligibility: "legacy_read_only",
    evidenceModality: "failing_test",
    evidenceIndexing: "generic_projected_fields",
    preview: "content_shape_or_empty",
    downloadStrategy: "structured_json",
    downloadFirst: true,
    reasonCodes: [
      ...LEGACY_GENERIC_REASON_CODES,
      "A5_TEST_CASES_GENERIC_EVIDENCE_FALLBACK",
      "B2_3_LEGACY_TESTING_READ_COMPATIBILITY",
      "B2_3_NO_AMBIGUOUS_TEST_CASE_INFERENCE",
    ],
  },
  architecture: {
    aliases: ["architecture_spec"],
    status: "legacy_incomplete",
    evidenceModality: "other",
    evidenceIndexing: "generic_projected_fields",
    preview: "content_shape_or_empty",
    downloadStrategy: "structured_json",
    downloadFirst: true,
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  product_research: {
    aliases: ["product_requirement"],
    status: "legacy_incomplete",
    evidenceModality: "document_context",
    evidenceIndexing: "generic_projected_fields",
    preview: "inline_text_or_content_shape",
    downloadStrategy: "text_markdown_or_structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  security: {
    aliases: [],
    status: "legacy_incomplete",
    evidenceModality: "other",
    evidenceIndexing: "generic_projected_fields",
    preview: "content_shape_or_empty",
    downloadStrategy: "structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  ai_ml: {
    aliases: ["ai_ml_evaluation_dataset"],
    status: "legacy_incomplete",
    evidenceModality: "other",
    evidenceIndexing: "generic_projected_fields",
    preview: "inline_text_or_content_shape",
    downloadStrategy: "text_markdown_or_structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  device_system: {
    aliases: [],
    status: "legacy_incomplete",
    evidenceModality: "other",
    evidenceIndexing: "generic_projected_fields",
    preview: "content_shape_or_empty",
    downloadStrategy: "structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
  document: {
    aliases: ["other_supported_type"],
    status: "legacy_incomplete",
    evidenceModality: "document_context",
    evidenceIndexing: "generic_projected_fields",
    preview: "inline_text_or_content_shape",
    downloadStrategy: "text_markdown_or_structured_json",
    reasonCodes: LEGACY_GENERIC_REASON_CODES,
  },
} as const satisfies Record<ArtifactContractType, ArtifactContractSeed>;

function stableUnique(values: readonly string[]) {
  return Array.from(new Set(values)).sort((left, right) =>
    left.localeCompare(right)
  );
}

function fieldBoundaryFor(
  canonicalType: ArtifactContractType
): ArtifactFieldBoundaryContract {
  const candidateFieldClasses =
    candidateFieldPolicyForCanonicalArtifactType(canonicalType);
  const contentContract =
    resolveCandidateArtifactContentContract(canonicalType);
  const providerFieldClassCompatibility =
    canonicalType === "data"
      ? Object.freeze({
          analytics_definition:
            LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
        })
      : Object.freeze({});
  if (contentContract) {
    return {
      source: "typed_compiled_content_contract",
      candidateAllowedPaths: Object.freeze(
        stableUnique(
          getCandidateArtifactAllowedNonEmptyPaths(canonicalType) ?? []
        )
      ),
      candidateForbiddenPaths: Object.freeze(
        stableUnique(contentContract.mustBeEmptyOrNullPaths)
      ),
      candidateFieldClasses,
      knownLeafFieldClasses: ARTIFACT_KNOWN_LEAF_FIELD_CLASSES,
      providerFieldClassCompatibility,
      evaluatorOnlyLeafNames: ARTIFACT_EVALUATOR_ONLY_FIELD_NAMES,
      unknownFieldPolicy: "reject_unclassified",
    };
  }
  return {
    source: "legacy_candidate_field_policy",
    candidateAllowedPaths: Object.freeze(
      stableUnique(Object.keys(candidateFieldClasses))
    ),
    candidateForbiddenPaths: Object.freeze([]),
    candidateFieldClasses,
    knownLeafFieldClasses: ARTIFACT_KNOWN_LEAF_FIELD_CLASSES,
    providerFieldClassCompatibility,
    evaluatorOnlyLeafNames: ARTIFACT_EVALUATOR_ONLY_FIELD_NAMES,
    unknownFieldPolicy: "legacy_parent_inheritance_or_known_leaf",
  };
}

function repairContractFor(
  canonicalType: ArtifactContractType
): ArtifactRepairContract {
  const hasTypedContentContract = Boolean(
    resolveCandidateArtifactContentContract(canonicalType)
  );
  return {
    enforcement: hasTypedContentContract
      ? "typed_content_contract_and_external_repair"
      : "legacy_external_repair",
    ownership: "issue_owned_only",
    requiresIssuedDirective: true,
    requiresExactTargetPath: true,
    requiresAllowedOperation: true,
    requiresPostRepairMechanicalValidation: true,
    requiresFreshCandidateBoundaryValidation: true,
    proof: "partial",
    allowedOperations: Object.freeze(
      hasTypedContentContract
        ? [
            "patch_issue_owned_field",
            "clear_disallowed_field",
            "relocate_disallowed_content",
            "add_referenced_repair_artifact",
          ]
        : [
            "patch_issue_owned_field",
            "add_referenced_repair_artifact",
          ]
    ),
  };
}

function sourceModulesFor(canonicalType: ArtifactContractType) {
  const modules = [
    "lib/artifact-contract-types.ts",
    "lib/artifact-contract-field-policy.ts",
    "lib/scenario-work-pack.ts",
    "lib/candidate-artifact-policy.ts",
    "lib/evaluator-integrity.ts",
    "lib/work-pack-logical-evidence-canonicalizer.ts",
    "lib/candidate-evidence-plan.ts",
    "lib/artifact-contract-repair-policy.ts",
    "lib/scenario-work-pack-ai.ts",
    "lib/candidate-artifact-download.ts",
    "components/candidate/dynamic-scenario-application.tsx",
  ];
  if (resolveCandidateArtifactContentContract(canonicalType)) {
    modules.push("lib/candidate-artifact-content-contract.ts");
  }
  return Object.freeze(modules);
}

const ARTIFACT_CONTRACT_DEFINITIONS = ARTIFACT_TYPES.map((canonicalType) => {
  const seed = ARTIFACT_CONTRACT_SEEDS[canonicalType];
  return {
    canonicalType,
    aliases: Object.freeze([...seed.aliases]),
    status: seed.status,
    generationEligibility:
      "generationEligibility" in seed
        ? seed.generationEligibility
        : "allowed",
    surfaces: {
      candidate: {
        availability:
          "candidateAvailability" in seed
            ? seed.candidateAvailability
            : "conditional",
        payload: "candidate_projected_artifact",
        excludedAssessmentRoles: Object.freeze(["evaluator_only"]),
      },
      evaluator: {
        availability: "allowed",
        visibility: "evidence_metadata_and_references",
        artifactPayload:
          "evaluatorArtifactPayload" in seed &&
          seed.evaluatorArtifactPayload
            ? "evaluator_artifact_payload"
            : "no_direct_artifact_payload",
        proof: "partial",
      },
    },
    fields: fieldBoundaryFor(canonicalType),
    evidence: {
      candidateEligibility:
        "candidateAvailability" in seed &&
        seed.candidateAvailability === "forbidden"
          ? "forbidden"
          : "conditional",
      modalities: Object.freeze([seed.evidenceModality]),
      evaluator: {
        indexing:
          seed.evidenceIndexing === "state_card_fields"
            ? "state_card_fields_with_generic_fallback"
            : seed.evidenceIndexing,
        surface:
          "evaluatorArtifactPayload" in seed &&
          seed.evaluatorArtifactPayload
            ? "evaluator_artifact_index_metadata"
            : "candidate_evidence_index_metadata",
      },
      logicalCanonicalizer: {
        indexing: seed.evidenceIndexing,
      },
    },
    repair: repairContractFor(canonicalType),
    presentation: {
      preview: {
        rendererCapability: seed.preview,
        eligibility: "content_shape_required",
        selection: "type_and_content_shape",
        suppressedWhenDownloadFirst:
          "downloadFirst" in seed ? seed.downloadFirst : false,
      },
      download: {
        availability:
          "candidateAvailability" in seed &&
          seed.candidateAvailability === "forbidden"
            ? "forbidden"
            : "conditional",
        requiresCandidateVisible: true,
        requiresDownloadable: true,
        downloadFirst:
          "downloadFirst" in seed ? seed.downloadFirst : false,
        strategy: seed.downloadStrategy,
        payloadPolicy:
          "typedDownloadPayloadOnly" in seed &&
          seed.typedDownloadPayloadOnly
            ? "typed_contract_only"
            : "type_or_content_specific_with_generic_fallback",
        fileNamePolicy:
          "optional_candidate_metadata_and_sanitized_download_fallback",
      },
    },
    metadata: {
      candidateExposedFields: CANDIDATE_METADATA_FIELDS,
      fileNameExposure:
        "optional_candidate_metadata_and_sanitized_download_fallback",
    },
    reasonCodes: Object.freeze([...seed.reasonCodes]),
    sourceModules: sourceModulesFor(canonicalType),
  } satisfies ArtifactContract;
});

function duplicateValues(values: readonly string[]) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return Array.from(duplicates).sort((left, right) =>
    left.localeCompare(right)
  );
}

const ARTIFACT_FIELD_PATH_SEGMENT_PATTERN =
  /^(?:[A-Za-z_][A-Za-z0-9_-]*|0|[1-9][0-9]*|\*)$/u;

function parseArtifactFieldPath(path: unknown): readonly string[] | null {
  if (
    typeof path !== "string" ||
    path.length === 0 ||
    path !== path.trim() ||
    path.includes("[") ||
    path.includes("]")
  ) {
    return null;
  }
  const segments = path.split(".");
  if (
    segments.some(
      (segment) =>
        segment.length === 0 ||
        !ARTIFACT_FIELD_PATH_SEGMENT_PATTERN.test(segment)
    )
  ) {
    return null;
  }
  return segments;
}

function pathPatternSpecificity(pattern: readonly string[]) {
  return pattern.filter((segment) => segment !== "*").length;
}

function pathSegmentsIntersect(left: string, right: string) {
  return left === "*" || right === "*" || left === right;
}

function pathPatternsIntersect(
  left: readonly string[],
  right: readonly string[]
) {
  return (
    left.length === right.length &&
    left.every((segment, index) =>
      pathSegmentsIntersect(segment, right[index])
    )
  );
}

function pathPatternPrefixIntersects(
  prefix: readonly string[],
  descendant: readonly string[]
) {
  return (
    prefix.length < descendant.length &&
    prefix.every((segment, index) =>
      pathSegmentsIntersect(segment, descendant[index])
    )
  );
}

function pathMatchesPattern(
  path: readonly string[],
  pattern: readonly string[]
) {
  return (
    path.length === pattern.length &&
    pattern.every(
      (segment, index) =>
        segment === "*" ||
        (path[index] !== "*" && segment === path[index])
    )
  );
}

function forbiddenPatternCoversPath(
  path: readonly string[],
  pattern: readonly string[]
) {
  return (
    pattern.length <= path.length &&
    pattern.every(
      (segment, index) =>
        segment === "*" ||
        (path[index] !== "*" && segment === path[index])
    )
  );
}

function deepCloneAndFreeze<Value>(
  value: Value,
  seen = new WeakMap<object, unknown>()
): DeepReadonly<Value> {
  if (!value || typeof value !== "object") {
    return value as DeepReadonly<Value>;
  }
  const existing = seen.get(value);
  if (existing) return existing as DeepReadonly<Value>;
  if (Array.isArray(value)) {
    const clone: unknown[] = [];
    seen.set(value, clone);
    for (const entry of value) clone.push(deepCloneAndFreeze(entry, seen));
    return Object.freeze(clone) as DeepReadonly<Value>;
  }
  const clone = Object.create(
    Object.getPrototypeOf(value) === null ? null : Object.prototype
  ) as Record<string, unknown>;
  seen.set(value, clone);
  for (const key of Object.keys(value)) {
    Object.defineProperty(clone, key, {
      configurable: true,
      enumerable: true,
      value: deepCloneAndFreeze(
        (value as Record<string, unknown>)[key],
        seen
      ),
      writable: true,
    });
  }
  return Object.freeze(clone) as DeepReadonly<Value>;
}

function assertObject(value: unknown, label: string) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
}

function assertExactString(value: unknown, label: string) {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value !== value.trim()
  ) {
    throw new Error(`${label} must be a non-empty exact string`);
  }
}

function assertStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be an array`);
  }
  for (const [index, entry] of value.entries()) {
    assertExactString(entry, `${label}[${index}]`);
  }
  return value;
}

function assertEnumValue(
  value: unknown,
  values: readonly string[],
  label: string
) {
  if (typeof value !== "string" || !values.includes(value)) {
    throw new Error(
      `${label} must be one of: ${values.join(", ")}`
    );
  }
}

function assertTrue(value: unknown, label: string) {
  if (value !== true) throw new Error(`${label} must be true`);
}

function assertNoDuplicates(values: readonly string[], label: string) {
  const duplicates = duplicateValues(values);
  if (duplicates.length > 0) {
    throw new Error(`${label} contain duplicates: ${duplicates.join(", ")}`);
  }
}

function assertFieldPathArray(
  value: unknown,
  label: string
): readonly string[] {
  const paths = assertStringArray(value, label);
  assertNoDuplicates(paths, label);
  for (const path of paths) {
    if (!parseArtifactFieldPath(path)) {
      throw new Error(`${label} contains invalid field path: ${path}`);
    }
  }
  return paths;
}

function assertFieldClassRecord(
  value: unknown,
  label: string,
  keysAreFieldPaths: boolean
) {
  assertObject(value, label);
  for (const [key, fieldClass] of Object.entries(
    value as Record<string, unknown>
  )) {
    assertExactString(key, `${label} key`);
    if (keysAreFieldPaths && !parseArtifactFieldPath(key)) {
      throw new Error(`${label} contains invalid field path: ${key}`);
    }
    assertEnumValue(
      fieldClass,
      ARTIFACT_CANDIDATE_FIELD_CLASSES,
      `${label} ${key}`
    );
  }
}

function assertFieldBoundaryConflictRules(
  canonicalType: string,
  allowedPaths: readonly string[],
  forbiddenPaths: readonly string[]
) {
  for (const allowedPath of allowedPaths) {
    const allowed = parseArtifactFieldPath(allowedPath);
    if (!allowed) continue;
    for (const forbiddenPath of forbiddenPaths) {
      const forbidden = parseArtifactFieldPath(forbiddenPath);
      if (!forbidden) continue;
      if (pathPatternPrefixIntersects(forbidden, allowed)) {
        throw new Error(
          `Artifact contract ${canonicalType} forbids parent path ${forbiddenPath} but allows descendant ${allowedPath}`
        );
      }
      if (!pathPatternsIntersect(allowed, forbidden)) continue;
      const allowedSpecificity = pathPatternSpecificity(allowed);
      const forbiddenSpecificity = pathPatternSpecificity(forbidden);
      if (allowedSpecificity === forbiddenSpecificity) {
        throw new Error(
          `Artifact contract ${canonicalType} has equal-specificity conflicting candidate paths ${allowedPath} and ${forbiddenPath}`
        );
      }
      if (allowedSpecificity > forbiddenSpecificity) {
        throw new Error(
          `Artifact contract ${canonicalType} forbids broader path ${forbiddenPath} but allows more-specific path ${allowedPath}`
        );
      }
      // A more-specific forbidden rule is an explicit, deterministic deny.
    }
  }
}

function assertContractDefinition(
  definition: ArtifactContract<string>
) {
  const type = definition.canonicalType;
  const prefix = `Artifact contract ${type}`;
  assertEnumValue(
    definition.status,
    ARTIFACT_CONTRACT_STATUSES,
    `${prefix} status`
  );
  assertEnumValue(
    definition.generationEligibility,
    ["allowed", "legacy_read_only"],
    `${prefix} generation eligibility`
  );

  assertObject(definition.surfaces, `${prefix} surfaces`);
  assertObject(
    definition.surfaces.candidate,
    `${prefix} candidate surface`
  );
  assertEnumValue(
    definition.surfaces.candidate.availability,
    ["conditional", "forbidden"],
    `${prefix} candidate availability`
  );
  assertEnumValue(
    definition.surfaces.candidate.payload,
    ["candidate_projected_artifact"],
    `${prefix} candidate payload`
  );
  const excludedRoles = assertStringArray(
    definition.surfaces.candidate.excludedAssessmentRoles,
    `${prefix} excluded assessment roles`
  );
  assertNoDuplicates(
    excludedRoles,
    `${prefix} excluded assessment roles`
  );
  for (const role of excludedRoles) {
    assertEnumValue(
      role,
      ["evaluator_only"],
      `${prefix} excluded assessment role`
    );
  }
  if (
    excludedRoles.length !== 1 ||
    excludedRoles[0] !== "evaluator_only"
  ) {
    throw new Error(
      `${prefix} candidate surface must exclude evaluator_only exactly`
    );
  }

  assertObject(
    definition.surfaces.evaluator,
    `${prefix} evaluator surface`
  );
  assertEnumValue(
    definition.surfaces.evaluator.availability,
    ["allowed"],
    `${prefix} evaluator availability`
  );
  assertEnumValue(
    definition.surfaces.evaluator.visibility,
    ["evidence_metadata_and_references"],
    `${prefix} evaluator visibility`
  );
  assertEnumValue(
    definition.surfaces.evaluator.artifactPayload,
    ["no_direct_artifact_payload", "evaluator_artifact_payload"],
    `${prefix} evaluator artifact payload`
  );
  assertEnumValue(
    definition.surfaces.evaluator.proof,
    ["partial"],
    `${prefix} evaluator proof`
  );

  assertObject(definition.fields, `${prefix} fields`);
  assertEnumValue(
    definition.fields.source,
    [
      "typed_compiled_content_contract",
      "legacy_candidate_field_policy",
    ],
    `${prefix} field source`
  );
  const allowedPaths = assertFieldPathArray(
    definition.fields.candidateAllowedPaths,
    `${prefix} candidate allowed paths`
  );
  const forbiddenPaths = assertFieldPathArray(
    definition.fields.candidateForbiddenPaths,
    `${prefix} candidate forbidden paths`
  );
  assertFieldClassRecord(
    definition.fields.candidateFieldClasses,
    `${prefix} candidate field classes`,
    true
  );
  assertFieldClassRecord(
    definition.fields.knownLeafFieldClasses,
    `${prefix} known leaf field classes`,
    false
  );
  assertObject(
    definition.fields.providerFieldClassCompatibility,
    `${prefix} provider field-class compatibility`
  );
  for (const [providerType, fieldClasses] of Object.entries(
    definition.fields.providerFieldClassCompatibility
  )) {
    assertExactString(
      providerType,
      `${prefix} provider compatibility type`
    );
    assertFieldClassRecord(
      fieldClasses,
      `${prefix} provider ${providerType} field classes`,
      true
    );
  }
  const evaluatorOnlyLeafNames = assertStringArray(
    definition.fields.evaluatorOnlyLeafNames,
    `${prefix} evaluator-only leaf names`
  );
  assertNoDuplicates(
    evaluatorOnlyLeafNames,
    `${prefix} evaluator-only leaf names`
  );
  assertEnumValue(
    definition.fields.unknownFieldPolicy,
    ARTIFACT_UNKNOWN_FIELD_POLICIES,
    `${prefix} unknown-field policy`
  );
  assertFieldBoundaryConflictRules(type, allowedPaths, forbiddenPaths);

  assertObject(definition.evidence, `${prefix} evidence`);
  assertEnumValue(
    definition.evidence.candidateEligibility,
    ["conditional", "forbidden"],
    `${prefix} candidate evidence eligibility`
  );
  const modalities = assertStringArray(
    definition.evidence.modalities,
    `${prefix} evidence modalities`
  );
  if (modalities.length === 0) {
    throw new Error(`${prefix} evidence modalities must not be empty`);
  }
  assertNoDuplicates(modalities, `${prefix} evidence modalities`);
  for (const modality of modalities) {
    assertEnumValue(
      modality,
      CANDIDATE_EVIDENCE_MODALITIES,
      `${prefix} evidence modality`
    );
  }
  assertObject(
    definition.evidence.evaluator,
    `${prefix} evaluator evidence`
  );
  assertEnumValue(
    definition.evidence.evaluator.indexing,
    ARTIFACT_EVALUATOR_INDEXING_MODES,
    `${prefix} evaluator indexing`
  );
  assertEnumValue(
    definition.evidence.evaluator.surface,
    [
      "candidate_evidence_index_metadata",
      "evaluator_artifact_index_metadata",
    ],
    `${prefix} evaluator evidence surface`
  );
  assertObject(
    definition.evidence.logicalCanonicalizer,
    `${prefix} logical canonicalizer evidence`
  );
  assertEnumValue(
    definition.evidence.logicalCanonicalizer.indexing,
    ARTIFACT_CANONICALIZER_INDEXING_MODES,
    `${prefix} logical canonicalizer indexing`
  );

  assertObject(definition.repair, `${prefix} repair`);
  assertEnumValue(
    definition.repair.enforcement,
    ARTIFACT_REPAIR_ENFORCEMENT_MODES,
    `${prefix} repair enforcement`
  );
  assertEnumValue(
    definition.repair.ownership,
    ARTIFACT_REPAIR_OWNERSHIP_MODES,
    `${prefix} repair ownership`
  );
  assertTrue(
    definition.repair.requiresIssuedDirective,
    `${prefix} repair requiresIssuedDirective`
  );
  assertTrue(
    definition.repair.requiresExactTargetPath,
    `${prefix} repair requiresExactTargetPath`
  );
  assertTrue(
    definition.repair.requiresAllowedOperation,
    `${prefix} repair requiresAllowedOperation`
  );
  assertTrue(
    definition.repair.requiresPostRepairMechanicalValidation,
    `${prefix} repair requiresPostRepairMechanicalValidation`
  );
  assertTrue(
    definition.repair.requiresFreshCandidateBoundaryValidation,
    `${prefix} repair requiresFreshCandidateBoundaryValidation`
  );
  assertEnumValue(
    definition.repair.proof,
    ["partial"],
    `${prefix} repair proof`
  );
  const operations = assertStringArray(
    definition.repair.allowedOperations,
    `${prefix} repair operations`
  );
  if (operations.length === 0) {
    throw new Error(`${prefix} repair operations must not be empty`);
  }
  assertNoDuplicates(operations, `${prefix} repair operations`);
  for (const operation of operations) {
    assertEnumValue(
      operation,
      ARTIFACT_REPAIR_OPERATIONS,
      `${prefix} repair operation`
    );
  }

  assertObject(definition.presentation, `${prefix} presentation`);
  assertObject(
    definition.presentation.preview,
    `${prefix} preview presentation`
  );
  assertEnumValue(
    definition.presentation.preview.rendererCapability,
    ARTIFACT_PREVIEW_STRATEGIES,
    `${prefix} preview renderer capability`
  );
  assertEnumValue(
    definition.presentation.preview.eligibility,
    ARTIFACT_PREVIEW_ELIGIBILITY_MODES,
    `${prefix} preview eligibility`
  );
  assertEnumValue(
    definition.presentation.preview.selection,
    ARTIFACT_PREVIEW_SELECTION_MODES,
    `${prefix} preview selection`
  );
  if (
    typeof definition.presentation.preview
      .suppressedWhenDownloadFirst !== "boolean"
  ) {
    throw new Error(
      `${prefix} preview suppressedWhenDownloadFirst must be boolean`
    );
  }
  assertObject(
    definition.presentation.download,
    `${prefix} download presentation`
  );
  assertEnumValue(
    definition.presentation.download.availability,
    ["conditional", "forbidden"],
    `${prefix} download availability`
  );
  assertTrue(
    definition.presentation.download.requiresCandidateVisible,
    `${prefix} download requiresCandidateVisible`
  );
  assertTrue(
    definition.presentation.download.requiresDownloadable,
    `${prefix} download requiresDownloadable`
  );
  if (
    typeof definition.presentation.download.downloadFirst !== "boolean"
  ) {
    throw new Error(`${prefix} downloadFirst must be boolean`);
  }
  if (
    definition.presentation.preview.suppressedWhenDownloadFirst !==
    definition.presentation.download.downloadFirst
  ) {
    throw new Error(
      `${prefix} preview/download download-first capability mismatch`
    );
  }
  assertEnumValue(
    definition.presentation.download.strategy,
    ARTIFACT_DOWNLOAD_STRATEGIES,
    `${prefix} download strategy`
  );
  assertEnumValue(
    definition.presentation.download.payloadPolicy,
    ARTIFACT_DOWNLOAD_PAYLOAD_POLICIES,
    `${prefix} download payload policy`
  );
  assertEnumValue(
    definition.presentation.download.fileNamePolicy,
    ARTIFACT_FILE_NAME_POLICIES,
    `${prefix} download filename policy`
  );

  assertObject(definition.metadata, `${prefix} metadata`);
  const metadataFields = assertStringArray(
    definition.metadata.candidateExposedFields,
    `${prefix} candidate metadata fields`
  );
  if (
    metadataFields.length !== CANDIDATE_METADATA_FIELDS.length ||
    metadataFields.some(
      (field, index) => field !== CANDIDATE_METADATA_FIELDS[index]
    )
  ) {
    throw new Error(
      `${prefix} candidate metadata fields must match the DTO projection order`
    );
  }
  assertEnumValue(
    definition.metadata.fileNameExposure,
    ARTIFACT_FILE_NAME_POLICIES,
    `${prefix} metadata filename policy`
  );

  const reasonCodes = assertStringArray(
    definition.reasonCodes,
    `${prefix} reason codes`
  );
  assertNoDuplicates(reasonCodes, `${prefix} reason codes`);
  for (const reasonCode of reasonCodes) {
    if (!/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/u.test(reasonCode)) {
      throw new Error(
        `${prefix} reason code has invalid format: ${reasonCode}`
      );
    }
    assertEnumValue(
      reasonCode,
      ARTIFACT_CONTRACT_REASON_CODES,
      `${prefix} reason code`
    );
  }

  const sourceModules = assertStringArray(
    definition.sourceModules,
    `${prefix} source modules`
  );
  if (sourceModules.length === 0) {
    throw new Error(`${prefix} source modules must not be empty`);
  }
  assertNoDuplicates(sourceModules, `${prefix} source modules`);
}

export function createArtifactContractRegistry<const Type extends string>(
  expectedTypes: readonly Type[],
  definitions: readonly ArtifactContract<Type>[]
): ArtifactContractRegistry<Type> {
  for (const [index, expectedType] of expectedTypes.entries()) {
    assertExactString(
      expectedType,
      `Artifact contract expected type at index ${index}`
    );
  }
  const duplicateExpectedTypes = duplicateValues(expectedTypes);
  if (duplicateExpectedTypes.length > 0) {
    throw new Error(
      `Artifact contract expected types contain duplicates: ${duplicateExpectedTypes.join(", ")}`
    );
  }

  for (const [index, definition] of definitions.entries()) {
    assertObject(
      definition,
      `Artifact contract definition at index ${index}`
    );
    assertExactString(
      definition.canonicalType,
      `Artifact contract definition at index ${index} canonical type`
    );
  }
  const duplicateCanonicalTypes = duplicateValues(
    definitions.map((definition) => definition.canonicalType)
  );
  if (duplicateCanonicalTypes.length > 0) {
    throw new Error(
      `Artifact contract definitions contain duplicate canonical types: ${duplicateCanonicalTypes.join(", ")}`
    );
  }

  const expectedTypeSet = new Set<string>(expectedTypes);
  const unexpectedTypes = definitions
    .map((definition) => definition.canonicalType)
    .filter((type) => !expectedTypeSet.has(type));
  if (unexpectedTypes.length > 0) {
    throw new Error(
      `Artifact contract definitions contain unexpected types: ${unexpectedTypes.join(", ")}`
    );
  }

  const definedTypeSet = new Set<string>(
    definitions.map((definition) => definition.canonicalType as string)
  );
  const missingTypes = expectedTypes.filter(
    (type) => !definedTypeSet.has(type)
  );
  if (missingTypes.length > 0) {
    throw new Error(
      `Artifact contract definitions are missing canonical types: ${missingTypes.join(", ")}`
    );
  }

  for (const [index, expectedType] of expectedTypes.entries()) {
    const actualType = definitions[index]?.canonicalType;
    if (actualType !== expectedType) {
      throw new Error(
        `Artifact contract definition order mismatch at index ${index}: expected ${expectedType}, received ${actualType ?? "<missing>"}`
      );
    }
  }

  const aliasOwner = new Map<string, string>();
  for (const definition of definitions) {
    assertContractDefinition(definition);
    const duplicateAliases = duplicateValues(definition.aliases);
    if (duplicateAliases.length > 0) {
      throw new Error(
        `Artifact contract ${definition.canonicalType} contains duplicate aliases: ${duplicateAliases.join(", ")}`
      );
    }
    for (const alias of definition.aliases) {
      assertExactString(
        alias,
        `Artifact contract ${definition.canonicalType} alias`
      );
      if (alias === definition.canonicalType) {
        throw new Error(
          `Artifact contract ${definition.canonicalType} contains canonical self alias ${alias}`
        );
      }
      if (expectedTypeSet.has(alias)) {
        throw new Error(
          `Artifact contract ${definition.canonicalType} alias ${alias} collides with canonical type ${alias}`
        );
      }
    }
    for (const alias of [definition.canonicalType, ...definition.aliases]) {
      const owner = aliasOwner.get(alias);
      if (owner) {
        throw new Error(
          `Artifact contract alias ${alias} is assigned to both ${owner} and ${definition.canonicalType}`
        );
      }
      aliasOwner.set(alias, definition.canonicalType);
    }
  }

  const clonedDefinitions = new Map<string, ArtifactContract<Type>>(
    definitions.map((definition) => [
      definition.canonicalType as string,
      deepCloneAndFreeze(definition) as ArtifactContract<Type>,
    ])
  );
  const registry = Object.create(null) as {
    [CanonicalType in Type]: ArtifactContract<CanonicalType>;
  };
  for (const type of expectedTypes) {
    Object.defineProperty(registry, type, {
      configurable: false,
      enumerable: true,
      value: clonedDefinitions.get(type) as ArtifactContract<Type>,
      writable: false,
    });
  }
  return Object.freeze(registry);
}

export const ARTIFACT_CONTRACT_REGISTRY = createArtifactContractRegistry(
  ARTIFACT_TYPES,
  ARTIFACT_CONTRACT_DEFINITIONS
);

const ARTIFACT_CONTRACT_ALIAS_REGISTRY = new Map<string, ArtifactContract>(
  Object.values(ARTIFACT_CONTRACT_REGISTRY).flatMap((contract) =>
    [contract.canonicalType, ...contract.aliases].map(
      (alias) => [alias, contract] as const
    )
  )
);

const ARTIFACT_CONTRACT_CANONICAL_REGISTRY = new Map<
  string,
  ArtifactContract
>(
  Object.values(ARTIFACT_CONTRACT_REGISTRY).map((contract) => [
    contract.canonicalType,
    contract,
  ])
);

export function getArtifactContract(
  canonicalType: unknown
): ArtifactContract | null {
  if (typeof canonicalType !== "string") return null;
  return ARTIFACT_CONTRACT_CANONICAL_REGISTRY.get(canonicalType) ?? null;
}

/**
 * Canonical and registered-alias resolution is exact and explicit.
 * No trimming, case folding or punctuation normalization occurs.
 */
export function resolveExactArtifactContractAlias(
  artifactTypeOrAlias: unknown
): ArtifactContract | null {
  if (typeof artifactTypeOrAlias !== "string") return null;
  return ARTIFACT_CONTRACT_ALIAS_REGISTRY.get(artifactTypeOrAlias) ?? null;
}

/**
 * Backward-compatible exact resolver. The name is retained for B2.1 callers;
 * new callers should prefer resolveExactArtifactContractAlias.
 */
export function resolveArtifactContract(
  artifactTypeOrAlias: unknown
): ArtifactContract | null {
  return resolveExactArtifactContractAlias(artifactTypeOrAlias);
}

/**
 * Explicit raw-provider/legacy normalization boundary. It reuses the existing
 * side-effect-free production normalizer, then performs an exact registry
 * lookup. Exact lookup APIs above intentionally do not call this function.
 */
export function resolveNormalizedArtifactContract(
  artifactTypeOrAlias: unknown
): ArtifactContract | null {
  if (typeof artifactTypeOrAlias !== "string") return null;
  return resolveExactArtifactContractAlias(
    normalizeCandidateArtifactContractType(artifactTypeOrAlias)
  );
}

export function useLegacyArtifactPolicyCompatibility(
  contract: ArtifactContract<string>
) {
  return contract.status === "legacy_incomplete";
}

export function artifactContractAllowsRepairOperation(input: {
  contract: ArtifactContract<string>;
  operation: ArtifactRepairOperation;
}) {
  const repair = input.contract.repair;
  return (
    repair.ownership === "issue_owned_only" &&
    repair.requiresIssuedDirective &&
    repair.requiresExactTargetPath &&
    repair.requiresAllowedOperation &&
    repair.requiresPostRepairMechanicalValidation &&
    repair.requiresFreshCandidateBoundaryValidation &&
    repair.allowedOperations.includes(input.operation)
  );
}

export function isCanonicalArtifactRepairOperationMechanicallyAllowed(
  artifactType: unknown,
  operation: ArtifactRepairOperation
) {
  const contract = getArtifactContract(artifactType);
  return contract
    ? artifactContractAllowsRepairOperation({ contract, operation })
    : false;
}

function classifyDeclaredPath<Type extends string>(
  contract: ArtifactContract<Type>,
  fieldPath: readonly string[]
): "allowed" | "forbidden" | "unclassified" {
  const matches = [
    ...contract.fields.candidateAllowedPaths.flatMap((pattern) => {
      const parsed = parseArtifactFieldPath(pattern);
      return parsed && pathMatchesPattern(fieldPath, parsed)
        ? [
            {
              disposition: "allowed" as const,
              specificity: pathPatternSpecificity(parsed),
            },
          ]
        : [];
    }),
    ...contract.fields.candidateForbiddenPaths.flatMap((pattern) => {
      const parsed = parseArtifactFieldPath(pattern);
      return parsed && forbiddenPatternCoversPath(fieldPath, parsed)
        ? [
            {
              disposition: "forbidden" as const,
              specificity:
                pathPatternSpecificity(parsed) + parsed.length,
            },
          ]
        : [];
    }),
  ];
  if (matches.length === 0) return "unclassified";
  const highestSpecificity = Math.max(
    ...matches.map((match) => match.specificity)
  );
  const strongest = matches.filter(
    (match) => match.specificity === highestSpecificity
  );
  return strongest.some((match) => match.disposition === "forbidden")
    ? "forbidden"
    : "allowed";
}

function resolveFieldClassFromPolicy(
  fieldClasses: Readonly<
    Record<string, ArtifactCandidateFieldClass>
  >,
  knownLeafFieldClasses: Readonly<
    Record<string, ArtifactCandidateFieldClass>
  >,
  fieldPath: readonly string[]
): ArtifactCandidateFieldClass | null {
  const matches = Object.entries(fieldClasses).flatMap(
    ([pattern, fieldClass]) => {
    const parsed = parseArtifactFieldPath(pattern);
    return parsed && pathMatchesPattern(fieldPath, parsed)
      ? [
          {
            fieldClass,
            specificity: pathPatternSpecificity(parsed),
          },
        ]
      : [];
    }
  );
  if (matches.length > 0) {
    const highestSpecificity = Math.max(
      ...matches.map((match) => match.specificity)
    );
    return (
      matches.find(
        (match) => match.specificity === highestSpecificity
      )?.fieldClass ?? null
    );
  }
  const leaf = fieldPath.at(-1);
  if (!leaf || leaf === "*" || /^(?:0|[1-9][0-9]*)$/u.test(leaf)) {
    return null;
  }
  const normalizedLeaf = normalizeArtifactContractPolicyText(leaf);
  return knownLeafFieldClasses[normalizedLeaf] ?? null;
}

function resolveDeclaredFieldClass<Type extends string>(
  contract: ArtifactContract<Type>,
  fieldPath: readonly string[]
) {
  return resolveFieldClassFromPolicy(
    contract.fields.candidateFieldClasses,
    contract.fields.knownLeafFieldClasses,
    fieldPath
  );
}

export type ArtifactCandidateFieldDisposition =
  | "allowed"
  | "forbidden"
  | "unclassified"
  | "invalid_field_path"
  | "unknown_artifact_type";

export function resolveDeclaredArtifactContractFieldClass<
  Type extends string,
>(input: {
  contract: ArtifactContract<Type>;
  fieldPath: string;
}): ArtifactCandidateFieldClass | null {
  const fieldPath = parseArtifactFieldPath(input.fieldPath);
  if (!fieldPath) return null;
  return resolveDeclaredFieldClass(input.contract, fieldPath);
}

/**
 * Explicit compatibility adapter for pre-canonical provider artifacts.
 * Canonical production consumers must use getArtifactContract and the
 * contract-level classifier instead.
 */
export function resolveProviderCompatibleArtifactFieldClass(input: {
  artifactType: unknown;
  fieldPath: string;
}): ArtifactCandidateFieldClass | null {
  if (typeof input.artifactType !== "string") return null;
  const fieldPath = parseArtifactFieldPath(input.fieldPath);
  if (!fieldPath) return null;
  const contract =
    getArtifactContract(input.artifactType) ??
    resolveNormalizedArtifactContract(input.artifactType);
  if (!contract) return null;
  const normalizedInputType = normalizeCandidateArtifactContractType(
    input.artifactType
  );
  const fieldClasses =
    contract.fields.providerFieldClassCompatibility[
      normalizedInputType
    ] ?? contract.fields.candidateFieldClasses;
  return resolveFieldClassFromPolicy(
    fieldClasses,
    contract.fields.knownLeafFieldClasses,
    fieldPath
  );
}

export function classifyDeclaredArtifactContractFieldBoundary<
  Type extends string,
>(input: {
  contract: ArtifactContract<Type>;
  fieldPath: string;
}): Exclude<
  ArtifactCandidateFieldDisposition,
  "unknown_artifact_type"
> {
  const fieldPath = parseArtifactFieldPath(input.fieldPath);
  if (!fieldPath) return "invalid_field_path";
  return classifyDeclaredPath(input.contract, fieldPath);
}

export function classifyDeclaredArtifactCandidateFieldBoundary(input: {
  artifactType: unknown;
  fieldPath: string;
}): ArtifactCandidateFieldDisposition {
  const fieldPath = parseArtifactFieldPath(input.fieldPath);
  if (!fieldPath) return "invalid_field_path";
  const contract = resolveExactArtifactContractAlias(input.artifactType);
  if (!contract) return "unknown_artifact_type";
  return classifyDeclaredArtifactContractFieldBoundary({
    contract,
    fieldPath: input.fieldPath,
  });
}

export function classifyEffectiveArtifactCandidateFieldBoundary(input: {
  artifactType: unknown;
  fieldPath: string;
}): ArtifactCandidateFieldDisposition {
  const fieldPath = parseArtifactFieldPath(input.fieldPath);
  if (!fieldPath) return "invalid_field_path";
  const contract = resolveExactArtifactContractAlias(input.artifactType);
  if (!contract) return "unknown_artifact_type";
  const declared = classifyDeclaredPath(contract, fieldPath);
  if (declared !== "unclassified") return declared;
  if (
    contract.fields.unknownFieldPolicy !==
    "legacy_parent_inheritance_or_known_leaf"
  ) {
    return "unclassified";
  }

  const declaredFieldClass = resolveDeclaredFieldClass(
    contract,
    fieldPath
  );
  if (declaredFieldClass === "evaluator_only") return "forbidden";
  if (declaredFieldClass) return "allowed";

  for (let length = fieldPath.length - 1; length > 0; length -= 1) {
    const inheritedBoundary = classifyDeclaredPath(
      contract,
      fieldPath.slice(0, length)
    );
    if (inheritedBoundary === "forbidden") return "forbidden";
    const inheritedClass = resolveDeclaredFieldClass(
      contract,
      fieldPath.slice(0, length)
    );
    if (inheritedClass === "evaluator_only") return "forbidden";
    if (inheritedClass || inheritedBoundary === "allowed") {
      return "allowed";
    }
  }
  return "unclassified";
}

/**
 * Compatibility classifier for the effective candidate boundary. Callers that
 * need declaration-only introspection must use the declared API explicitly.
 */
export function classifyArtifactCandidateFieldBoundary(input: {
  artifactType: unknown;
  fieldPath: string;
}): ArtifactCandidateFieldDisposition {
  return classifyEffectiveArtifactCandidateFieldBoundary(input);
}

const ARTIFACT_CONTRACT_LIST = Object.freeze(
  ARTIFACT_TYPES.map((type) => ARTIFACT_CONTRACT_REGISTRY[type])
);

export function listArtifactContracts(): readonly ArtifactContract[] {
  return ARTIFACT_CONTRACT_LIST;
}
