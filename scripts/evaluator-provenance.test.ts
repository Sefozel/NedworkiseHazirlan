import assert from "node:assert/strict";
import {
  BUSINESS_RULE_PROVENANCE_ISSUE_CODES,
  TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
  buildTrustedEvaluatorSourceLedgerIdentity,
  resolveCanonicalBusinessRuleProvenance,
  resolveCanonicalBusinessRulesProvenance,
  type EvaluatorBusinessRuleSourceType,
  type ProviderEvaluatorBusinessRule,
  type TrustedEvaluatorSourceLedger,
} from "../lib/evaluator-provenance";

const SOURCE_STATEMENTS = {
  "SRC-COMPANY-1":
    "Kritik durum alanları her iki ekranda da görünür olmalıdır.",
  "SRC-MANUAL-1":
    "Aday yalnız verilen candidate-visible materyale dayanmalıdır.",
  "SRC-DEFAULT-1":
    "Renk tek başına anlam taşıyan tek kanal olmamalıdır.",
} as const;

const TRUSTED_LEDGER: TrustedEvaluatorSourceLedger = [
  {
    id: "SRC-COMPANY-1",
    sourceType: "company_provided",
    sourcePath: "company.requirements.critical-status-visibility",
    statement: SOURCE_STATEMENTS["SRC-COMPANY-1"],
  },
  {
    id: "SRC-MANUAL-1",
    sourceType: "manual_override",
    sourcePath: "scenario.manualOverrides.candidate-evidence-boundary",
    statement: SOURCE_STATEMENTS["SRC-MANUAL-1"],
  },
  {
    id: "SRC-DEFAULT-1",
    sourceType: "deterministic_default",
    sourcePath: "evaluator.defaults.accessibility.non-color-channel",
    statement: SOURCE_STATEMENTS["SRC-DEFAULT-1"],
  },
];

function providerRule(input: {
  id: string;
  description: string;
  sourceType: EvaluatorBusinessRuleSourceType;
  sourceRefIds?: string[];
}): ProviderEvaluatorBusinessRule {
  return {
    id: input.id,
    description: input.description,
    sourceType: input.sourceType,
    sourceRefIds: input.sourceRefIds ?? [],
    value: true,
    unit: null,
    scope: "assessment",
    rationale: "Provider rationale is evaluator-only and never establishes provenance.",
    candidateVisible: false,
  };
}

function issueCodes(value: { issues: Array<{ code: string }> }) {
  return value.issues.map((issue) => issue.code);
}

function testLedgerIdentity() {
  const identity = buildTrustedEvaluatorSourceLedgerIdentity(TRUSTED_LEDGER);
  assert.match(
    identity,
    new RegExp(`^${TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION}:[a-f0-9]{64}$`)
  );
  assert.equal(
    identity,
    buildTrustedEvaluatorSourceLedgerIdentity([...TRUSTED_LEDGER].reverse()),
    "ledger identity must not depend on entry ordering"
  );
  assert.equal(
    identity,
    buildTrustedEvaluatorSourceLedgerIdentity(
      TRUSTED_LEDGER.map((entry) => ({
        ...entry,
        sourcePath: `  ${entry.sourcePath}  `,
        statement: `  ${entry.statement.replace(/ /g, "  ")}  `,
      }))
    ),
    "ledger identity must normalize Unicode-compatible whitespace"
  );
  const changedStatement = TRUSTED_LEDGER.map((entry) =>
    entry.id === "SRC-COMPANY-1"
      ? { ...entry, statement: `${entry.statement} Onaylıdır.` }
      : entry
  );
  assert.notEqual(
    identity,
    buildTrustedEvaluatorSourceLedgerIdentity(changedStatement),
    "trusted statement changes must change generation identity"
  );
}

