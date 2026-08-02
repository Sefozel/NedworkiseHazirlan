import assert from "node:assert/strict";
import { buildEvidenceCatalog } from "../lib/job-intelligence/evidence-catalog";
import { validateDeterministicFacts } from "../lib/job-intelligence/deterministic-facts";
import { verifyEvidenceItems } from "../lib/job-intelligence/evidence-verifier";
import { buildValidationReport } from "../lib/job-intelligence/validation";

function main() {
  testEvidenceCatalog();
  testQuoteVerifier();
  testDeterministicFacts();
  testCompanyNameExtractor();
  testCompanyNameComparator();
  testValidationReport();
  console.log("job-intelligence-validation.test.ts PASS");
}

function testEvidenceCatalog() {
  const text = "Title: AI Engineer I\r\n\r\nRequired:\r\n- 1–3 years\r\n- Next.js and NestJS\r\n";
  const a = buildEvidenceCatalog(text);
  const b = buildEvidenceCatalog(text.replace(/\r\n/g, "\n"));
  assert.equal(a.sourceHash, b.sourceHash);
  assert.equal(a.spans[0].id, "S0001");
  assert.ok(a.spans.some((span) => span.sourceType === "bullet"));
  assert.ok(a.spans.some((span) => span.rawText.includes("Next.js and NestJS")));
  assert.ok(a.spans.every((span) => span.endOffset >= span.startOffset));
}

function testQuoteVerifier() {
  const catalog = buildEvidenceCatalog(
    [
      "Title: AI Engineer I",
      "",
      "Required:",
      "- 1–3 years of professional experience",
      "- Familiar with “Engineer I” expectations",
      "- Next.js and NestJS, C# and C++",
      "",
      "Responsibilities:",
      "- Debug edge cases",
      "- Debug edge cases"
    ].join("\n")
  );
  const output = {
    fields: [
      ev("S0001", "Title: AI Engineer I"),
      ev("S0004", "Familiar with \"Engineer I\" expectations"),
      ev("S0003", "Title: AI Engineer I"),
      ev("S9999", "Debug edge cases"),
      ev("S0003", ""),
      ev("S0003", "1-3 years of professional experience"),
      ev("S0005", "Next.js and NestJS, C# and C++"),
      ev("S0003", "1–3 ... professional experience"),
      ev("S0003", "engineers early in their AI careers"),
    ],
  };
  const { evidenceItems } = verifyEvidenceItems(output, catalog);
  assert.equal(evidenceItems[0].matchStatus, "exact_match");
  assert.equal(evidenceItems[1].matchStatus, "normalized_match");
  assert.equal(evidenceItems[2].matchStatus, "wrong_span_exact_match");
  assert.equal(evidenceItems[3].matchStatus, "invalid_span_id");
  assert.equal(evidenceItems[4].matchStatus, "empty_quote");
  assert.equal(evidenceItems[5].matchStatus, "normalized_match");
  assert.equal(evidenceItems[6].matchStatus, "exact_match");
  assert.equal(evidenceItems[7].violationCategory, "ellipsis_inserted");
  assert.equal(evidenceItems[8].isVerified, false);
}

function testDeterministicFacts() {
  const text = [
    "About Sezzle:",
    "Title: AI Engineer I",
    "#full-time",
    "Required: 1–3 years of professional experience with JavaScript, Next.js, NestJS, MSSQL, Claude and cloud APIs.",
    "Remote work is not stated."
  ].join("\n");
  const catalog = buildEvidenceCatalog(text);
  const report = validateDeterministicFacts(
    {
      roleFrame: {
        explicitTitle: { value: "AI Engineer I" },
        seniority: { suggestedBand: "junior_plus" },
      },
      company: { postingCompanyName: { value: "Sezzle" } },
      employment: { jobType: { value: "full-time" }, workModel: { value: null }, location: { value: null } },
      skills: {
        core: [
          { displayLabel: "JavaScript" },
          { displayLabel: "Java" },
          { displayLabel: "Next.js" },
          { displayLabel: "NestJS" },
          { displayLabel: "MSSQL" },
          { displayLabel: "PostgreSQL" },
          { displayLabel: "Claude" },
          { displayLabel: "Cloud" },
        ],
      },
    },
    catalog
  );
  assert.equal(report.experience.status, "agree");
  assert.equal(report.explicitTitleMarkers.status, "agree");
  assert.equal(report.companyName.status, "agree");
  assert.equal(report.employmentType.status, "agree");
  const tech = new Map(report.technologies.map((item) => [item.technology, item.status]));
  assert.equal(tech.get("JavaScript"), "agree");
  assert.equal(tech.get("Java"), "not_found");
  assert.equal(tech.get("Next.js"), "agree");
  assert.equal(tech.get("NestJS"), "agree");
  assert.equal(tech.get("MSSQL"), "agree");
  assert.equal(tech.get("PostgreSQL"), "not_found");
  assert.equal(tech.get("Claude"), "agree");
}

