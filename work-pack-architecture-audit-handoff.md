# Work-pack Architecture Audit — New Chat Handoff

Saved: 2026-07-22, Europe/Istanbul

Repository: `/Users/sefaozel/Downloads/nedaHazir-main`

Source request: `/Users/sefaozel/.codex/attachments/7e4eb6f1-bee7-4354-808f-363fd5eed766/pasted-text.txt`

Audit mode: READ-ONLY. No source file, database, process, dependency, git state, test, typecheck, or build was changed or executed. The repository was already heavily dirty; those changes belong to the user and must be preserved.

## Recommended new-chat opening prompt

> Continue the Work-pack architecture work from the attached handoff. Treat every PROVEN finding and source anchor in the handoff as established unless the working tree has changed. The repository is `/Users/sefaozel/Downloads/nedaHazir-main` and is heavily dirty; preserve all existing changes. Before implementing anything, read the handoff completely and inspect current `git status`/relevant diffs. The approved order is: Phase 1 contract convergence first; no semantic judge or production scoring before Phase 1 acceptance criteria pass. Do not use DB data or run tests/build unless I explicitly authorize them in this new chat.

## Executive decision

- PROVEN: There is no single artifact-contract source of truth.
- PROVEN: A4 and A5 are cross-layer contract divergences, not isolated validation mistakes.
- PROVEN: `candidate-artifact-content-contract.ts` covers only `api_contract`, `logs`, `source_code`, and `data_table`; `state_cards` is an ad hoc fifth evidence family.
- PROVEN: Candidate policy, compiler mapping, generic evidence discovery, renderer, download serializer, and staging are parallel authorities.
- PROVEN: Candidate-safe projected content is overwritten in the logical-evidence preparation path with content compiled from the raw provider artifact.
- Recommendation: GO only for Phase 1 contract convergence. NO-GO for adding the AI Work-pack Semantic Judge or enabling automatic candidate scoring until Phase 1 acceptance criteria pass.
- Estimated reusable infrastructure: roughly 65–75% of mechanical validation, repair shell, hash/staging, DTO/visibility, and evaluator boundary. Semantic evaluation/scoring reuse is closer to 35–45%.

## Exact central defect

1. `projectCandidateWorkPack` creates a role-filtered candidate-safe projection.
   - `lib/candidate-artifact-policy.ts`, `projectCandidateWorkPack`, around line 1771.
2. `buildAiWorkPackCompiledCandidateProjection` indexes raw `output.artifacts` by ID.
3. For every already-projected artifact it calls `compileAiArtifact(source, ...)` using the raw source artifact.
4. It then spreads the compiled result over the projected artifact and explicitly assigns `content: compiled.content`.
   - `lib/scenario-work-pack-ai.ts`, `buildAiWorkPackCompiledCandidateProjection`, around line 1031.
5. `canonicalizeAiWorkPackLogicalEvidence` uses that compiled projection.
   - `lib/scenario-work-pack-ai.ts`, around line 1699.
6. Registered artifact families use the partial typed index. Unregistered families fall back to generic meaningful-key discovery.
   - `lib/work-pack-logical-evidence-canonicalizer.ts`, `collectGenericProjectedFieldIds` / `buildGenericProjectedFields`, around lines 126–190.
7. Generic choices become concrete if the string identifier is syntactically concrete, even when `semanticType` is null and `sourcePaths` is empty.
   - `lib/logical-evidence-identifier-contract.ts`, `buildConcreteLogicalEvidenceChoices`, around line 188.
8. `buildAiWorkPackRepairPatchContract` uses `logicalEvidenceCanonicalization.concreteChoices` without requiring non-null semantics or non-empty provenance paths.
   - `lib/scenario-work-pack-ai.ts`, around line 2459.

This means a field can be removed by candidate policy, reintroduced from raw content for evidence, offered to repair, and rejected again by final candidate validation.

## A5 `test_cases` root cause

Live case supplied by the user:

- Artifact: `A5`
- Raw type: `test_cases`
- Role: `supporting_context`
- Final issues: `candidateDescription`, `testCases.*.id`, `testCases.*.input`, `testCases.*.expected`
- Repair/evidence choices included `A5:expected`, `A5:input`, `A5:notes`, `A5:testCases`
- Some choices had `semanticType:null` and `sourcePaths:[]`
- User-provided final snapshot: original 8, resolved 4, remaining 4, PARTIAL, BLOCKED_UNSAFE. This runtime snapshot was not independently DB-verified because DB access was forbidden.

Exact policy chain:

- `test_cases`/`testing` uses `STRUCTURED_RAW_POLICY`.
- `testCases`, `testCases.*.id`, `.input`, and `.expected` are `raw_evidence`.
- `testCases.*.notes` is `neutral_context`.
- `supporting_context` permits only `observed_fact` and `neutral_context`.
- Sources:
  - `lib/candidate-artifact-policy.ts`, `STRUCTURED_RAW_POLICY`, around line 319.
  - Same file, `DEFAULT_ALLOWED_CLASSES`, around line 385.
  - Same file, `projectValue`, around line 1350.

Exact repair/evidence chain:

- `compileArtifactContent(test_cases)` emits `{kind:"test_case", requirements, testCases}` from raw content.
  - `lib/scenario-work-pack-ai.ts`, around line 9838.
- `test_cases` has no typed `CandidateArtifactContentContract`.
- Generic evidence discovery collects `testCases`, `input`, `expected`, and `notes`. It intentionally excludes transport key `id`.
- `buildConcreteLogicalEvidenceChoices` defaults missing metadata to null/empty.
- Repair allowlist accepts the resulting choice list.

Product/ontology decision:

