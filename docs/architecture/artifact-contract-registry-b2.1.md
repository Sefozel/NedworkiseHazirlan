# ArtifactContractRegistry — Phase B2.1/B2.1.1/B2.2/B2.3

Status: production consumers integrated; behavior-preserving compatibility paths retained

Date: 2026-07-24

Canonical implementation: `lib/artifact-contract-registry.ts`

Dependency-neutral inputs:

- `lib/artifact-contract-types.ts`
- `lib/artifact-contract-field-policy.ts`

Repair adapter: `lib/artifact-contract-repair-policy.ts`

## 1. Scope and claim boundary

Phase B2.1 introduced one typed inventory for all canonical NEDA artifact
types. Phase B2.1.1 closed the registry audit findings. Phase B2.2 wires that
inventory into candidate projection, evaluator indexing, logical evidence
canonicalization, evidence modality selection, issue-owned repair,
preview selection and download/export routing while preserving the accepted
production outputs. Phase B2.3 expands the inventory to 23 canonical types and
mechanically separates fresh reproduction observations from pre-existing exact
tests while retaining historical `testing` behavior.

The registry records mechanical contract metadata:

- canonical types and explicit aliases;
- candidate projection and evaluator evidence surfaces;
- declared candidate field paths and effective legacy inheritance;
- evaluator and logical-canonicalizer indexing mechanisms;
- issue-owned repair prerequisites and operation vocabulary;
- preview renderer capability, instance eligibility and download-first
  suppression;
- conditional download/export mechanics and sanitized filename policy;
- documentation/foundation status and reason codes.

The status values `established`, `partial` and `legacy_incomplete` are
foundation/documentation classifications. They are not product acceptance,
semantic quality, safety certification or proof that every production
capability is complete.

Production consumers now resolve their mechanical route through the registry.
Existing serializers, renderers, semantic leak checks, typed content
canonicalization and repair validation remain in their specialized modules;
the registry selects and gates those mechanisms rather than reimplementing
them.

## 2. Explicit non-goals

B2.1 through B2.2 does not:

- decide whether material is necessary, useful, relevant, sufficient or good;
- decide whether an artifact fits a role, scenario or duration;
- decide whether content leaks an answer or whether a scenario is solvable;
- invoke an AI judge or introduce a semantic score;
- add a repair agent or change the repair loop;
- introduce `CandidateExposureBundle`;
- decide whether the factual detail in a reproduction observation is
  semantically safe or necessary;
- decide whether an existing test would reveal the answer in a particular
  scenario; that remains an AI semantic-judge concern;
- change provider mapping, DTO/API shape, generation lifecycle, database,
  dependencies or persisted work packs.

“Allowed”, “evidence”, “preview” and “repair” below describe inspected
mechanical paths only.

## 3. Current production rule owners

| Concern | Current production owner | Inspected mechanic |
| --- | --- | --- |
| Canonical types | `lib/artifact-contract-types.ts` | Dependency-neutral `ARTIFACT_TYPES` defines 23 canonical types and is re-exported by `scenario-work-pack.ts`. |
| Provider mapping | `lib/scenario-work-pack-ai.ts` | Fresh provider output accepts explicit `repro_observation` and `existing_test_case`; ambiguous legacy `testing`/`test_cases` is rejected. |
| Candidate DTO | `lib/candidate-scenario-package.types.ts` | Candidate-safe metadata plus projected content; B2.1.1 does not modify it. |
| Candidate projection | Registry plus `lib/candidate-artifact-policy.ts` | Registry owns surface/field metadata; the policy module executes role, semantic leak and projection mechanics. |
| Typed content | `lib/candidate-artifact-content-contract.ts` | Stage-sensitive contracts exist for API, logs, source code, data table, reproduction observation and existing test case. |
| Evaluator evidence index | Registry plus `lib/evaluator-integrity.ts` | Strategy comes from the registry; typed, state-card hybrid and generic builders remain local. |
| Logical canonicalizer | Registry plus `lib/work-pack-logical-evidence-canonicalizer.ts` | Strategy comes from the registry; typed, state-card and generic builders remain local. |
| Repair | Registry adapter plus generation validation | Registry capability is a prerequisite; issued issue/directive, exact target, constrained choice and post-repair validation still own acceptance. |
| Preview | Registry plus `components/candidate/dynamic-scenario-application.tsx` | Registry selects renderer capability and download-first suppression; content shape still decides instance eligibility. |
| Download | Registry plus `lib/candidate-artifact-download.ts` | Registry selects availability, download-first and payload strategy; serializers and filename sanitization remain local. |