function testExactFixtureProvenance() {
  const cases = [
    {
      id: "BR-COMPANY",
      sourceType: "company_provided" as const,
      sourceRefId: "SRC-COMPANY-1",
    },
    {
      id: "BR-MANUAL",
      sourceType: "manual_override" as const,
      sourceRefId: "SRC-MANUAL-1",
    },
    {
      id: "BR-DEFAULT",
      sourceType: "deterministic_default" as const,
      sourceRefId: "SRC-DEFAULT-1",
    },
  ];

  for (const fixture of cases) {
    const resolution = resolveCanonicalBusinessRuleProvenance(
      providerRule({
        id: fixture.id,
        description:
          SOURCE_STATEMENTS[
            fixture.sourceRefId as keyof typeof SOURCE_STATEMENTS
          ],
        sourceType: fixture.sourceType,
        sourceRefIds: [fixture.sourceRefId],
      }),
      TRUSTED_LEDGER
    );
    assert.equal(resolution.ok, true);
    assert.equal(resolution.canonicalRule.sourceType, fixture.sourceType);
    assert.deepEqual(resolution.canonicalRule.sourceRefIds, [
      fixture.sourceRefId,
    ]);
    assert.deepEqual(resolution.issues, []);
    assert.deepEqual(resolution.matchedSources, [
      {
        id: fixture.sourceRefId,
        sourceType: fixture.sourceType,
        sourcePath: TRUSTED_LEDGER.find(
          (entry) => entry.id === fixture.sourceRefId
        )?.sourcePath,
      },
    ]);
  }
}

function testProviderCannotElevate() {
  for (const providerSourceType of [
    "company_provided",
    "manual_override",
    "deterministic_default",
  ] as const) {
    const resolution = resolveCanonicalBusinessRuleProvenance(
      providerRule({
        id: `BR-NO-REF-${providerSourceType}`,
        description: "Provider-only rule without a trusted source.",
        sourceType: providerSourceType,
      }),
      TRUSTED_LEDGER
    );
    assert.equal(resolution.ok, true);
    assert.equal(resolution.canonicalRule.sourceType, "ai_proposed");
    assert.deepEqual(resolution.canonicalRule.sourceRefIds, []);
    assert.equal(resolution.demotedToAiProposed, true);
  }

  const ledgerOverridesProviderLabel = resolveCanonicalBusinessRuleProvenance(
    providerRule({
      id: "BR-LEDGER-AUTHORITY",
      description: SOURCE_STATEMENTS["SRC-COMPANY-1"],
      sourceType: "manual_override",
      sourceRefIds: ["SRC-COMPANY-1"],
    }),
    TRUSTED_LEDGER
  );
  assert.equal(ledgerOverridesProviderLabel.ok, true);
  assert.equal(
    ledgerOverridesProviderLabel.canonicalRule.sourceType,
    "company_provided"
  );
  assert.equal(ledgerOverridesProviderLabel.canonicalized, true);
}

function testInvalidUnknownAndUnrelatedReferences() {
  const unknown = resolveCanonicalBusinessRuleProvenance(
    providerRule({
      id: "BR-UNKNOWN",
      description: SOURCE_STATEMENTS["SRC-MANUAL-1"],
      sourceType: "manual_override",
      sourceRefIds: ["SRC-UNKNOWN-404"],
    }),
    TRUSTED_LEDGER
  );
  assert.equal(unknown.ok, false);
  assert.equal(unknown.canonicalRule.sourceType, "ai_proposed");
  assert.deepEqual(unknown.canonicalRule.sourceRefIds, []);
  assert.ok(
    issueCodes(unknown).includes("BUSINESS_RULE_SOURCE_REFERENCE_INVALID")
  );

  const unrelated = resolveCanonicalBusinessRuleProvenance(
    providerRule({
      id: "BR-UNRELATED",
      description:
        "Teslimat kayıtları günlük olarak arşivlenmeli ve dış sisteme gönderilmelidir.",
      sourceType: "company_provided",
      sourceRefIds: ["SRC-COMPANY-1"],
    }),
    TRUSTED_LEDGER
  );
  assert.equal(unrelated.ok, false);
  assert.equal(unrelated.canonicalRule.sourceType, "ai_proposed");
  assert.deepEqual(unrelated.canonicalRule.sourceRefIds, []);
  assert.ok(
    issueCodes(unrelated).includes(
      "BUSINESS_RULE_SOURCE_GROUNDING_UNSUPPORTED"
    )
  );
  assert.doesNotMatch(
    JSON.stringify(unrelated.issues),
    /Teslimat kayıtları|Kritik durum alanları/
  );
}