- `test_cases` is structurally supported but semantically incomplete and task-dependent.
- It should not continue as the default generation identity.
- Split it into:
  - `repro_observation`: caseId, steps, environment, inputs, observedOutcome, timestamp/correlation; no diagnosis, recommendation, or expected ideal result.
  - `existing_test_case`: testId, input, expected, assertion, current result; candidate-visible only for explicit review/critique/validate-existing-test tasks.
- When the candidate is asked to design tests, a ready-made ideal `expected` value is an answer key and must be evaluator-only or absent.
- Preserve legacy `test_cases` through a deterministic read-time discriminator/alias.
- Initial migration does not require a DB migration because the payload is stored JSON; generation/schema/compiler/staging identity bumps are required.

## A4 `api_contract` root cause

Live case supplied by the user:

- Artifact: `A4`
- Raw type: `api_contract`
- Role: `supporting_context`
- Type contract lists method/path/query/request/success/error schemas as canonical and logical fields.
- Candidate policy removes query and schema fields.

Exact chain:

- API content contract canonical paths include:
  - method, path, query
  - requestSchema, successResponseSchema, errorResponseSchema
  - compiled nested request/success/error schema paths
- API field policy classifies method/path as `neutral_context`, but query and schema paths as `raw_evidence`.
- `supporting_context` rejects `raw_evidence`.
- Sources:
  - `lib/candidate-artifact-content-contract.ts`, API contract, around line 280.
  - `lib/candidate-artifact-policy.ts`, allowed classes, around line 385.
- Therefore the immediate trigger is assessment-role precedence, not a path-matching error and not an invalid API type.
- The deeper contract defect is that the content contract says the supporting role is compatible but does not define a role-specific canonical/projected field matrix.
- Repair contract views and logical evidence are not intersected with the actual role-projected fields.
- The raw-overwrite defect reintroduces API query/request/success/error content through `compileArtifactContent(api_contract)`.
  - `lib/scenario-work-pack-ai.ts`, API compiler branch, around line 9798.

Target rule: the registry must explicitly define candidate projection and evidence fields per assessment role. Type-canonical does not automatically mean candidate-visible for every role, but every consumer must use the same role-specific result.

## `candidateDescription` path finding

- Current policy issue path is exactly `candidateDescription` at artifact root.
- Current presentation repair matcher requires `issue.fieldPath === "candidateDescription"`.
- Current diagnostics target builder has an explicit special case:
  - candidateDescription → `artifacts[id].candidateDescription`
  - other fields → `artifacts[id].content.field`
- Sources:
  - `lib/scenario-work-pack-ai.ts`, `isCandidatePresentationTextRepairIssue`, around line 693.
  - Same file, `buildAiWorkPackCandidatePresentationTextRepairContract`, around line 710.
  - Same file, `repairIssueTarget`, around line 1984.
- No current source occurrence producing `content.candidateDescription` was found.
- Strong inference: the live path came from an older/generic formatter or older runtime bundle.
- Current Phase 1.2 matcher should not be bypassed by this because it consumes policy `fieldPath`, not the formatted diagnostics target.
- Open question: an old attempt could have been bypassed if its matcher parsed the old target string. Event/DB inspection was forbidden, so this cannot be established.

## Diagnostics count finding

- Issue fingerprint is not code-only. It contains:
  - issueCode, questionId, criterionId, expectedFindingId, artifactId, fieldId.
- Source: `lib/work-pack-repair-patch.ts`, `buildWorkPackRepairIssueFingerprint`, around line 1025.
- `buildDegradedWorkPackDiagnostics` computes original/resolved/remaining/introduced from distinct lists.
  - `lib/work-pack-diagnostics.ts`, around line 317.
- `listAiDebugPayloadEvents` merges in-memory and persisted events and sorts by createdAt.
  - `lib/ai-debug-payloads.ts`, around line 96.
- Multiple supplied filters are combined with OR, both in memory and SQL persistence lookup.
  - Same file, `matchesAiDebugFilters`, around line 787.
  - Same file, persisted query builder, around line 999.
- Company page queries by jobAnalysis plus optional suggestion/package and asks for the first latest diagnostics view.
  - `app/company/job-analysis/[id]/page.tsx`, around line 83.
  - `lib/work-pack-diagnostics.ts`, `extractLatestCompanyWorkPackDiagnosticsView`, around line 524.
- Route failure events carry count metadata but do not share a mandatory atomic Work-pack attempt ID with the generation event.
  - `lib/ai-debug-payloads.ts`, `recordScenarioPackageFailureDebugEvent`, around line 507.
- For the live HTTP request, `ScenarioWorkPackGenerationFailedError.diagnostics` is authoritative.
- After persistence there is no single authoritative attempt snapshot.
- Strong inference: 3/7 versus 4/4 is a different snapshot/attempt or stale event-selection problem, not code-only dedupe.
- Open question: whether the two supplied UI/event records really came from the same attempt cannot be verified without the forbidden event/DB read.

Target:

- Generate `workPackAttemptId` before initial provider generation.
- Put it on generation, repair, generation-failed, route-failed, staging, and UI snapshot events.
- Store one immutable final diagnostics snapshot per attempt.
- UI selects by exact attempt ID, not latest matching event.
- Add `DIAGNOSTICS_ATTEMPT_IDENTITY_MISMATCH` and `DIAGNOSTICS_TARGET_PATH_INVALID` internal errors.

## Current artifact registries

Raw provider enum in `lib/scenario-work-pack-ai.ts`, around line 317:

- screen_mock
- wireframe_cards
- flow_map
- state_cards
- component_audit
- accessibility_issue_cards
- decision_board
- data_table
- source_code
- api_contract
- database_schema
- ui_state_matrix
- test_cases
- logs
- configuration
- architecture_spec
- incident_timeline
- product_requirement
- analytics_definition
- experiment_dataset
- ai_ml_evaluation_dataset
- document
- other_supported_type

Public/compiled enum in `lib/scenario-work-pack.ts`, around line 81:

- screen_mock
- wireframe_cards
- flow_map
- state_cards
- component_audit
- accessibility_issue_cards
- decision_board
- data
- database
- code
- api
- observability
- infrastructure
- ui_ux
- testing
- architecture
- product_research
- security
- ai_ml
- device_system
- document

Raw→compiled mapping in `mapArtifactType`, `lib/scenario-work-pack-ai.ts`, around line 10072:

- data_table→data
- source_code→code
- api_contract→api
- database_schema→database
- ui_state_matrix→ui_ux
- test_cases→testing
- logs/incident_timeline→observability
- configuration→infrastructure
- architecture_spec→architecture
- product_requirement→product_research
- analytics_definition/experiment_dataset→data
- ai_ml_evaluation_dataset→ai_ml
- other_supported_type→document
- Visual/document identities otherwise map directly.
- No raw generation type maps to public `security` or `device_system`.

Subtype is not enumerable: it is a free non-empty string in `aiArtifactSchema`, around line 588.

## Typed contract coverage

`CANDIDATE_ARTIFACT_CONTENT_CONTRACT_REGISTRY` in `lib/candidate-artifact-content-contract.ts`, around line 617, contains only:

1. source_code/code
   - logical ID `code`
   - semantic type `current_source`
   - source path `code`
2. api_contract/api
   - method/path/query: `api_contract`
   - request/success/error schemas: `api_schema`
   - non-empty source paths
3. logs/observability
   - timestamp/level/message/correlationId
   - semantic type `observed_log_entry`
4. data_table/data
   - populated column IDs
   - semantic type `observed_table_cell`
   - source paths columns+rows

`state_cards` is special-cased in `buildCandidateArtifactLogicalEvidenceIndex` with semantic type `observed_state_card`, but is not a registry member.

All other artifact types can fall back to generic keys with no semantic provenance.

## Existing authority split

- Raw provider type/schema: `lib/scenario-work-pack-ai.ts`
- Public type/schema: `lib/scenario-work-pack.ts`
- Four-family content contract: `lib/candidate-artifact-content-contract.ts`
- Whole-type field policy: `lib/candidate-artifact-policy.ts`
- Role allowed class sets: same candidate policy file
- Raw→compiled mapping/compiler: `lib/scenario-work-pack-ai.ts`
- Logical canonicalization: `lib/work-pack-logical-evidence-canonicalizer.ts`
- Generic evaluator field index: `lib/evaluator-integrity.ts`
- Evidence budget/redundancy: `lib/candidate-evidence-plan.ts`, `lib/candidate-evidence-budget.ts`
- Question membership closure: `lib/question-evidence-closure.ts`
- Repair patch: `lib/work-pack-repair-patch.ts` plus orchestration in `scenario-work-pack-ai.ts`
- Renderer: `components/candidate/dynamic-scenario-application.tsx`
- Download serializer: `lib/candidate-artifact-download.ts`
- Staging/version/hash: `lib/scenario-package-staging.ts`
- Persistence: `lib/scenario-packages-db.ts`
- Candidate DTO/reprojection: `lib/candidate-scenario-package.ts`
- Visibility: `lib/scenario-package-visibility.ts`
- Diagnostics/UI: `lib/work-pack-diagnostics.ts`, `lib/ai-debug-payloads.ts`, company job-analysis page
- Candidate evaluator boundary: `lib/evaluator-execution-boundary.ts`
- Legacy deterministic draft scorer: `lib/evaluation/dynamic-draft-engine.ts`

## Mechanical versus semantic ownership decision

Keep deterministic/mechanical:

- JSON/schema parse
- Required fields and enum membership
- Exact ID uniqueness and cross-reference membership
- Artifact/field existence
- Candidate/evaluator visibility
- Type/role allowlists declared by the registry
- Hash/version/identity/staging
- Count/size/evidence budget
- Exact duplicate detection
- Placeholder/non-concrete logical ID detection
- Repair exact target/allowlist/hash/no-op/progress validation
- Renderer/download field-subset assertions

Move to AI Work-pack Semantic Judge:

- Candidate answer leakage
- Neutral context versus interpretation
- Artifact/task mismatch
- Semantic redundancy/unique contribution/supporting justification
- Rubric capability alignment
- Question specificity
- Duplicate meaning
- Real contradiction versus valid opposition
- Disqualifier polarity
- Semantic evidence sufficiency
- Expected-finding grounding in meaning
- Material relevance and candidate over-guidance/difficulty

Mixed checks must split into a mechanical precondition and semantic decision. Examples:

- Evidence ref exists: mechanical; ref truly supports criterion: semantic.
- Capability ID is allowed: mechanical; criterion truly measures it: semantic.
- Source ref exists: mechanical; rule is truly grounded in it: semantic.

Internal contract errors must not be blamed on model/candidate:

- Server repair allowlist offers a field final validator rejects.
- Evidence contains a field removed by role projection.
- Repairable evidence has null semantic type or empty source paths.
- Renderer/download reads non-projected fields.
- Compiler reintroduces removed fields.
- Diagnostics target path does not resolve.
- Same attempt has conflicting authoritative counts.

Recommended internal issue codes:

- ARTIFACT_CONTRACT_PROJECTION_DIVERGENCE
- ARTIFACT_CONTRACT_EVIDENCE_DIVERGENCE
- ARTIFACT_CONTRACT_REPAIR_ALLOWLIST_DIVERGENCE
- ARTIFACT_CONTRACT_RENDERER_DIVERGENCE
- ARTIFACT_CONTRACT_DOWNLOAD_DIVERGENCE
- ARTIFACT_CONTRACT_SEMANTIC_PROVENANCE_MISSING
- DIAGNOSTICS_TARGET_PATH_INVALID
- DIAGNOSTICS_ATTEMPT_IDENTITY_MISMATCH