Raw provider aliases are normalized only in explicit pre-canonical adapters.
Candidate DTO preview/download paths use exact canonical lookup.

## 4. Evidence-strength matrix

| Registry claim | Evidence level | Boundary |
| --- | --- | --- |
| 23/23 canonical inventory and stable order | `EXACTLY_SUPPORTED` | Compile-time seed coverage plus independent runtime inventory fixture. |
| Canonical and registered-alias exact lookup | `EXACTLY_SUPPORTED` | Private `Map` lookup; no trim, case folding or punctuation normalization. |
| Recursive graph immutability | `EXACTLY_SUPPORTED` | Factory clones and deep-freezes registry, contracts, nested objects and arrays. |
| Six typed candidate content families | `EXACTLY_SUPPORTED` | Typed raw/compiled contracts are reused by projection and evidence indexing. |
| Legacy parent inheritance and known-leaf behavior | `PARTIALLY_SUPPORTED` | Registry metadata is the production source for field classes; the projection executor retains the established inheritance mechanics. |
| Evaluator indexing route | `EXACTLY_SUPPORTED` for inspected routing | Four typed families versus generic fallback; evaluator DTO still carries evidence metadata/references rather than direct artifact payload. |
| Logical canonicalizer indexing route | `EXACTLY_SUPPORTED` for inspected routing | Four typed, state-card special case, then generic fallback. |
| Preview behavior | `PARTIALLY_SUPPORTED` | Renderer capability is recorded, but instance content/subtype and download-first gating decide actual output. |
| Download behavior | `PARTIALLY_SUPPORTED` | Artifact flags and strategy are recorded; payload construction remains type/content-dependent with generic fallback. |
| Repair behavior | `PARTIALLY_SUPPORTED` | Issue ownership and validation prerequisites are recorded; enforcement remains external. |
| A4 absence of API reintroduction | `PARTIALLY_SUPPORTED` | No reintroduction was found on the inspected projection/evidence path; this is not an absolute security proof. |
| A5 testing ontology | `EXACTLY_SUPPORTED` for the mechanical split | Fresh types are explicit and typed; semantic leakage judgement remains outside this registry. |
| Semantic quality, materiality and correctness | `NOT_PROVEN` | Explicitly outside the registry. |

## 5. Synchronization and runtime factory

`ArtifactContractType` and `ARTIFACT_TYPES` come from the dependency-neutral
`artifact-contract-types.ts` module. Seeds use:

```ts
satisfies Record<ArtifactContractType, ArtifactContractSeed>
```

The runtime factory independently rejects:

- missing, unexpected, duplicate or out-of-order canonical definitions;
- empty, whitespace-modified, duplicate, self-owned, cross-owned or
  canonical-colliding aliases;
- invalid status, surface, modality, evaluator-indexing,
  canonicalizer-indexing, repair, preview, download and metadata values;
- invalid repair gating;
- empty, malformed or locally duplicated reason codes;
- malformed or duplicated field paths;
- ambiguous allow/deny rules.

Reason-code uniqueness is local to one artifact contract. The same documented
reason may intentionally appear on multiple artifact types.

Factory inputs are not frozen. A detached clone is recursively frozen, so a
caller cannot mutate output through a retained input reference. The canonical
registry uses a null-prototype object and lookup APIs use private maps.

## 6. Lookup and normalization boundaries

Three responsibilities are explicit:

1. `getArtifactContract` accepts only an exact canonical type.
2. `resolveExactArtifactContractAlias` accepts an exact canonical type or an
   explicitly registered exact alias.
3. `resolveNormalizedArtifactContract` first calls the existing
   side-effect-free production normalizer and then performs exact registry
   resolution.

`resolveArtifactContract` remains as a backward-compatible exact-only wrapper.

Consequences:

- `api` resolves canonically;
- `api_contract` resolves as an exact registered alias;
- `API Contract` and `LOGS` return `null` from exact lookup;
- those two values resolve only through the explicitly named normalized API;
- casing, whitespace and punctuation are never silently changed by exact
  lookup.

