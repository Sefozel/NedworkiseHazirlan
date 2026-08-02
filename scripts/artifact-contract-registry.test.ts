import assert from "node:assert/strict";
import {
  resolveCandidateArtifactContentContract,
} from "../lib/candidate-artifact-content-contract";
import { projectCandidateArtifactContent } from "../lib/candidate-artifact-policy";
import type { CandidateArtifactType } from "../lib/candidate-scenario-package.types";
import { buildCandidateEvidenceIndex } from "../lib/evaluator-integrity";
import {
  ARTIFACT_CONTRACT_REGISTRY,
  ARTIFACT_CONTRACT_REGISTRY_VERSION,
  classifyArtifactCandidateFieldBoundary,
  classifyDeclaredArtifactCandidateFieldBoundary,
  classifyDeclaredArtifactContractFieldBoundary,
  classifyEffectiveArtifactCandidateFieldBoundary,
  createArtifactContractRegistry,
  getArtifactContract,
  listArtifactContracts,
  resolveArtifactContract,
  resolveExactArtifactContractAlias,
  resolveNormalizedArtifactContract,
  type ArtifactContract,
  type ArtifactContractType,
} from "../lib/artifact-contract-registry";
import { ARTIFACT_TYPES } from "../lib/scenario-work-pack";

type TypesEqual<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends
    (<Value>() => Value extends Right ? 1 : 2)
    ? (<Value>() => Value extends Right ? 1 : 2) extends
        (<Value>() => Value extends Left ? 1 : 2)
      ? true
      : false
    : false;

type MutableContract = Record<string, any>;

const candidateTypeMatchesCanonical: TypesEqual<
  CandidateArtifactType,
  ArtifactContractType
> = true;

const EXPECTED_CANONICAL_TYPES = [
  "screen_mock",
  "wireframe_cards",
  "flow_map",
  "state_cards",
  "component_audit",
  "accessibility_issue_cards",
  "decision_board",
  "data",
  "database",
  "code",
  "api",
  "observability",
  "infrastructure",
  "ui_ux",
  "repro_observation",
  "existing_test_case",
  "testing",
  "architecture",
  "product_research",
  "security",
  "ai_ml",
  "device_system",
  "document",
] as const;

const scenarios: Array<readonly [string, () => void]> = [];

function scenario(name: string, run: () => void) {
  scenarios.push([name, run]);
}

function mutableFixture(
  type: ArtifactContractType = "api"
): MutableContract {
  return structuredClone(ARTIFACT_CONTRACT_REGISTRY[type]);
}

function registryWith(
  definition: MutableContract
): ReturnType<typeof createArtifactContractRegistry> {
  return createArtifactContractRegistry(
    [definition.canonicalType],
    [definition as ArtifactContract<string>]
  );
}