Add final outcome `INTERNAL_CONTRACT_ERROR`. Add review-only outcome `DEGRADED_REVIEW`. Current outcomes are only VALID, REPAIRED, DEGRADED_UNREPAIRED, BLOCKED_UNSAFE, and UNRENDERABLE in `lib/work-pack-diagnostics.ts` around line 1.

## Complete current production flow and authorities

1. Approved evaluation plan
   - Input: AI/manual plan draft.
   - Output: approved plan plus canonical hash.
   - Owner: `lib/evaluation-framework/schema.ts` around line 128, `plan.ts` around line 429, `identity.ts` around line 12.
   - AI may draft; approval, parsing, and identity are deterministic.
2. Scenario suggestion selection
   - Owner: `app/api/scenario-suggestions/[id]/select/route.ts`, around line 54.
   - Calls `prepareReadyScenarioPackageForSuggestion`.
3. Work-pack input snapshot
   - Owner: `lib/scenario-packages-db.ts`, `buildScenarioDataPackInput`, around line 2305.
   - Carries durable approved plan hash, evaluation approach, selected suggestion snapshot, role/capability context.
4. Assessment blueprint/material/evidence budget
   - Owner: `lib/scenario-work-pack-ai.ts`, `generateScenarioDataPack`, around line 5197.
   - Uses `buildAssessmentBlueprint`, material profile/requirements, and candidate evidence budget.
   - This is deterministic inside the same orchestration; there is no independent AI Scenario Planner boundary.
5. Prompt construction
   - Owner: `buildAiWorkPackPrompt`, same file around line 12262.
   - Planner choice, artifact generation, questions, evaluator rubric, expected findings, and hidden signals are still combined in one provider contract.
6. AI initial response
   - Owner: `generateScenarioDataPack`; `requestWorkPack` provider callback.
   - Internal attempt limit is two: initial plus at most one shared repair.
7. Strict parse
   - Owner: `aiWorkPackOutputSchema` and its artifact/question schemas.
   - Raw type is enum; subtype is free string; all types share one mega-content object.
8. Primary content validation
   - Owner: `validateAiWorkPackPrimaryContent`, around line 1448.
   - Only state_cards currently has explicit canonical primary-content issue codes.
9. Evaluation approach material validation
   - Owner: `validateAiWorkPackEvaluationApproachMaterial`, around line 1501, consuming `lib/evaluation-approach-material-contract.ts`.
   - Current registry is partial and explicitly includes code_review.
10. Candidate artifact boundary
    - Owner: `validateAiWorkPackCandidateArtifactBoundary`, around line 1631, and `projectCandidateWorkPack`, candidate policy around line 1771.
    - Applies role resolution, review contract, field classes, content projection, presentation checks, and candidate-hidden semantic leak heuristics.
11. Logical evidence canonicalization
    - Owner: `canonicalizeAiWorkPackLogicalEvidence`, around line 1699, plus `lib/work-pack-logical-evidence-canonicalizer.ts`.
    - This stage contains the raw-overwrite defect through `buildAiWorkPackCompiledCandidateProjection`.
12. Question evidence closure
    - Owner: `lib/question-evidence-closure.ts`, canonicalization result around line 283.
    - Adds exact question artifact membership needed by rubric refs; does not judge semantic support.
13. Evidence budget/redundancy/solvability
    - Owner: `validateAiWorkPackCandidateEvidence`, around line 1748, and `lib/candidate-evidence-plan.ts`, plan construction around line 1604.
    - Mechanical counts and semantic overlap heuristics are mixed.
14. Evaluator integrity/provenance
    - Owner: `validateAiWorkPackEvaluatorIntegrity`, around line 1853; `lib/evaluator-integrity.ts`; `lib/evaluator-provenance.ts`.
    - Structural ref checks and semantic rubric heuristics are mixed.
15. Shared repair contract and request
    - Pointer contract: `buildAiWorkPackRepairPatchContract`, around line 2459.
    - Prompt: `buildAiWorkPackRepairPatchPrompt`, around line 2671.
    - Candidate presentation contract: around lines 693–762.
    - Artifact typed repair view works only for registered contract families.
16. Repair split/merge
    - Owner: generation loop around lines 5680–6359.
    - Splits pointer patch, issue-owned fragment, and presentation replacements.
    - Uses expected-original hashes for presentation and exact allowlists for pointer replacements.
17. Repair progress
    - Owner: `lib/work-pack-repair-patch.ts`, fingerprint around line 1025 and progress evaluator after it.
    - Full issue fingerprint, not code-only.
18. Final compile/validation/hash
    - Owner: `compileAiWorkPackOutput`, around line 7680.
    - Runs canonicalization, material validation, candidate boundary, closure, compiled candidate projection, evidence plan, evaluator integrity, and deterministic hashes.
19. Staging
    - Owner: `lib/scenario-package-staging.ts`.
    - Build/parse around lines 500–580; candidate contract version integrity around line 621; logical ID integrity around line 684; full prepared output integrity around line 876.
    - Verifies identity/version/hash/reference consistency, not a complete type-specific field contract.
20. ScenarioPackage persistence
    - Main selected-suggestion path: `lib/scenario-packages-db.ts`, around line 365.
    - Claims staging, selects suggestion, creates READY/PUBLISHED package, commits staging in one transaction.
    - A separate legacy/general prepare path exists around line 2008.
21. Candidate visibility/DTO
    - Visibility: `lib/scenario-package-visibility.ts`, around lines 22–51.
    - DTO: `lib/candidate-scenario-package.ts`, around line 175.
    - DTO resolves task class and re-runs `projectCandidateWorkPack`, creating another rule-reinterpretation boundary.
22. Candidate HTML/RSC/download
    - Renderer: `components/candidate/dynamic-scenario-application.tsx`, artifact card around line 1483 and visual/content readers around lines 1568–2855.
    - Download: `lib/candidate-artifact-download.ts`, type-specific switch around line 393.