function testCompanyNameExtractor() {
  const positives = [
    ["NEDA Smoke Labs is hiring a Mid Backend Developer.", "NEDA Smoke Labs"],
    ["Acme is hiring a Backend Developer.", "Acme"],
    ["Company: NEDA Smoke Labs", "NEDA Smoke Labs"],
    ["At NEDA Smoke Labs, we build an order-processing platform.", "NEDA Smoke Labs"],
    ["Join NEDA Smoke Labs as a Mid Backend Developer.", "NEDA Smoke Labs"],
    ["About NEDA Smoke Labs", "NEDA Smoke Labs"],
    ["About Sezzle:", "Sezzle"],
    ["NEDA Smoke Labs are hiring backend developers.", "NEDA Smoke Labs"],
    ["Company: NEDA Smoke Labs. We build an order-processing platform.", "NEDA Smoke Labs"],
  ] as const;
  for (const [source, expected] of positives) {
    assert.equal(
      extractCompanyNameForTest(source),
      expected,
      `expected bounded company name from ${JSON.stringify(source)}`
    );
  }

  const negatives = [
    "We are hiring a Mid Backend Developer.",
    "Our team is hiring a Mid Backend Developer.",
    "The company is hiring a Mid Backend Developer.",
    "This role is hiring a Mid Backend Developer.",
    "We are building an order-processing platform.",
    "Join us as a Mid Backend Developer.",
    "A rapidly growing technology company is hiring a developer.",
    "This long descriptive sentence contains many unrelated words before it is hiring a developer.",
    "",
    "   ",
    "is hiring",
    "Company:",
    "Company: https://example.com",
    "Company: careers@example.com",
    "Company: !!!",
  ] as const;
  for (const source of negatives) {
    assert.equal(
      extractCompanyNameForTest(source),
      null,
      `expected no company name from ${JSON.stringify(source)}`
    );
  }

  const lineBounded = extractCompanyNameForTest(
    "Company: NEDA Smoke Labs.\nUnrelated Continuation is hiring a developer."
  );
  assert.equal(lineBounded, "NEDA Smoke Labs");

  const failClosed = validateDeterministicFacts(
    {
      company: { postingCompanyName: { value: "NEDA Smoke Labs" } },
    },
    buildEvidenceCatalog("We are hiring a Mid Backend Developer.")
  );
  assert.equal(failClosed.companyName.extractedValue, null);
  assert.equal(failClosed.companyName.status, "conflict");

  const realConflict = validateDeterministicFacts(
    {
      company: { postingCompanyName: { value: "Different Company" } },
    },
    buildEvidenceCatalog("NEDA Smoke Labs is hiring a Mid Backend Developer.")
  );
  assert.equal(realConflict.companyName.extractedValue, "NEDA Smoke Labs");
  assert.equal(realConflict.warnings[0]?.code, "COMPANY_NAME_CONFLICT");
}

function extractCompanyNameForTest(source: string) {
  return validateDeterministicFacts({}, buildEvidenceCatalog(source)).companyName.extractedValue;
}