B2.2 consumers choose the intended boundary explicitly: exact canonical
lookup for compiled DTOs, normalized compatibility lookup at raw provider and
repair boundaries.

## 7. Deep immutability

The public registry graph is recursively immutable:

- registry and list;
- each contract;
- candidate/evaluator surfaces;
- field path arrays and evaluator-only leaf list;
- evidence stages and modality arrays;
- repair gating and operation arrays;
- preview and download metadata;
- aliases, reason codes, source modules and candidate metadata fields;
- custom factory output.

The implementation clones before freezing. Imported production registries and
contracts are never frozen by reference.

## 8. Field-path grammar and precedence

The grammar is explicit dot notation:

- a path is non-empty and must not have leading/trailing whitespace;
- empty, leading-dot, trailing-dot and consecutive-dot segments are invalid;
- bracket notation is invalid;
- `*` is a complete wildcard segment;
- a numeric segment is a non-negative array index;
- a numeric input index matches a declared wildcard segment;
- field identifiers use ASCII letters, digits after the first character,
  underscore or hyphen.

Malformed paths return `invalid_field_path`; they are not repaired by filtering
empty segments or trimming.

Two classifiers expose different questions:

- `classifyDeclaredArtifactCandidateFieldBoundary` evaluates only declared
  exact/wildcard allow rules and declared forbidden subtrees.
- `classifyDeclaredArtifactContractFieldBoundary` applies the same declared
  precedence directly to a validated contract, including custom factory output.
- `classifyEffectiveArtifactCandidateFieldBoundary` additionally applies the
  legacy parent-inheritance/known-leaf policy where that policy is declared.

The compatibility wrapper delegates to the effective classifier.

Conflict precedence is deterministic:

- exact or equal-specificity intersecting allow/deny rules are rejected;
- a forbidden parent with an allowed child is rejected;
- an allowed parent with a more-specific forbidden child is valid and the
  child is denied;
- a concrete deny may narrow a wildcard allow;
- a broader wildcard deny may not be bypassed by a more-specific allow;
- equal-specificity conflicting wildcard patterns are rejected.

## 9. Consumer-stage capability model

### 9.1 Candidate and evaluator surfaces

Candidate availability is conditional and its payload is the existing
candidate-projected artifact. `evaluator_only` is excluded.

Evaluator visibility and payload are separate. Most artifact types use
candidate evidence metadata, field indexes and references with
`no_direct_artifact_payload`. `existing_test_case` is the explicit exception:
its candidate surface is forbidden and its evaluator pack may carry a
candidate-hidden typed artifact payload indexed through
`evaluator_artifact_index_metadata`. Candidate questions still use only the
candidate evidence index.

### 9.2 Evidence indexing

Evaluator indexing:

- API, data, code, observability, reproduction observations and existing test
  cases: `typed_logical_fields`;
- state cards: `state_card_fields_with_generic_fallback`;
- all remaining canonical types: `generic_projected_fields`.

Logical canonicalizer indexing:

- API, data, code, observability, reproduction observations and existing test
  cases: `typed_logical_fields`;
- state cards: `state_card_fields`;
- all remaining types: `generic_projected_fields`.

The evaluator state-card route is intentionally hybrid. Production inspection
showed that valid state-card logical fields receive state semantics, while
malformed/legacy state-card shapes fall back to generic projected fields. The
canonicalizer remains stricter and uses only `state_card_fields`.

### 9.3 Preview and download

`rendererCapability` means a renderer path exists; it does not promise that
every artifact instance receives a preview. Preview eligibility requires a
matching content shape, selection may depend on type/content/subtype, and the
download-first set suppresses typed previews.

Download metadata keeps distinct:

- artifact-level conditional availability;
- `candidateVisible === true`;
- `downloadable === true`;
- type/content-specific payload construction;
- structured/document fallback;
- sanitized filename fallback.

`repro_observation` and `existing_test_case` use `typed_contract_only`
download payload policies. Candidate download is conditional for a projected
reproduction observation and forbidden for an existing test case. The latter
cannot reach generic candidate preview/download fallback.

In B2.2 the runtime resolves these capabilities from the registry, then calls
the existing serializers and filename sanitizer. Unknown canonical DTO types
fail closed.