23. Candidate response storage
    - UI submission builder around line 3881 in dynamic scenario application.
    - Route schema around line 118 and persistence around line 472 in `app/api/scenario-package-applications/route.ts`.
24. Candidate evaluation/scoring
    - Safe section boundary: `lib/evaluator-execution-boundary.ts`, around lines 117 and 318.
    - No production caller was found; test callers only.
    - Dynamic generic scoring is blocked in `lib/evaluation/draft-engine.ts`, around line 190, unless the test-only escape hatch is enabled.
    - Legacy scoring internals remain in `lib/evaluation/dynamic-draft-engine.ts`.

## Complete audited Work-pack issue-code disposition

The issue objects do not all carry one universal severity enum. “Current outcome” below describes orchestration behavior: most unresolved validation families receive the shared repair opportunity and then block; evaluator diagnostics may be shown as warnings/degraded preview but unresolved compile validation still prevents a valid package.

### Primary and material content

- `STATE_CARDS_CANONICAL_CONTENT_MISSING`
  - Current: primary-content validation, hard after repair.
  - Target: MECHANICAL_VALIDATION, error.
- `STATE_CARDS_MISROUTED_TO_STATES`
  - Current: primary-content validation.
  - Target: MECHANICAL_VALIDATION, error.
- `STATE_CARDS_ITEM_INVALID`
  - Current: primary-content validation.
  - Target: MECHANICAL_VALIDATION, error.
- `CODE_REVIEW_SOURCE_CODE_MISSING`
  - Target: mechanical required material.
- `CODE_REVIEW_SOURCE_CODE_UNREFERENCED`
  - Target: mechanical exact membership.
- `CODE_REVIEW_SOURCE_CODE_NOT_CURRENT_INPUT`
  - Target: mechanical role/material source rule.
- `CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL`
  - Target: MIXED. Minimum chars/lines remain mechanical; actual meaningfulness/relevance moves to semantic judge.
- `EVALUATION_APPROACH_MATERIAL_CONTRACT_UNAVAILABLE`
  - Target: INTERNAL_CONTRACT_INVARIANT → INTERNAL_CONTRACT_ERROR.

### Candidate artifact policy

- `ARTIFACT_ASSESSMENT_ROLE_INVALID`
  - Target: mechanical enum/type/task policy.
- `EXISTING_ARTIFACT_REVIEW_CONTRACT_UNSATISFIED`
  - Target: mixed; exact declared review contract mechanical, actual task review intent semantic.
- `CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED`
  - Target: split. Registry path/role disallow mechanical; meaning-based field classification semantic. If evidence/repair/server advertised it, emit internal divergence instead.
- `ARTIFACT_DECLARED_SAMPLE_DATA_MISSING`
  - Target: mixed; sample declaration/path mechanical, whether content is genuinely observed sample semantic.
- `CANDIDATE_ARTIFACT_PURPOSE_INVALID`
  - Target: semantic judge.
- `CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP`
  - Target: semantic judge; deterministic overlap only a prefilter.
- `CANDIDATE_ARTIFACT_ANSWER_LEAKAGE`
  - Target: semantic judge, high severity.
- `CANDIDATE_ARTIFACT_EMPTY_AFTER_PROJECTION`
  - Target: mechanical.
- `CANDIDATE_QUESTION_EVIDENCE_UNAVAILABLE_AFTER_PROJECTION`
  - Target: mechanical candidate solvability precondition.

### Candidate evidence plan

- `CANDIDATE_EVIDENCE_BUDGET_EXCEEDED`
- `CANDIDATE_EVIDENCE_ABSOLUTE_MAX_EXCEEDED`
- `CANDIDATE_EVIDENCE_MINIMUM_CORE_UNSATISFIED`
  - Target for all three: mechanical count/budget.
- `ARTIFACT_EXACT_DUPLICATE`
  - Target: mechanical exact identity/content duplication.
- `ARTIFACT_SEMANTIC_REDUNDANCY`
  - Target: semantic judge.
- `ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING`
  - Target: semantic judge.
- `ARTIFACT_SUPPORTING_EVIDENCE_NOT_JUSTIFIED`
  - Target: semantic judge.
- `REQUIRED_EVIDENCE_MODALITY_MISSING`
  - Target: mechanical when modality is planner/server authoritative.
- `QUESTION_CORE_EVIDENCE_UNAVAILABLE`
  - Target: mechanical membership/availability.
- `EVALUATOR_SUPPORTING_EVIDENCE_ONLY`
  - Target: mixed. Tier membership mechanical; actual semantic sufficiency judge-owned.

### Logical identifiers and repair

- `LOGICAL_EVIDENCE_IDENTIFIER_NOT_CONCRETE`
- `ARTIFACT_REFERENCED_FIELD_PLACEHOLDER`
- `EVALUATOR_EVIDENCE_PLACEHOLDER_ID`
- `EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID`
  - Target: mechanical identifier validation.
- `REPAIR_PATCH_REFERENCE_NOT_ALLOWED`
  - Target: mechanical provider patch validation. If the rejected value was server-issued, internal divergence.
- `REPAIR_PATCH_NO_PROGRESS`
- `EVALUATOR_REPAIR_NO_PROGRESS`
  - Target: mechanical repair progress/outcome.

### Evaluator integrity and closure

- `EVALUATOR_EVIDENCE_ARTIFACT_NOT_VISIBLE`
- `EVALUATOR_EVIDENCE_FIELD_NOT_FOUND`
  - Target: mechanical. If server evidence index offered the ref, internal divergence.
- `EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH`
  - Target: registry-derived mechanical type check.
- `EVALUATOR_EVIDENCE_NOT_REFERENCED_BY_QUESTION`
  - Target: mechanical exact question membership.