function assertDeepFrozen(
  value: unknown,
  seen = new WeakSet<object>()
) {
  if (!value || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  assert.equal(Object.isFrozen(value), true);
  if (Array.isArray(value)) {
    value.forEach((entry) => assertDeepFrozen(entry, seen));
    return;
  }
  Object.values(value as Record<string, unknown>).forEach((entry) =>
    assertDeepFrozen(entry, seen)
  );
}

function asRecord(value: unknown) {
  assert.ok(value && typeof value === "object" && !Array.isArray(value));
  return value as Record<string, any>;
}

scenario("independent canonical inventory and type drift barriers", () => {
  assert.equal(
    ARTIFACT_CONTRACT_REGISTRY_VERSION,
    "artifact-contract-registry-b2.3-v4"
  );
  assert.equal(candidateTypeMatchesCanonical, true);
  assert.deepEqual(ARTIFACT_TYPES, EXPECTED_CANONICAL_TYPES);
  assert.deepEqual(
    Object.keys(ARTIFACT_CONTRACT_REGISTRY),
    EXPECTED_CANONICAL_TYPES
  );
  assert.deepEqual(
    listArtifactContracts().map((contract) => contract.canonicalType),
    EXPECTED_CANONICAL_TYPES
  );
  assert.equal(
    new Set(EXPECTED_CANONICAL_TYPES).size,
    ARTIFACT_TYPES.length
  );
  for (const type of EXPECTED_CANONICAL_TYPES) {
    assert.equal(ARTIFACT_CONTRACT_REGISTRY[type].canonicalType, type);
  }
});

scenario("canonical lookup rejects unknown and prototype-named keys", () => {
  assert.equal(getArtifactContract("api")?.canonicalType, "api");
  for (const value of [
    "unknown_artifact",
    "__proto__",
    "constructor",
    "prototype",
    "toString",
    "valueOf",
    "hasOwnProperty",
    "",
    " ",
    "API",
    " api",
    "api ",
    "api_contract",
  ]) {
    assert.equal(getArtifactContract(value), null, value);
  }
  assert.equal(getArtifactContract(null), null);
});

scenario("exact alias and normalized provider boundaries stay separate", () => {
  assert.equal(
    resolveExactArtifactContractAlias("api_contract")?.canonicalType,
    "api"
  );
  assert.equal(resolveArtifactContract("logs")?.canonicalType, "observability");
  for (const value of [
    "API Contract",
    "LOGS",
    "Api",
    " api_contract",
    "api_contract ",
  ]) {
    assert.equal(resolveExactArtifactContractAlias(value), null, value);
  }

  assert.equal(
    resolveCandidateArtifactContentContract("API Contract")
      ?.compiledArtifactType,
    "api"
  );
  assert.equal(
    resolveNormalizedArtifactContract("API Contract")?.canonicalType,
    "api"
  );
  assert.equal(
    resolveCandidateArtifactContentContract("LOGS")?.compiledArtifactType,
    "observability"
  );
  assert.equal(
    resolveNormalizedArtifactContract("LOGS")?.canonicalType,
    "observability"
  );
});

scenario("canonical and custom registry graphs are recursively immutable", () => {
  assertDeepFrozen(ARTIFACT_CONTRACT_REGISTRY);
  assertDeepFrozen(listArtifactContracts());

  const api = ARTIFACT_CONTRACT_REGISTRY.api;
  const originalStatus = api.status;
  const originalDownloadFirst =
    api.presentation.download.downloadFirst;
  const originalAliasCount = api.aliases.length;
  const originalReasonCount = api.reasonCodes.length;
  assert.throws(() => {
    (api as unknown as MutableContract).status = "legacy_incomplete";
  }, TypeError);
  assert.throws(() => {
    (
      api.presentation.download as unknown as MutableContract
    ).downloadFirst = false;
  }, TypeError);
  assert.throws(
    () =>
      (api.aliases as unknown as string[]).push("mutated_alias"),
    TypeError
  );
  assert.throws(
    () => (api.reasonCodes as unknown as string[]).splice(0, 1),
    TypeError
  );
  assert.equal(api.status, originalStatus);
  assert.equal(
    api.presentation.download.downloadFirst,
    originalDownloadFirst
  );
  assert.equal(api.aliases.length, originalAliasCount);
  assert.equal(api.reasonCodes.length, originalReasonCount);

  const input = mutableFixture();
  input.aliases = ["custom_api_alias"];
  const custom = registryWith(input);
  assert.equal(Object.isFrozen(input), false);
  assert.equal(Object.isFrozen(input.aliases), false);
  assertDeepFrozen(custom);
  input.status = "legacy_incomplete";
  input.aliases.push("after_factory_mutation");
  assert.equal(custom.api.status, "partial");
  assert.deepEqual(custom.api.aliases, ["custom_api_alias"]);
  assert.throws(() => {
    (custom.api as unknown as MutableContract).status =
      "legacy_incomplete";
  }, TypeError);
  assert.throws(
    () =>
      (custom.api.aliases as unknown as string[]).push(
        "output_mutation"
      ),
    TypeError
  );
});

scenario("factory enforces coverage, identity, order, and alias invariants", () => {
  const api = mutableFixture("api");
  const testing = mutableFixture("testing");
  assert.throws(
    () =>
      createArtifactContractRegistry(
        ["api", "testing"],
        [api as ArtifactContract<"api">]
      ),
    /missing canonical types: testing/u
  );
  assert.throws(
    () =>
      createArtifactContractRegistry(
        ["api"],
        [
          api as ArtifactContract<"api">,
          mutableFixture("api") as ArtifactContract<"api">,
        ]
      ),
    /duplicate canonical types: api/u
  );
  assert.throws(
    () =>
      createArtifactContractRegistry(
        ["api", "testing"],
        [
          testing as ArtifactContract<"api" | "testing">,
          api as ArtifactContract<"api" | "testing">,
        ]
      ),
    /order mismatch at index 0/u
  );

  const selfAlias = mutableFixture();
  selfAlias.aliases = ["api"];
  assert.throws(
    () => registryWith(selfAlias),
    /canonical self alias api/u
  );
  const emptyAlias = mutableFixture();
  emptyAlias.aliases = [""];
  assert.throws(
    () => registryWith(emptyAlias),
    /alias must be a non-empty exact string/u
  );
  const whitespaceAlias = mutableFixture();
  whitespaceAlias.aliases = [" api_contract"];
  assert.throws(
    () => registryWith(whitespaceAlias),
    /alias must be a non-empty exact string/u
  );
  const duplicateAlias = mutableFixture();
  duplicateAlias.aliases = ["api_contract", "api_contract"];
  assert.throws(
    () => registryWith(duplicateAlias),
    /contains duplicate aliases: api_contract/u
  );

  const crossOwnedAlias = mutableFixture("testing");
  crossOwnedAlias.aliases.push("api_contract");
  assert.throws(
    () =>
      createArtifactContractRegistry(
        ["api", "testing"],
        [
          mutableFixture("api") as ArtifactContract<
            "api" | "testing"
          >,
          crossOwnedAlias as ArtifactContract<"api" | "testing">,
        ]
      ),
    /alias api_contract is assigned to both api and testing/u
  );
  const canonicalCollision = mutableFixture();
  canonicalCollision.aliases = ["testing"];
  assert.throws(
    () =>
      createArtifactContractRegistry(
        ["api", "testing"],
        [
          canonicalCollision as ArtifactContract<
            "api" | "testing"
          >,
          mutableFixture("testing") as ArtifactContract<
            "api" | "testing"
          >,
        ]
      ),
    /alias testing collides with canonical type testing/u
  );
});

scenario("factory rejects invalid runtime enum and gating values", () => {
  const invalidCases: Array<
    readonly [string, (fixture: MutableContract) => void, RegExp]
  > = [
    [
      "status",
      (fixture) => {
        fixture.status = "invalid_status";
      },
      /status must be one of/u,
    ],
    [
      "surface",
      (fixture) => {
        fixture.surfaces.evaluator.artifactPayload = "internal_artifact";
      },
      /evaluator artifact payload must be one of/u,
    ],
    [
      "unknown field",
      (fixture) => {
        fixture.fields.unknownFieldPolicy = "allow_unknown";
      },
      /unknown-field policy must be one of/u,
    ],
    [
      "modality",
      (fixture) => {
        fixture.evidence.modalities = ["invalid_modality"];
      },
      /evidence modality must be one of/u,
    ],
    [
      "evaluator indexing",
      (fixture) => {
        fixture.evidence.evaluator.indexing = "state_card_fields";
      },
      /evaluator indexing must be one of/u,
    ],
    [
      "canonicalizer indexing",
      (fixture) => {
        fixture.evidence.logicalCanonicalizer.indexing =
          "invalid_indexing";
      },
      /logical canonicalizer indexing must be one of/u,
    ],
    [
      "repair operation",
      (fixture) => {
        fixture.repair.allowedOperations = ["invalid_operation"];
      },
      /repair operation must be one of/u,
    ],
    [
      "repair gating",
      (fixture) => {
        fixture.repair.requiresExactTargetPath = false;
      },
      /repair requiresExactTargetPath must be true/u,
    ],
    [
      "preview strategy",
      (fixture) => {
        fixture.presentation.preview.rendererCapability =
          "invalid_preview";
      },
      /preview renderer capability must be one of/u,
    ],
    [
      "preview eligibility",
      (fixture) => {
        fixture.presentation.preview.eligibility =
          "always_visible";
      },
      /preview eligibility must be one of/u,
    ],
    [
      "download strategy",
      (fixture) => {
        fixture.presentation.download.strategy =
          "invalid_download";
      },
      /download strategy must be one of/u,
    ],
    [
      "metadata policy",
      (fixture) => {
        fixture.metadata.fileNameExposure = "raw_filename";
      },
      /metadata filename policy must be one of/u,
    ],
  ];
  for (const [label, mutate, expected] of invalidCases) {
    const fixture = mutableFixture();
    mutate(fixture);
    assert.throws(() => registryWith(fixture), expected, label);
  }
});

scenario("factory validates reason codes and path grammar", () => {
  const emptyReason = mutableFixture();
  emptyReason.reasonCodes = [""];
  assert.throws(
    () => registryWith(emptyReason),
    /reason codes\[0\] must be a non-empty exact string/u
  );
  const duplicateReason = mutableFixture();
  duplicateReason.reasonCodes = [
    "A4_API_STAGE_BOUNDARY_PARTIAL",
    "A4_API_STAGE_BOUNDARY_PARTIAL",
  ];
  assert.throws(
    () => registryWith(duplicateReason),
    /reason codes contain duplicates/u
  );
  const malformedReason = mutableFixture();
  malformedReason.reasonCodes = ["bad-code"];
  assert.throws(
    () => registryWith(malformedReason),
    /reason code has invalid format/u
  );

  for (const path of [
    "",
    ".request",
    "request.",
    "request..schema",
    "request[0].schema",
    " request.schema",
    "request.-1",
  ]) {
    const fixture = mutableFixture();
    fixture.fields.candidateAllowedPaths = [path];
    assert.throws(
      () => registryWith(fixture),
      /candidate allowed paths/u,
      path
    );
  }
});

scenario("factory makes allow-deny precedence deterministic", () => {
  const exactConflict = mutableFixture();
  exactConflict.fields.candidateAllowedPaths = ["request.schema"];
  exactConflict.fields.candidateForbiddenPaths = ["request.schema"];
  assert.throws(
    () => registryWith(exactConflict),
    /equal-specificity conflicting candidate paths/u
  );

  const forbiddenParent = mutableFixture();
  forbiddenParent.fields.candidateAllowedPaths = ["request.schema"];
  forbiddenParent.fields.candidateForbiddenPaths = ["request"];
  assert.throws(
    () => registryWith(forbiddenParent),
    /forbids parent path request but allows descendant request\.schema/u
  );

  const allowedParent = mutableFixture();
  allowedParent.fields.candidateAllowedPaths = ["request"];
  allowedParent.fields.candidateForbiddenPaths = ["request.schema"];
  const allowedParentContract = registryWith(allowedParent).api;
  assert.equal(
    classifyDeclaredArtifactContractFieldBoundary({
      contract: allowedParentContract,
      fieldPath: "request",
    }),
    "allowed"
  );
  assert.equal(
    classifyDeclaredArtifactContractFieldBoundary({
      contract: allowedParentContract,
      fieldPath: "request.schema",
    }),
    "forbidden"
  );

  const concreteDeny = mutableFixture();
  concreteDeny.fields.candidateAllowedPaths = ["rows.*.value"];
  concreteDeny.fields.candidateForbiddenPaths = ["rows.0.value"];
  const concreteDenyContract = registryWith(concreteDeny).api;
  assert.equal(
    classifyDeclaredArtifactContractFieldBoundary({
      contract: concreteDenyContract,
      fieldPath: "rows.0.value",
    }),
    "forbidden"
  );
  assert.equal(
    classifyDeclaredArtifactContractFieldBoundary({
      contract: concreteDenyContract,
      fieldPath: "rows.1.value",
    }),
    "allowed"
  );

  const broaderWildcardDeny = mutableFixture();
  broaderWildcardDeny.fields.candidateAllowedPaths = ["rows.0.value"];
  broaderWildcardDeny.fields.candidateForbiddenPaths = [
    "rows.*.value",
  ];
  assert.throws(
    () => registryWith(broaderWildcardDeny),
    /forbids broader path rows\.\*\.value/u
  );

  const equalSpecificityWildcards = mutableFixture();
  equalSpecificityWildcards.fields.candidateAllowedPaths = [
    "rows.*.value",
  ];
  equalSpecificityWildcards.fields.candidateForbiddenPaths = [
    "rows.0.*",
  ];
  assert.throws(
    () => registryWith(equalSpecificityWildcards),
    /equal-specificity conflicting candidate paths/u
  );
});

scenario("strict path grammar distinguishes declared and effective boundaries", () => {
  assert.equal(
    classifyDeclaredArtifactCandidateFieldBoundary({
      artifactType: "api",
      fieldPath: "request.schema",
    }),
    "allowed"
  );
  assert.equal(
    classifyDeclaredArtifactCandidateFieldBoundary({
      artifactType: "api",
      fieldPath: "query.*",
    }),
    "allowed"
  );
  assert.equal(
    classifyDeclaredArtifactCandidateFieldBoundary({
      artifactType: "api",
      fieldPath: "query.0",
    }),
    "allowed"
  );
  assert.equal(
    classifyDeclaredArtifactCandidateFieldBoundary({
      artifactType: "api",
      fieldPath: "fields.secret",
    }),
    "forbidden"
  );
  for (const fieldPath of [
    "",
    ".request.schema",
    "request.schema.",
    "request..schema",
    "request[0].schema",
    " request.schema",
  ]) {
    assert.equal(
      classifyDeclaredArtifactCandidateFieldBoundary({
        artifactType: "api",
        fieldPath,
      }),
      "invalid_field_path",
      fieldPath
    );
  }

  assert.equal(
    classifyDeclaredArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "testCases.0.input",
    }),
    "allowed"
  );
  assert.equal(
    classifyDeclaredArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "testCases.0.actual",
    }),
    "unclassified"
  );
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "testCases.0.actual",
    }),
    "allowed"
  );
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "fields.custom",
    }),
    "allowed"
  );
  assert.equal(
    classifyArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "fields.custom",
    }),
    "allowed"
  );
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "unknownTopLevel",
    }),
    "unclassified"
  );
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "api",
      fieldPath: "unknownTopLevel",
    }),
    "unclassified"
  );
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "unknown",
      fieldPath: "content",
    }),
    "unknown_artifact_type"
  );
});