### 9.4 Repair

Operation lists are not unconditional authorization. Every contract records:

- `issue_owned_only`;
- issued directive/issue required;
- exact target/path required;
- operation must be in the bounded vocabulary;
- post-repair mechanical validation required;
- fresh candidate-boundary validation required;
- proof level `partial`.

The registry does not execute repairs or decide semantic acceptability. B2.2
adds the registry capability check before the existing issue-owned mutation;
all issued-target, fact-preservation and fresh post-repair validations remain
mandatory.

## 10. Canonical inventory

| Canonical type | Exact aliases | Status | Candidate fields | Evaluator index | Canonicalizer index |
| --- | --- | --- | --- | --- | --- |
| `screen_mock` | — | legacy incomplete | legacy | generic | generic |
| `wireframe_cards` | — | legacy incomplete | legacy | generic | generic |
| `flow_map` | — | legacy incomplete | legacy | generic | generic |
| `state_cards` | — | legacy incomplete | legacy | state-card + generic fallback | state-card |
| `component_audit` | — | legacy incomplete | legacy | generic | generic |
| `accessibility_issue_cards` | — | legacy incomplete | legacy | generic | generic |
| `decision_board` | — | legacy incomplete | legacy | generic | generic |
| `data` | `data_table`, `analytics_definition`, `experiment_dataset` | established | typed compiled | typed | typed |
| `database` | `database_schema` | legacy incomplete | legacy | generic | generic |
| `code` | `source_code` | established | typed compiled | typed | typed |
| `api` | `api_contract` | partial | typed compiled | typed | typed |
| `observability` | `logs`, `incident_timeline` | established | typed compiled | typed | typed |
| `infrastructure` | `configuration` | legacy incomplete | legacy | generic | generic |
| `ui_ux` | `ui_state_matrix` | legacy incomplete | legacy | generic | generic |
| `repro_observation` | — | established | typed compiled factual observation | typed | typed |
| `existing_test_case` | — | established | forbidden | typed evaluator artifact | typed evaluator artifact |
| `testing` | `test_cases` | legacy incomplete | legacy | generic | generic |
| `architecture` | `architecture_spec` | legacy incomplete | legacy | generic | generic |
| `product_research` | `product_requirement` | legacy incomplete | legacy | generic | generic |
| `security` | — | legacy incomplete | legacy | generic | generic |
| `ai_ml` | `ai_ml_evaluation_dataset` | legacy incomplete | legacy | generic | generic |
| `device_system` | — | legacy incomplete | legacy | generic | generic |
| `document` | `other_supported_type` | legacy incomplete | legacy | generic | generic |

“Established” means a typed mechanical candidate-content and logical-evidence
boundary exists. It is not a semantic certification.

## 11. A4 — API stage boundary

The provider contract accepts raw names such as `requestSchema`,
`successResponseSchema` and `errorResponseSchema`. The compiled candidate
contract uses `request.schema`, `successResponse.schema` and
`errorResponse.schema`.

Generic filler roots such as `fields`, `notes` and `context` are forbidden by
the typed candidate boundary. The inspected evaluator index uses typed logical
API fields, so removed generic filler keys and property names embedded in
schema strings do not become observed runtime evidence on that path.

No reintroduction was found on the inspected projection and evaluator-evidence
path. This deliberately narrow statement is not an absolute leak-prevention or
security guarantee.

API remains `partial` with `A4_API_STAGE_BOUNDARY_PARTIAL`. B2.2 centralizes
mechanical routing while preserving the typed fail-closed projection and
logical evidence behavior.

## 12. B2.3 / A5 — testing ontology split

Fresh generation uses two explicit contracts:

| Type | Meaning | Generation | Candidate | Evaluator | Evidence / presentation |
| --- | --- | --- | --- | --- | --- |
| `repro_observation` | Factual input, ordered reproduction steps, observed behavior, environment, general expected behavior and source/notes | `allowed` | Typed factual allowlist; default candidate-visible | Typed logical fields | Candidate-readable typed preview and deterministic sanitized JSON download |
| `existing_test_case` | Pre-existing exact test identity/input/expected/actual/assertion/status/source/evaluator notes | `allowed` | `forbidden`; no DTO, preview, download, filename or generic fallback | Candidate-hidden evaluator artifact payload and typed logical fields | Evaluator-only payload; candidate presentation disabled |
| `testing` | Historical ambiguous `testCases` package | `legacy_read_only` | Historical projection unchanged | Historical generic index unchanged | Historical preview/download/repair unchanged |