- `EVALUATOR_EXPECTED_FINDING_UNSUPPORTED`
  - Target: mixed; reference existence mechanical, meaningful grounding semantic.
- `EVALUATOR_RUBRIC_CAPABILITY_MISMATCH`
  - Target: mixed; allowed capability ID mechanical, true alignment semantic.
- `EVALUATOR_RUBRIC_NOT_QUESTION_SPECIFIC`
- `EVALUATOR_RUBRIC_DUPLICATE_SIGNAL`
- `EVALUATOR_RUBRIC_CONTRADICTION`
- `EVALUATOR_DISQUALIFIER_POLARITY_INVALID`
  - Target: semantic judge. UNCERTAIN routes to DEGRADED_REVIEW/human gate.
- `EVALUATOR_SECTION_RUBRIC_UNAVAILABLE`
- `EVALUATOR_RUBRIC_CRITERION_COUNT_INVALID`
- `EVALUATOR_RUBRIC_CRITERION_ID_DUPLICATE`
  - Target: mechanical schema/identity.

### Business rule provenance

- `BUSINESS_RULE_SOURCE_REFERENCE_INVALID`
  - Target: mechanical source existence.
- `BUSINESS_RULE_PROVENANCE_AMBIGUOUS`
  - Target: mixed.
- `BUSINESS_RULE_SOURCE_GROUNDING_UNSUPPORTED`
  - Target: semantic judge.

### Staging/wrapper outcomes

- `SCENARIO_PACKAGE_STAGING_INVALID`
  - Target: mechanical; when caused by server version/contract disagreement, INTERNAL_CONTRACT_ERROR.
- `SCENARIO_PACKAGE_STAGING_CONFLICT`
  - Target: infrastructure conflict/retry, not candidate or model fault.
- `ARTIFACT_PRIMARY_CONTENT_INVALID`
- `WORK_PACK_FINAL_RENDER_OR_SAFETY_INVALID`
- `WORK_PACK_UNRENDERABLE`
- `WORK_PACK_GENERATION_FAILED`
  - These remain wrapper/outcome codes. They must map from the underlying typed issue class and must not invent a semantic judgment.

## Scoring/evaluation finding

- Candidate section answers are built by `buildCandidateScenarioAnswerSubmissions` in `components/candidate/dynamic-scenario-application.tsx`, around line 3881.
- They are stored as `dynamicScenarioAnswersJson` by `app/api/scenario-package-applications/route.ts`, around line 472.
- `buildSectionScopedEvaluatorInput` in `lib/evaluator-execution-boundary.ts`, around line 117, validates:
  - evaluator v3/public pack v2 versions
  - case/candidate hashes
  - exact answer section
  - one rubric section
  - 1–4 criteria
  - candidate-visible artifact membership
  - resolvable evidence refs
- `executeSectionScopedEvaluation` exists around line 318, but only tests call it. There is no production caller.
- `createDraftEvaluationWithDebug` in `lib/evaluation/draft-engine.ts`, around line 190, throws `EVALUATOR_CONTRACT_UNAVAILABLE` for dynamic READY packages unless an explicit test-only legacy flag is true.
- Admin draft apply is blocked for dynamic packages in `components/admin/evaluation-form.tsx`, around line 163.
- Reevaluation skips with a HIGH warning in `lib/evaluation/application-reevaluation.ts`, around line 225.
- Therefore current production dynamic automatic scoring is fail-closed.
- The test-only legacy dynamic engine mixes semantic inference and math:
  - `buildDynamicContext`, around line 479
  - `scoreDynamicTechnicalScenario`, around line 510
  - package-level expectedStrongSignals/weakSignals
  - keyword matching in `signalMatches`, around line 4535
  - weighted score/caps in the same module
- It does not apply v3 question-specific rubric criteria.
- Immediate production risk of a wrong automatic score is currently limited because no production evaluator executes.
- Latent risk is high: if the section boundary is wired without a structured judgment contract and pure score engine, semantically contradictory rubric content can reach evaluation even though structural checks pass.

Target:

- AI Candidate Evaluator output enum:
  - STRONG
  - PARTIAL
  - WEAK
  - DISQUALIFYING
  - INSUFFICIENT_EVIDENCE
  - UNCERTAIN
- Deterministic Score Engine receives only judgments, weights, caps, disqualifiers, and normalization inputs.
- The score engine must never receive candidate prose or infer meaning.
- No automated score when Work-pack semantic integrity is not VALID/REPAIRED.
- Human review required for UNCERTAIN, high-impact disqualifier, low confidence, semantic repair failure, evaluator conflict, or invalid scoring contract.

## Target registry shape

Recommended owner: new neutral `lib/artifact-contract-registry.ts`.

`candidate-artifact-content-contract.ts` becomes a compatibility facade during migration.

Required shape:

```ts
type ArtifactContract<Raw, Compiled> = {
  type: ArtifactType;
  aliases: readonly string[];
  compiledType: PublicArtifactType;
  compatibilityAliases: readonly string[];

  allowedTaskClasses: readonly EvaluationTaskClass[];
  allowedAssessmentRoles: Readonly<
    Record<AssessmentRole, "allowed" | "forbidden" | "review_contract_required">
  >;

  generationSchema: ZodType<Raw>;
  compile(raw: Raw): Compiled;

  canonicalFields: readonly string[];
  mustBeEmptyFields: readonly string[];
  candidateProjectionFields:
    Readonly<Record<AssessmentRole, readonly string[]>>;
  evaluatorFields: readonly string[];

  logicalEvidenceFields: readonly {
    path: string;
    semanticType: ArtifactEvidenceSemanticType;
    sourcePaths: readonly [string, ...string[]];
  }[];

  repairableOperations: readonly {
    operation: RepairOperation;
    paths: readonly string[];
    expectedOriginalHashRequired: true;
  }[];

  renderer: ArtifactRendererDescriptor;
  downloadSerializer: ArtifactDownloadDescriptor;
  semanticReviewRequiredPaths: readonly string[];
};
```

