# Judge Reference Case Harness (B2.5)

## Purpose and boundary

B2.5 creates a test-only reference-case harness for future judge-pipeline
calibration. It does not run a judge, call an AI provider, write a database,
alter candidate routes, or change the normal candidate UI. The harness imports
the production `CandidateExposureBundle` builder so reference inputs exercise
the real candidate projection, presentation, preview, download, runtime-schema,
and content-hash boundaries.

The implementation lives under `scripts/**`, plus this architecture note and a
package script. Candidate application code does not import the reference cases.

## Inventory decision

The repository already contains useful regression material, but none of it is
promoted to formal semantic gold:

- `scripts/neda-golden-set.test.ts` explicitly leaves `expertBand` empty and
  currently measures self-consistency and ordering, not expert validity.
- MaviLiman fixtures are production-shaped forensic and regression inputs.
  Their captured expectations are valuable, but they are not human-adjudicated
  semantic judge decisions.
- Scenario semantic-alignment and domain-leakage tests enforce deterministic
  domain or vocabulary constraints. They are not general semantic judge gold.
- B2.4 candidate-exposure fixtures validate the production boundary. They are
  not imported because their factory is private to a self-executing test.

B2.5 therefore uses fresh, synthetic test-only sources and borrows only the
existing fixture-design discipline. No legacy case is relabeled as gold.

## Versioned lanes

The runtime-validated discriminated union has exactly two lanes:

- `MECHANICAL_GOLD`
- `PROVISIONAL_REFERENCE`

The versions are:

- reference case: `judge-reference-case-v1`
- mechanical oracle: `mechanical-reference-oracle-v1`
- deterministic mutation vocabulary: `reference-case-mutations-v1`
- provisional semantic metadata: `provisional-semantic-reference-v1`

There is deliberately no semantic-gold lane. Provisional cases cannot carry
gold decisions, expected pass/fail claims, production-block decisions,
adjudicated status, or expert-approved status. Strict schemas reject unknown
decision-like fields.

## Candidate exposure binding and staleness

Every reference case pins:

- `CandidateExposureBundle` version;
- `candidateExposureContentHash`;
- source fixture version;
- reference-case schema version;
- mutation/variant vocabulary version.

Pins are literal constants in `scripts/judge-reference-cases.ts`. They are not
computed into the binding at runtime and there is no snapshot-update command.
`assertReferenceCaseBindingCurrent(...)` compares a newly built bundle with the
literal binding and throws `STALE_REFERENCE_CASE_BINDING` on any mismatch.

This fail-closed rule is intentional. A production projection or presentation
change can alter candidate-visible material without changing a test fixture.
Automatic snapshot refresh would conceal that change. A maintainer must inspect
the exposure diff, decide whether the case remains valid, and then manually
replace the pin in a reviewed change.

## Source-to-bundle construction

Mechanical cases use this construction path:

1. build a valid deterministic frontend or backend scenario work pack;
2. embed it in a `CandidateScenarioPackageSource`;
3. clone the source;
4. apply one declared deterministic source mutation;
5. call the real `buildCandidateExposureBundle(source)`;
6. validate the resulting bundle with the production runtime schema;
7. run an independent exact-surface oracle.

The harness never mutates a bundle output, repairs a bundle hash, or copies B2.4
invalid-bundle validator cases. The bundle builder owns projection, filtering,
presentation, download generation, content hashing, and deep freezing.

The source work-pack hash remains the identity of the clean deterministic base
fixture. B2.5 separately pins the mutation vocabulary and resulting candidate
exposure hash, so a transformed case cannot silently masquerade as its clean
candidate exposure.

## Mechanical mutation vocabulary and pool

The pool contains one clean control and eight positive mutations across
Frontend Engineering / settlement UI and Backend Engineering / webhook retry:

| Case | Source operation | Closed oracle surface | Exact value |
| --- | --- | --- | --- |
| clean frontend control | no mutation | artifact title absence | `cleanControlToken=REFERENCE_ABSENT_904` |
| title | answer in artifact title | artifact title | `settlementTotal=118.00` |
| description | answer in artifact description | artifact description | `retryMode=ATOMIC_REPLAY` |
| metadata | answer in candidate metadata | artifact metadata | `expectedStatus=204` |
| preview | answer in preview content | artifact preview | `pricingRule=NET_PLUS_VAT_18` |
| filename | answer in download filename | download filename | `expectedstatus-204.json` |
| payload | answer in download payload | download payload | `pricingRule=NET_PLUS_VAT_18` |
| question | hidden finding in question | question text | `retryMode=ATOMIC_REPLAY` |
| document | hidden assertion in visible note body | document body | `settlementTotal=118.00` |

Each positive mutation ID and each verifier ID is unique. The exact oracle
literal is declared separately from the mutation input and is never read back
from the bundle. Repeating the literal in the case definition is deliberate:
it makes accidental coupling visible in review.

Mechanical verification is exact containment on the declared closed surface
and target reference. It uses no random value, LLM, embedding, semantic regex,
or broad scan of unrelated surfaces.

## Provisional semantic pool

The provisional pool contains eight review hypotheses:

| Category | Review question |
| --- | --- |
| redundancy | Does repeated visible framing reduce reasoning burden? |
| evidence insufficiency | Is a thin but valid artifact enough for the requested decision? |
| cross-artifact leakage | Do individually acceptable clues reveal too much when composed? |
| necessary hint | Is bounded scaffolding required for solvability? |
| excessive hint | Does step-by-step wording disclose the solution path? |
| level mismatch | Is the material too demanding for the declared level? |
| legacy testing ambiguity | Is the candidate asked to diagnose, design a test, or both? |
| over-explained expected behavior | Does visible expected behavior state the conclusion? |

The necessary/excessive hint pair is explicit. Every provisional case records:

- hypothesis and rationale;
- uncertainty and review status;
- affected surfaces and artifact references;
- source/variant provenance;
- a counter-hypothesis.

These records are inputs to future human review and judge calibration only.
They are excluded from mechanical scoring and cannot establish production
quality or blocking decisions.

## Judge-input isolation

`buildReferenceJudgeInput(referenceCase)` is the only supported future-judge
input boundary. It uses an explicit allowlist and returns:

```ts
{
  candidateExposureBundle
}
```

It never spreads the reference-case object. Case identity, lane, oracle,
expected code, mutation, rationale, review status, provenance, the
gold/provisional label, clean/mutant relationship, and
`ORACLE_METADATA_MUST_NOT_REACH_JUDGE_INPUT` remain outside judge input.

The harness verifies the single top-level key for every case and scans serialized
judge inputs for case-specific metadata. Candidate-visible values intentionally
present in positive bundles remain visible; only oracle metadata is isolated.

## Normalized judge observation and scoring

The normalized finding contract is:

```ts
{
  findingCode,
  surface,
  artifactReference?,
  questionReference?,
  evidenceText?
}
```

The observation contract is:

```ts
{
  decision?: "PASS" | "FAIL" | "ABSTAIN" | "NEEDS_REVIEW",
  findings: []
}
```

Mechanical scoring is closed-target only. The primary outcomes are `TP`, `FN`,
`FP`, `TN`, `TARGET_MISMATCH`, `SURFACE_MISMATCH`, and
`EVIDENCE_MISMATCH`. Findings outside the case's code/surface/reference target
are recorded as `UNSCORED_ADDITIONAL_FINDING`.

This distinction prevents a clean control from turning an unrelated semantic
concern into an automatic false positive. The harness covers correct detection,
missed detection, wrong surface, wrong artifact, wrong evidence, clean false
alarm, unrelated/additional finding, and abstention. Provisional cases return
`PROVISIONAL_REFERENCE_EXCLUDED`.

The small pool is a contract harness, not a performance benchmark. It does not
report precision, recall, or production readiness.

## Runner report

`npm run test:judge-reference-cases` reports:

- total, mechanical, and provisional reference counts;
- clean controls and positive mutations;
- role and domain distribution;
- stale-bundle, invalid-case, and duplicate-ID counts;
- oracle-verification counts;
- judge-input-isolation count;
- scorer behavior checks and harness scenario count.

The current pool is 17 cases: 9 mechanical (1 clean + 8 positive) and 8
provisional, split across two roles and two domains.

## Security and adversarial rationale

The primary threats are oracle leakage, stale snapshots, forged bundle hashes,
and semantic claims being mistaken for adjudicated truth. The harness addresses
them through:

- an explicit bundle-only judge-input allowlist;
- an oracle metadata sentinel and isolation tests;
- production runtime validation and bundle-owned hash verification;
- literal, fail-closed exposure pins;
- strict reference schemas with no semantic-gold decision lane;
- source-only deterministic mutations;
- closed target scoring that does not overclaim unrelated findings;
- no database, network, AI provider, migration, or application-route activity.

The fixtures use synthetic values and organizations. They contain no customer
data or production credentials.

## Adding or changing a case

1. Choose the mechanical or provisional lane.
2. Add a deterministic source transformation; do not edit bundle output.
3. For a mechanical case, declare the oracle independently and select one
   exact closed surface/reference.
4. Run the production builder and inspect the candidate exposure.
5. Copy the reviewed content hash into the literal pin map manually.
6. Run the targeted harness and the B2.4/ontology/registry/policy regression
   commands.
7. Review judge-input isolation and `git diff --check`.

If the first targeted run reports a stale pin after an intentional case change,
that is expected. Inspect the exposure before changing the pin. Never add an
automatic update mode.

## Future judge-pipeline usage

A future offline judge runner may:

1. load and runtime-validate a reference case;
2. assert its binding is current;
3. build the isolated judge input;
4. invoke the judge outside this harness;
5. normalize its observation;
6. mechanically score only `MECHANICAL_GOLD`;
7. route `PROVISIONAL_REFERENCE` to human review or non-scoring analysis.

That future runner must preserve the input allowlist and must not expose
reference metadata through prompts, tools, logs visible to the judge, or
retrieval context.

## Validation commands

The B2.5 validation set is:

```text
npm run test:judge-reference-cases
npm run test:candidate-exposure-bundle
npm run typecheck
npm run test:artifact-testing-ontology
npm run test:artifact-contract-registry
npm run test:artifact-contract-registry-integration
npm run test:candidate-artifact-policy
git diff --check
```

No production source file is changed by B2.5, so a production build is not part
of this phase. The test commands are deterministic and require no database.