The raw and compiled content discriminators are
`repro_observation`/`reproObservations` and
`existing_test_case`/`existingTestCases`. Both record schemas are strict.
Reproduction records cannot carry assertion, answer-key, solution or unknown
fields. Existing-test records explicitly support exact expected results,
assertions and status, but the complete artifact is fail-closed on the
candidate surface because no reliable per-instance safe-subset contract exists.

Fresh provider schema and prompt accept only the two explicit type names.
`testing` and `test_cases` are not fresh output values. The historical exact
alias `test_cases` still resolves only to canonical `testing` at the legacy
compatibility boundary. No regex, field-name, filename, content-length, LLM or
default-branch inference converts an ambiguous record into either new type.

Evaluator and logical-canonicalizer ordering is deterministic and typed.
Candidate questions use candidate-visible evidence only; expected evaluator
findings may additionally reference the evaluator-only existing-test index.
Repair remains issue-owned, exact-targeted, bounded by the existing operation
vocabulary and followed by typed/mechanical plus fresh candidate-boundary
validation. No automatic ontology migration repair exists.

Historical `testing` is deliberately not rewritten, backfilled, rehashed or
regenerated. Its parse/read, Candidate DTO, generic evidence/canonicalizer
inventory, preview, structured download, repair matrix, package hash and
generation snapshot identity remain compatibility behavior.

Active prompt, provider schema, compiler/content contract, planner and context
versions were advanced so fresh execution identity differs from the previous
ontology. Historical snapshot parsing and immutable package identity remain
unchanged.

This resolves the mechanical part of A5: new generation distinguishes factual
reproduction material from exact existing tests. It does not prove that every
piece of test material is semantically leakage-free. Content-level semantic
leakage evaluation remains for later AI judge/gate work, and
`CandidateExposureBundle` remains a later phase.

## 13. B2.2 integration boundary and remaining limitations

B2.2 removes duplicated candidate field-policy and download-first tables from
their former consumers. Legacy policies now live in a dependency-neutral seed
module and are exposed to production through the recursively immutable
registry. Compatibility is explicit:

- raw provider names use normalized contract/field adapters;
- compiled candidate DTO presentation uses exact canonical lookup;
- `legacy_incomplete` modality classification keeps the established
  type/subtype/content-shape fallback;
- unknown types fail closed where no canonical contract exists;
- typed content parsing, semantic leak detection, serializers, renderers and
  repair validators remain specialized executors.

`CandidateExposureBundle` and AI semantic judges remain separate future work.

Other limitations:

- six artifact families have typed content contracts;
- legacy field semantics remain compatibility behavior rather than typed
  content contracts;
- generic indexing loses semantic type/provenance detail;
- preview and download remain instance/content-dependent;
- repair semantic acceptance remains outside the registry.

## 14. Verification scope

The dedicated registry suite covers:

- independent 23/23 inventory and type drift;
- prototype-safe canonical lookup;
- exact alias versus explicit normalization;
- recursive immutability and retained-input isolation;
- runtime enum, gating, alias, reason and path rejection;
- parent/child and wildcard conflict precedence;
- strict path grammar;
- declared versus effective classification;
- production-backed legacy projection characterization;
- evaluator/canonicalizer state-card separation;
- conditional preview/download and issue-owned repair metadata;
- absence of a narrow set of semantic decision-control keys.

The B2.2 integration characterization additionally fixes expected outputs for:

- candidate projection across typed, legacy, hidden and unknown artifacts;
- evaluator typed, state-card hybrid and generic field inventories;
- logical canonicalizer field inventories and state-card default cleanup;
- registry-gated issue-owned repair capability;
- preview/download strategy, download-first and filename behavior;
- established registry modalities plus legacy compatibility fallback.

Related existing suites remain authoritative for production behavior:

- `test:candidate-artifact-content-contract`;
- `test:candidate-artifact-policy`;
- `test:evaluator-integrity`;
- `test:work-pack-logical-evidence-canonicalizer`;
- `test:candidate-artifact-download`;
- `test:candidate-scenario-package-dto`.