function testCompanyNameComparator() {
  const agreements = [
    ["NEDA Smoke Labs", "NEDA Smoke Labs"],
    ["NEDA Smoke Labs", "  neda   smoke labs  "],
    ["NEDA Smoke Labs Ltd.", "NEDA Smoke Labs"],
    ["International Business Machines", "IBM"],
  ] as const;
  for (const [sourceName, modelName] of agreements) {
    const report = compareCompanyNameForTest(sourceName, modelName);
    assert.equal(report.companyName.status, "agree");
    assert.equal(report.warnings.length, 0);
  }

  for (const [sourceName, modelName] of [
    ["NEDA Smoke Labs", "NEDA Smoke"],
    ["Acme Logistics", "Acme"],
  ] as const) {
    const report = compareCompanyNameForTest(sourceName, modelName);
    assert.equal(report.companyName.status, "partial_agreement");
    assert.equal(report.warnings[0]?.code, "COMPANY_NAME_CONFLICT");
  }

  for (const [sourceName, modelName] of [
    ["NEDA Smoke Labs", "Different Company"],
    ["Acme", "Beta"],
    ["Alpha Company", "Different Company"],
  ] as const) {
    const report = compareCompanyNameForTest(sourceName, modelName);
    assert.equal(report.companyName.status, "conflict");
    assert.equal(report.warnings[0]?.code, "COMPANY_NAME_CONFLICT");
  }

  const sourceMissing = validateDeterministicFacts(
    {
      company: { postingCompanyName: { value: "NEDA Smoke Labs" } },
    },
    buildEvidenceCatalog("We are hiring a Mid Backend Developer.")
  );
  assert.equal(sourceMissing.companyName.extractedValue, null);
  assert.equal(sourceMissing.companyName.status, "conflict");

  const modelMissing = validateDeterministicFacts(
    {
      company: { postingCompanyName: { value: null } },
    },
    buildEvidenceCatalog(
      "NEDA Smoke Labs is hiring a Mid Backend Developer."
    )
  );
  assert.equal(modelMissing.companyName.extractedValue, "NEDA Smoke Labs");
  assert.equal(modelMissing.companyName.status, "not_checked");

  const conflictReport = buildValidationReport({
    jobIntelligenceRunId: "run_company_conflict",
    output: {
      company: {
        postingCompanyName: {
          value: "Different Company",
          evidence: [
            ev(
              "S0002",
              "NEDA Smoke Labs is hiring a Mid Backend Developer."
            ),
          ],
        },
      },
    },
    catalog: buildEvidenceCatalog(
      [
        "Synthetic fixture.",
        "",
        "NEDA Smoke Labs is hiring a Mid Backend Developer.",
      ].join("\n")
    ),
    catalogBuildMs: 0,
    schemaVersion: "job-intelligence-v2",
  });
  assert.equal(conflictReport.evidenceResult.passed, true);
  assert.equal(conflictReport.deterministicFacts.companyName.status, "conflict");
  assert.equal(conflictReport.deterministicFactResult.passed, false);
  assert.ok(
    conflictReport.deterministicFactResult.violations.includes(
      "companyName: conflict"
    )
  );
  assert.equal(conflictReport.overallResult.passed, false);
}

function compareCompanyNameForTest(sourceName: string, modelName: string) {
  return validateDeterministicFacts(
    {
      company: { postingCompanyName: { value: modelName } },
    },
    buildEvidenceCatalog(
      `${sourceName} is hiring a Mid Backend Developer.`
    )
  );
}

function testValidationReport() {
  const text = "Title: AI Engineer I\nRequired: 1-3 years with Python and API integration.";
  const catalog = buildEvidenceCatalog(text);
  const report = buildValidationReport({
    jobIntelligenceRunId: "run_test",
    output: {
      schemaVersion: "job-intelligence-v2",
      roleFrame: {
        primaryRole: { displayLabel: "AI Engineer I" },
        seniority: { suggestedBand: "junior_plus" },
        explicitTitle: { value: "AI Engineer I", evidence: [ev("S0001", "Title: AI Engineer I")] },
      },
      skills: { core: [{ displayLabel: "Python", evidence: [ev("S0002", "Python")] }] },
    },
    catalog,
    catalogBuildMs: 1,
    schemaVersion: "job-intelligence-v2",
  });
  assert.equal(report.evidenceResult.passed, true);
  assert.equal(report.deterministicFactResult.passed, true);
  assert.equal(report.metrics.exactMatchCount >= 2, true);
}

function ev(sourceSpanId: string, quote: string) {
  return { sourceSpanId, quote, rationale: "test" };
}

main();