scenario("legacy effective classification matches production projection fixtures", () => {
  const projection = projectCandidateArtifactContent({
    artifact: {
      id: "A_TESTING",
      type: "testing",
      subtype: "test_cases",
      title: "Testing fixture",
      candidateDescription: "Testing candidate evidence",
      mimeType: "application/json",
      candidateVisible: true,
      downloadable: true,
      assessmentRole: "current_state_evidence",
      content: {
        testCases: [
          {
            id: "T1",
            input: "visible input",
            expected: "visible expected",
            actual: "visible actual",
          },
        ],
        fields: { custom: "visible custom" },
        unknownTopLevel: "must be rejected",
      },
    },
    taskClass: "diagnose_investigate",
    questions: [],
  });
  const content = asRecord(projection.content);
  const firstCase = asRecord(content.testCases[0]);
  assert.equal(firstCase.input, "visible input");
  assert.equal(firstCase.expected, "visible expected");
  assert.equal(firstCase.actual, "visible actual");
  assert.equal(asRecord(content.fields).custom, "visible custom");
  assert.equal(content.unknownTopLevel, undefined);
  assert.ok(projection.removedFieldPaths.includes("unknownTopLevel"));

  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "testCases.0.actual",
    }),
    "allowed"
  );
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "fields.custom",
    }),
    "allowed"
  );
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "unknownTopLevel",
    }),
    "unclassified"
  );
});