function testMixedReferencesAreAmbiguous() {
  const mixed = resolveCanonicalBusinessRuleProvenance(
    providerRule({
      id: "BR-MIXED",
      description: SOURCE_STATEMENTS["SRC-COMPANY-1"],
      sourceType: "company_provided",
      sourceRefIds: ["SRC-COMPANY-1", "SRC-MANUAL-1"],
    }),
    TRUSTED_LEDGER
  );
  assert.equal(mixed.ok, false);
  assert.equal(mixed.canonicalRule.sourceType, "ai_proposed");
  assert.deepEqual(mixed.canonicalRule.sourceRefIds, []);
  assert.ok(
    issueCodes(mixed).includes("BUSINESS_RULE_PROVENANCE_AMBIGUOUS")
  );
}

function testConservativeGroundingAndBulkMetrics() {
  const groundedDerivation = resolveCanonicalBusinessRuleProvenance(
    providerRule({
      id: "BR-CONTROLLED-DERIVATION",
      description:
        "Kritik durum alanları her iki ekranda görünür olmalıdır.",
      sourceType: "ai_proposed",
      sourceRefIds: ["SRC-COMPANY-1", "SRC-COMPANY-1"],
    }),
    TRUSTED_LEDGER
  );
  assert.equal(groundedDerivation.ok, true);
  assert.equal(
    groundedDerivation.canonicalRule.sourceType,
    "company_provided"
  );
  assert.deepEqual(groundedDerivation.canonicalRule.sourceRefIds, [
    "SRC-COMPANY-1",
  ]);

  const result = resolveCanonicalBusinessRulesProvenance(
    [
      providerRule({
        id: "BR-BULK-COMPANY",
        description: SOURCE_STATEMENTS["SRC-COMPANY-1"],
        sourceType: "ai_proposed",
        sourceRefIds: ["SRC-COMPANY-1"],
      }),
      providerRule({
        id: "BR-BULK-DEMOTED",
        description: "Untrusted provider default.",
        sourceType: "deterministic_default",
      }),
    ],
    TRUSTED_LEDGER
  );
  assert.equal(result.ok, true);
  assert.equal(result.canonicalizedCount, 2);
  assert.equal(result.demotedToAiProposedCount, 1);
  assert.deepEqual(
    result.rules.map((rule) => rule.sourceType),
    ["company_provided", "ai_proposed"]
  );
  assert.equal(
    result.trustedSourceLedgerIdentity,
    buildTrustedEvaluatorSourceLedgerIdentity(TRUSTED_LEDGER)
  );
}

function testDuplicateLedgerIdCannotEstablishTrust() {
  const duplicateLedger: TrustedEvaluatorSourceLedger = [
    ...TRUSTED_LEDGER,
    {
      id: "SRC-COMPANY-1",
      sourceType: "company_provided",
      sourcePath: "company.requirements.conflicting-copy",
      statement: SOURCE_STATEMENTS["SRC-COMPANY-1"],
    },
  ];
  const resolution = resolveCanonicalBusinessRuleProvenance(
    providerRule({
      id: "BR-DUPLICATE-LEDGER-ID",
      description: SOURCE_STATEMENTS["SRC-COMPANY-1"],
      sourceType: "company_provided",
      sourceRefIds: ["SRC-COMPANY-1"],
    }),
    duplicateLedger
  );
  assert.equal(resolution.ok, false);
  assert.equal(resolution.canonicalRule.sourceType, "ai_proposed");
  assert.ok(
    issueCodes(resolution).includes("BUSINESS_RULE_SOURCE_REFERENCE_INVALID")
  );
}

assert.deepEqual(BUSINESS_RULE_PROVENANCE_ISSUE_CODES, [
  "BUSINESS_RULE_SOURCE_REFERENCE_INVALID",
  "BUSINESS_RULE_PROVENANCE_AMBIGUOUS",
  "BUSINESS_RULE_SOURCE_GROUNDING_UNSUPPORTED",
]);
testLedgerIdentity();
testExactFixtureProvenance();
testProviderCannotElevate();
testInvalidUnknownAndUnrelatedReferences();
testMixedReferencesAreAmbiguous();
testConservativeGroundingAndBulkMetrics();
testDuplicateLedgerIdCannotEstablishTrust();

console.log("evaluator provenance tests passed");
