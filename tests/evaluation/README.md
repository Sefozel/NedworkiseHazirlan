# NEDA Evaluation Regression Harness

This harness validates the current NEDA evaluation engine by generating fresh
draft evaluations from raw fixture inputs.

It must not validate stored evaluation snapshots.

## Run

```bash
npm run test:neda
```

Each run writes a JSON result under `tests/evaluation/runs/` using this file
name format:

```text
YYYY-MM-DDTHH-mm-ss-neda-regression.json
```

The run file is written even when assertions fail and the command exits with a
non-zero status.

## Fresh Evaluation Contract

Each fixture follows this flow:

```text
raw fixture input
→ runFreshDraftEvaluation(...)
→ current deterministic rubric engine
→ fresh evaluation result
→ expectation assertions
```

The runner uses pure in-memory evaluation mode:

- no seeded database rows
- no existing candidate/admin evaluation JSON
- no persisted draft result
- no OpenAI calls
- no GitHub API or external network calls
- no browser automation

If a test reads an old candidate evaluation row or old admin report JSON, it is
not a valid regression test.

## Score Drift Report

Each run also compares the freshly generated results with a baseline run and
writes a score drift report into the same run JSON.

Default baseline selection:

- use the latest previous run with `status: "passed"`
- never use the current run as its own baseline
- if no previous passed run exists, drift risk is `UNKNOWN` and the regression
  command still passes or fails only according to fixture assertions

You can compare against a specific run id with:

```bash
NEDA_BASELINE_RUN_ID=<runId> npm run test:neda
```

The drift report includes:

- `scoreDriftSummary`
- `fixtureDrifts`
- `markdownSummary`
- `chatGptCopySummary`

Drift risk is informational by default. It does not replace fixture pass/fail
assertions and it does not update stored candidate evaluations. Stored candidate
scores remain separate from fresh regression results.

## Application Re-evaluation Dry Run

Admin test center can also run a real application impact dry-run from
`Admin → NEDA Testleri`.

This dry-run:

- reads DB applications that already have stored evaluations
- generates fresh evaluations with the current deterministic evaluator
- compares stored vs fresh scores
- writes a JSON result under `tests/evaluation/application-runs/`
- does not update stored candidate evaluations
- skips archived, excluded, and test applications by default
- emits compatibility warnings when a score change may be caused by module,
  form, scenario, rubric, or component-data differences

Stored evaluations are updated only after an admin selects application rows and
uses `Seçili değişiklikleri uygula`. Apply writes an audit JSON file in the same
directory with the previous stored evaluation snapshot and the selected fresh
evaluation payload.

Compatibility warnings affect re-evaluation safety:

- `LEGACY_APPLICATION_FORMAT_MISMATCH`
- `MODULE_ADDED_AFTER_APPLICATION`
- `MODULE_REQUIRED_BUT_CANDIDATE_HAS_NO_ANSWERS`
- `SCENARIO_PACKAGE_MISMATCH`
- `RUBRIC_VERSION_CHANGED`
- `COMPONENT_DATA_MISSING`
- `MODULE_WEIGHT_CHANGED`
- `ANSWER_QUALITY_GATE_CHANGED`

Rows with compatibility warnings are not selected by the safe LOW-risk bulk
selection. Apply requires explicit confirmation for high-risk or
`do_not_update_without_review` rows.

Admin can soft-archive applications from the impact table. Archiving sets
`archivedAt`, `status=ARCHIVED`, and `excludedFromReevaluation=true`; it does
not hard-delete the row or its evaluation history.

## Files

- `fixtures/*.input.json` contains raw candidate/application/scenario input.
- `expectations/*.expectation.json` contains score ranges and behavior contracts.
- `run-neda-evaluation-regression.ts` runs the fixtures.
- `score-drift.ts` compares fresh run outputs against a baseline run.
- `assertion-utils.ts` contains reusable assertion helpers and stale-output
  guards.
- `runs/*.json` contains saved fresh-evaluation run results for admin/debug
  inspection.
- `application-runs/*.json` contains real application re-evaluation dry-run and
  apply audit outputs.

## Fixture Rules

Input fixtures must not contain final evaluation output fields such as:

- `evaluation`
- `overallFit`
- `segment`
- `scoreBreakdown`
- `detectedSignals`
- `weightedCalculation`
- saved report output

The runner fails if those keys appear in input fixtures.

## Adding A Fixture

1. Add `fixtures/<id>.input.json` with raw application data.
2. Add `expectations/<id>.expectation.json` with expected score ranges and
   behavioral assertions.
3. Add the id to `FIXTURE_IDS` in `run-neda-evaluation-regression.ts`.
4. Run `npm run test:neda`.

Score ranges are intentional. The evaluator is deterministic, but ranges make
the harness useful for calibration-safe improvements while still catching large
regressions such as weak candidates being over-scored or role-specific question
templates leaking across scenario families.

## Role-Family Archetypes

For each important role family, prefer weak / medium / strong junior archetypes:

- `weak_*` catches over-scoring of shallow answers.
- `medium_*` protects realistic junior C-band behavior.
- `strong_*` ensures plausible strong juniors can reach the expected boundary
  without requiring senior-perfect answers.

Exact scores are avoided because small deterministic rubric improvements should
not require rewriting every fixture. Use ranges tight enough to catch regressions
and wide enough to allow safe copy/report improvements.

## Role Leakage Checks

Expectations can include:

- `requiredPhrases`: every pattern must appear somewhere in fresh evaluation text.
- `requiredPhraseAtLeast`: at least N patterns must appear.
- `forbiddenPhrases`: patterns that must not appear, optionally scoped to
  locations such as `evaluation.interviewQuestions`,
  `evaluation.miniVerificationQuestions`, or `debug.weakSignalsDetected`.

Use these to catch leaks such as Data/Analytics funnel questions appearing in
Frontend/Backend/Full-stack fixtures, or Senior metric-reporting language
appearing in junior engineering scenarios.

## Admin Viewer

Saved runs can be inspected locally from the admin panel:

```text
Admin → NEDA Testleri
```

The viewer lists saved runs newest first, shows fixture-level pass/fail details,
and includes copy actions:

- `Tüm sonucu kopyala`
- `Sadece hataları kopyala`
- `Fixture JSON kopyala`
- `GPT özetini kopyala`
- `GPT için aday etki raporunu kopyala`

Use the GPT summary copy output when discussing score drift. It includes a short
markdown summary and compact JSON with changed/new/removed or medium/high-risk
fixture drift details, without full fixture debug payloads.

Use the candidate impact copy output when discussing how a scoring/evaluator
change would affect real stored applications before approving any DB update.