scenario("consumer-stage capability metadata reflects inspected mechanics", () => {
  const stateCards = ARTIFACT_CONTRACT_REGISTRY.state_cards;
  assert.equal(
    stateCards.evidence.evaluator.indexing,
    "state_card_fields_with_generic_fallback"
  );
  assert.equal(
    stateCards.evidence.logicalCanonicalizer.indexing,
    "state_card_fields"
  );
  const stateIndex = buildCandidateEvidenceIndex({
    artifacts: [
      {
        id: "A_STATE",
        type: "state_cards",
        candidateVisible: true,
        content: {
          stateCards: [
            {
              stateName: "loading",
              currentBehavior: "Spinner remains visible",
            },
          ],
        },
      },
    ],
    questions: [],
  });
  assert.ok(
    stateIndex.artifactsById
      .get("A_STATE")
      ?.projectedFieldIds.has("currentBehavior")
  );

  for (const type of ["api", "data", "code", "observability"] as const) {
    const contract = ARTIFACT_CONTRACT_REGISTRY[type];
    assert.equal(
      contract.evidence.evaluator.indexing,
      "typed_logical_fields"
    );
    assert.equal(
      contract.evidence.logicalCanonicalizer.indexing,
      "typed_logical_fields"
    );
  }
  assert.equal(
    ARTIFACT_CONTRACT_REGISTRY.testing.evidence.evaluator.indexing,
    "generic_projected_fields"
  );
  assert.equal(
    ARTIFACT_CONTRACT_REGISTRY.testing.evidence.logicalCanonicalizer
      .indexing,
    "generic_projected_fields"
  );
  assert.equal(
    ARTIFACT_CONTRACT_REGISTRY.api.surfaces.evaluator.visibility,
    "evidence_metadata_and_references"
  );
  assert.equal(
    ARTIFACT_CONTRACT_REGISTRY.api.surfaces.evaluator
      .artifactPayload,
    "no_direct_artifact_payload"
  );
});