Everything derived from it:

- OpenAI type-specific schemas
- Prompt contract
- Canonicalizer and must-empty enforcement
- Raw/compiled candidate projection
- Logical evidence index
- Repair choices
- Mechanical validator
- Renderer mapping
- Download serializer
- Compiler assertions
- Staging validation
- Self-consistency tests

No new manual field allowlists should be added to consumer files.

Hard invariants:

```text
generationFields ⊇ canonicalFields
candidateProjectionFields(role) ⊆ canonicalFields
evidenceFields(role) ⊆ candidateProjectionFields(role)
repairAllowedEvidenceFields(role) ⊆ evidenceFields(role)
rendererFields(role) ⊆ candidateProjectionFields(role)
downloadFields(role) ⊆ candidateProjectionFields(role)
repairable evidence ⇒ semanticType non-null
repairable evidence ⇒ sourcePaths non-empty
```

## Target pipeline

1. Approved evaluation plan
2. AI Scenario Blueprint: task class, question intent, deliverables, capabilities, modalities, difficulty, duration only
3. Server artifact type/role policy from registry
4. Type-specific AI artifact generation
5. Mechanical validation
6. Candidate-safe projection
7. Server evidence index
8. Immutable AI Work-pack Semantic Judge
9. One constrained repair if needed
10. Mechanical and semantic recheck
11. Company/admin review/approval
12. Candidate publication
13. AI Candidate Evaluator
14. Pure deterministic Score Engine
15. Human Review Gate when required

The semantic judge must never mutate the Work-pack. Repair operations are issue-owned, allowlisted, exact-target, expected-original-hash guarded, no-op checked, and fully post-validated.

Allowed repair operations:

- REPLACE_PRESENTATION_TEXT
- REPLACE_ARTIFACT_FIELD
- REGENERATE_ARTIFACT
- CHANGE_ARTIFACT_TYPE
- REMOVE_ARTIFACT_FROM_CANDIDATE_VIEW
- REPLACE_EVIDENCE_REF
- ADD_QUESTION_ARTIFACT_MEMBERSHIP
- REPLACE_CRITERION_CAPABILITY
- REWRITE_RUBRIC_BEHAVIOR_TEXT

Keep the model budget at initial generation plus at most one shared repair.

## Maximum five implementation phases

### Phase 1 — Contract convergence — large

Must solve before anything semantic:

- Single registry for all raw and public types
- Contract divergence detection
- Mechanical-validator boundary
- `INTERNAL_CONTRACT_ERROR`
- Raw-overwrite defect
- A4 and A5 exact contradictions
- Generic repairable evidence prohibition
- Atomic `workPackAttemptId`
- Registry-derived compiler/projection/evidence/repair/renderer/download/staging assertions

Compatibility:

- Read-time adapters for existing stored payloads
- No live backfill
- No required DB migration if attempt ID remains inside event JSON and UI groups in memory by ID
- All generation/staging identities must bump

Acceptance:

- A4 and A5 cross-layer fixtures pass
- No server-issued repair ref can fail final validator
- No repairable evidence has null semantics/empty source paths
- Every renderer/download path is projected
- Same attempt yields one immutable count snapshot

### Phase 2 — Test ontology — medium

- Add repro_observation/existing_test_case
- Keep legacy read-time discriminator
- Forbid legacy test_cases as new-generation default
- Enforce task-class-specific visibility
- Add typed compiler/renderer/download/evidence contracts
- No initial DB migration

### Phase 3 — Semantic judge shadow mode — large

- Structured immutable decisions
- Shadow-only telemetry first
- No publication/scoring behavior change initially
- Calibrate contradiction versus valid opposition and UNCERTAIN thresholds

### Phase 4 — Enforced judge and generalized constrained repair — medium/large

- Judge-owned typed repair operations
- DEGRADED_REVIEW and human gate
- Full mechanical+semantic recheck
- Never rewrite full Work-pack

### Phase 5 — Candidate evaluator/scoring split — large

- Production section-scoped evaluator
- Judgment enum and confidence
- Pure math scoring engine
- Idempotent evaluation identity
- Mandatory human-review conditions

## Required version bumps

Current relevant versions:

- scenario-work-pack-v2
- scenario-work-pack-evaluation-v3
- ai-scenario-work-pack-v11
- ai-scenario-work-pack-schema-v6
- ai-artifact-generator-v12
- ai-work-pack-validator-v1
- candidate-artifact-evidence-contract-v3
- candidate-artifact-policy-v2
- candidate-artifact-semantic-gate-v1
- logical-evidence-identifier-contract-v1
- work-pack-logical-evidence-canonicalizer-v1
- work-pack-repair-patch-v1
- evaluator-integrity-v1
- evaluator-execution-boundary-v1
- candidate-evidence-budget-v1
- candidate-evidence-redundancy-v1
- question-evidence-closure-v1
- scenario-package-prepared-output-v1
- scenario-package-generation-flight-v1

Phase 1 recommended bumps:

- new artifact-contract-registry-v1 or candidate evidence contract v4
- candidate policy v3
- logical identifier v2
- logical canonicalizer v2
- repair patch v2
- evaluator integrity v2
- AI prompt v12
- AI schema v7
- artifact generator/compiler v13
- validator v2
- staging payload v2
- generation-flight/diagnostics attempt version v2

Phase 2:

- Registry v2
- Prompt/schema/generator/compiler bumps
- scenario-work-pack v3 only if public stored shape changes

Phase 3:

- work-pack-semantic-judge-v1
- semantic-gate v2

Phase 4:

- repair operations v3
- diagnostics outcome schema v2

Phase 5:

- evaluator pack v4
- evaluator execution boundary v2
- candidate-evaluator-judgment-v1
- deterministic-score-engine-v1

## Required focused tests

New model-free tests:

1. `artifact-contract-registry-self-consistency.test.ts`
2. `artifact-contract-a4-supporting-api.test.ts`
3. `artifact-contract-a5-supporting-test-cases.test.ts`
4. `artifact-test-ontology.test.ts`
5. `candidate-presentation-diagnostics-path.test.ts`
6. `work-pack-attempt-diagnostics-atomicity.test.ts`
7. `artifact-renderer-download-contract.test.ts`
8. `work-pack-semantic-judge-contract.test.ts`
9. `candidate-evaluator-score-boundary.test.ts`

Each type/role contract test must assert:

- generation includes canonical
- projection subset of canonical
- evidence subset of projection
- repair subset of evidence
- repairable semantic type non-null
- repairable source paths non-empty
- renderer/download subset of projection
- compiler output validates compiled contract
- assessment role can remove canonical fields only through an explicit role matrix
- diagnostics targets resolve against real JSON shape
- one attempt has one authoritative issue count

Relevant existing suites to extend:

- scripts/candidate-artifact-content-contract.test.ts
- scripts/candidate-artifact-policy.test.ts
- scripts/work-pack-logical-evidence-canonicalizer.test.ts
- scripts/work-pack-repair-patch.test.ts
- scripts/candidate-artifact-shared-repair.test.ts
- scripts/candidate-evidence-repair-containment.test.ts
- scripts/candidate-presentation-repair.test.ts
- scripts/work-pack-partial-repair-progress.test.ts
- scripts/work-pack-phase-diagnostics.test.ts
- scripts/candidate-artifact-download.test.ts
- scripts/scenario-artifact-renderers.test.ts
- scripts/scenario-package-staging.test.ts
- scripts/evaluator-integrity.test.ts
- scripts/evaluator-execution-boundary.test.ts

The current tests have no A5 cross-layer contract fixture and no global renderer/download/repair/projection self-consistency suite.

## Phase 1 minimum likely production files

- New `lib/artifact-contract-registry.ts`
- `lib/scenario-work-pack-ai.ts`
- `lib/scenario-work-pack.ts`
- `lib/candidate-artifact-content-contract.ts`
- `lib/candidate-artifact-policy.ts`
- `lib/logical-evidence-identifier-contract.ts`
- `lib/work-pack-logical-evidence-canonicalizer.ts`
- `lib/evaluator-integrity.ts`
- `lib/work-pack-repair-patch.ts`
- `lib/candidate-artifact-download.ts`
- `components/candidate/dynamic-scenario-application.tsx`
- `lib/candidate-scenario-package.ts`
- `lib/scenario-package-staging.ts`
- `lib/work-pack-diagnostics.ts`
- `lib/ai-debug-payloads.ts`
- `app/api/scenario-suggestions/[id]/select/route.ts`
- `app/company/job-analysis/[id]/page.tsx`
- `package.json` only for new test registrations

## Do not change

- Do not weaken approved evaluation plan snapshot/hash precedence.
- Do not pass raw provider output directly to candidate DTO.
- Do not weaken candidate/evaluator hidden-material separation.
- Do not increase initial + one shared repair model budget.
- Do not restore full Work-pack rewrite repair.
- Do not remove existing hashes, staging claim/commit, or single-flight guards.
- Do not let the semantic judge mutate the Work-pack.
- Do not preserve null-semantic/empty-source repair choices as a compatibility fallback.
- Do not “fix” test_cases through rename only; task semantics and field ontology must split.
- Do not perform live backfill or broad DB migration in Phase 1.
- Do not make the semantic judge a publication/scoring authority before registry self-consistency passes.
- Do not reopen the legacy dynamic scorer as a production fallback.
- Do not clean, stash, reset, checkout, or broadly format the existing dirty worktree.

## Mandatory questions — final answers

1. A5 input/expected are forbidden because `STRUCTURED_RAW_POLICY` classifies them as raw evidence and supporting context allows only observed facts/neutral context.
2. Repair gets them from raw artifact recompilation plus generic key-based evidence discovery.
3. Candidate policy and repair/evidence use different registries/fallbacks.
4. A4 query/schemas are type-valid but classified raw evidence; supporting context rejects that class.
5. Current code does not put candidateDescription under content; the live path points to an older generic formatter/runtime.
6. Current Phase 1.2 matcher is not bypassed because it reads policy fieldPath directly. Historical bypass remains unverified.
7. test_cases must be task-dependent and split into repro_observation/existing_test_case.
8. Leakage, purpose, semantic redundancy/sufficiency, rubric alignment/contradiction/polarity, and semantic grounding move to AI judge.
9. Server-layer divergence and diagnostics path/attempt mismatch become INTERNAL_CONTRACT_ERROR.
10. Production dynamic auto-score currently fails closed. The test-only generic engine can score without understanding v3 rubric contradiction; latent production risk is high if wired incorrectly.
11. Most mechanical/persistence infrastructure can be preserved; semantic/scoring layers need separation.
12. Phase 1 minimum files are listed above; it cannot be a one-file validator patch.

## Final recommendation

Proceed only with Phase 1 contract convergence. Definition of done:

- Every raw/public artifact type is registered.
- Raw and compiled projection are derived from the same registry.
- Evidence is derived only from actual role-projected candidate fields.
- Repair choices require typed semantics and provenance.
- A4/A5 are green across generation→projection→evidence→repair→compile→staging→renderer/download.
- Any layer disagreement is `INTERNAL_CONTRACT_ERROR`.
- Every attempt has a single atomic diagnostics identity and snapshot.

After that, introduce the semantic judge in shadow mode; after calibration, enforce it and constrained operations; only then wire the candidate evaluator and pure deterministic score engine.