scenario("preview, download, and repair capabilities remain conditional", () => {
  const api = ARTIFACT_CONTRACT_REGISTRY.api;
  assert.equal(
    api.presentation.preview.rendererCapability,
    "typed_api"
  );
  assert.equal(
    api.presentation.preview.eligibility,
    "content_shape_required"
  );
  assert.equal(
    api.presentation.preview.suppressedWhenDownloadFirst,
    true
  );
  assert.equal(api.presentation.download.downloadFirst, true);
  assert.equal(api.presentation.download.requiresCandidateVisible, true);
  assert.equal(api.presentation.download.requiresDownloadable, true);
  assert.equal(
    api.presentation.download.payloadPolicy,
    "type_or_content_specific_with_generic_fallback"
  );
  assert.equal(
    ARTIFACT_CONTRACT_REGISTRY.screen_mock.presentation.preview
      .suppressedWhenDownloadFirst,
    false
  );

  for (const contract of listArtifactContracts()) {
    assert.equal(contract.repair.ownership, "issue_owned_only");
    assert.equal(contract.repair.requiresIssuedDirective, true);
    assert.equal(contract.repair.requiresExactTargetPath, true);
    assert.equal(contract.repair.requiresAllowedOperation, true);
    assert.equal(
      contract.repair.requiresPostRepairMechanicalValidation,
      true
    );
    assert.equal(
      contract.repair.requiresFreshCandidateBoundaryValidation,
      true
    );
    assert.equal(contract.repair.proof, "partial");
  }
});

scenario("A4 and A5 status reasons remain documentation boundaries", () => {
  const api = ARTIFACT_CONTRACT_REGISTRY.api;
  assert.equal(api.status, "partial");
  assert.equal(api.fields.source, "typed_compiled_content_contract");
  assert.equal(api.fields.unknownFieldPolicy, "reject_unclassified");
  assert.ok(api.reasonCodes.includes("A4_API_STAGE_BOUNDARY_PARTIAL"));
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "api",
      fieldPath: "request.schema",
    }),
    "allowed"
  );
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "api",
      fieldPath: "fields",
    }),
    "forbidden"
  );

  const testing = ARTIFACT_CONTRACT_REGISTRY.testing;
  assert.equal(testing.status, "legacy_incomplete");
  assert.equal(testing.fields.source, "legacy_candidate_field_policy");
  assert.ok(
    testing.reasonCodes.includes(
      "A5_TEST_CASES_GENERIC_EVIDENCE_FALLBACK"
    )
  );
});

scenario("registry graph omits known semantic decision-control keys", () => {
  const forbiddenKeys = new Set([
    "aiJudge",
    "correctness",
    "materiality",
    "quality",
    "relevance",
    "score",
    "semanticDecision",
    "semanticJudgment",
    "sufficiency",
  ]);
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    for (const [key, entry] of Object.entries(
      value as Record<string, unknown>
    )) {
      assert.equal(
        forbiddenKeys.has(key),
        false,
        `registry graph declares semantic control key ${key}`
      );
      visit(entry);
    }
  };
  visit(ARTIFACT_CONTRACT_REGISTRY);
});

for (const [name, run] of scenarios) {
  try {
    run();
  } catch (error) {
    console.error(`artifact contract registry scenario failed: ${name}`);
    throw error;
  }
}

console.log(
  `artifact contract registry tests: ok (${scenarios.length} scenarios)`
);
