import assert from "node:assert/strict";
import {
  JOB_INTELLIGENCE_OUTPUT_JSON_SCHEMA,
  validateJobIntelligenceOutput,
  type JobIntelligenceSnapshotOutput,
} from "../lib/job-intelligence/schema";
import { getJobIntelligenceConfig } from "../lib/job-intelligence/config";
import { JOB_INTELLIGENCE_SCHEMA_VERSION } from "../lib/job-intelligence/types";

type FixtureMetrics = {
  fixture: string;
  jsonBytes: number;
  jsonCharacters: number;
  totalArrayItems: number;
  arrayItems: Record<string, number>;
  longestString: { path: string; characters: number };
  requiredFieldsPresent: number;
  requiredFieldsTotal: number;
  requiredFieldPresenceRatio: number;
  tokenizerEstimate: "NOT_AVAILABLE";
};

function main() {
  let externalFetchCalls = 0;
  globalThis.fetch = async () => {
    externalFetchCalls += 1;
    throw new Error("External fetch is forbidden in this offline contract test.");
  };

  const productionConfig = getJobIntelligenceConfig({});
  assert.equal(productionConfig.maxOutputTokens, 25_000);
  assert.equal(productionConfig.model, "gpt-5.4-mini-2026-03-17");
  assert.equal(productionConfig.reasoningEffort, "medium");

  const fixtures = [
    {
      name: "schema-valid-sparse",
      output: buildSchemaValidSparseOutput(),
    },
    {
      name: "schema-valid-representative",
      output: buildSchemaValidRepresentativeOutput(),
    },
  ];
  const metrics = fixtures.map(({ name, output }) => {
    const validation = validateJobIntelligenceOutput(output);
    assert.equal(
      validation.success,
      true,
      validation.success ? undefined : JSON.stringify(validation.error.issues)
    );
    return measureFixture(name, output);
  });

  assert.equal(externalFetchCalls, 0);
  assert.ok(metrics.every((metric) => metric.requiredFieldPresenceRatio === 1));
  assert.ok(metrics[1].jsonBytes > metrics[0].jsonBytes);
  console.log(`JOB_INTELLIGENCE_FIXTURE_METRICS=${JSON.stringify(metrics)}`);
  console.log(
    "job-intelligence-output-contract.test.ts PASS (network calls: 0)"
  );
}

function buildSchemaValidSparseOutput(): JobIntelligenceSnapshotOutput {
  return {
    schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
    detectedLanguage: "en",
    conciseSummary: "Synthetic backend role.",
    company: {
      postingCompanyName: textField(null),
      sector: textField(null),
      productType: textField(null),
      targetUsers: listField([]),
      companyDescription: textField(null),
      accountCompanyConflict: {
        hasConflict: false,
        description: null,
        evidence: [],
      },
    },
    employment: {
      jobType: textField(null),
      contractType: textField(null),
      location: textField(null),
      workModel: textField(null),
      compensation: {
        minimum: null,
        maximum: null,
        currency: null,
        period: null,
        grossOrNet: "unknown",
        status: "missing",
        confidence: 0,
        evidence: [],
      },
    },
    roleFrame: {
      explicitTitle: textField("Backend Developer"),
      primaryRole: {
        canonicalLabel: "backend_developer",
        displayLabel: "Backend Developer",
        roleFamily: "backend",
        specialization: null,
        confidence: 0.8,
        evidence: [evidence("S0002", "Backend Developer")],
      },
      alternativeRoles: [],
      seniority: {
        suggestedBand: "unknown",
        alternatives: [],
        confidence: 0,
        evidence: [],
        requiresCompanyApproval: true,
      },
      primaryResponsibilities: [],
      implementationSurfaces: [],
      supportSignals: [],
      preferredDepth: [],
      domainContext: [],
      avoidAsPrimary: [],
    },
    skills: {
      core: [],
      supporting: [],
      preferred: [],
      notAssessmentCritical: [],
      alternativeGroups: [],
    },
    scenarioGuidance: {
      recommendedFormats: [],
      focusAreas: [],
      avoidAreas: [],
      artifactSuggestions: [],
    },
    contradictions: [],
    missingCriticalInformation: [],
    clarificationQuestions: [],
    readiness: "draft_allowed",
  };
}

function buildSchemaValidRepresentativeOutput(): JobIntelligenceSnapshotOutput {
  const output = structuredClone(buildSchemaValidSparseOutput());
  const roleEvidence = evidence(
    "S0002",
    "Mid Backend Developer building TypeScript APIs."
  );
  const skillEvidence = evidence(
    "S0003",
    "TypeScript, Node.js, PostgreSQL and automated tests."
  );
  output.conciseSummary =
    "Synthetic mid-level backend role focused on reliable TypeScript APIs and PostgreSQL persistence.";
  output.company.postingCompanyName = textField(
    "NEDA Smoke Labs",
    "explicit",
    [evidence("S0001", "NEDA Smoke Labs")]
  );
  output.company.sector = textField("Fictional software", "inferred");
  output.company.productType = textField(
    "Order-processing platform",
    "inferred"
  );
  output.company.targetUsers = listField(
    ["Synthetic merchant engineering teams"],
    "inferred"
  );
  output.roleFrame.primaryRole = {
    canonicalLabel: "backend_developer",
    displayLabel: "Backend Developer",
    roleFamily: "backend",
    specialization: "API reliability",
    confidence: 0.92,
    evidence: [roleEvidence],
  };
  output.roleFrame.alternativeRoles = [
    {
      canonicalLabel: "software_engineer",
      displayLabel: "Software Engineer",
      roleFamily: "software_engineering",
      specialization: null,
      confidence: 0.55,
      evidence: [roleEvidence],
    },
  ];
  output.roleFrame.seniority = {
    suggestedBand: "mid",
    alternatives: ["junior_plus"],
    confidence: 0.82,
    evidence: [roleEvidence],
    requiresCompanyApproval: true,
  };
  output.roleFrame.primaryResponsibilities = [
    signal("Build and validate REST APIs", roleEvidence),
    signal("Protect persistence against duplicate events", roleEvidence),
    signal("Write automated tests", skillEvidence),
  ];
  output.roleFrame.implementationSurfaces = [
    signal("TypeScript and Node.js service", skillEvidence),
    signal("PostgreSQL persistence", skillEvidence),
  ];
  output.roleFrame.supportSignals = [
    signal("Technical documentation", roleEvidence),
  ];
  output.roleFrame.avoidAsPrimary = ["Frontend ownership", "Infrastructure"];
  output.skills.core = [
    skill("TypeScript", "required", "core", skillEvidence),
    skill("Node.js", "required", "core", skillEvidence),
    skill("PostgreSQL", "required", "core", skillEvidence),
    skill("REST API", "required", "core", skillEvidence),
  ];
  output.skills.supporting = [
    skill("Automated testing", "required", "supporting", skillEvidence),
  ];
  output.scenarioGuidance.recommendedFormats = [
    {
      format: "debugging",
      label: "Backend reliability debugging",
      reason:
        "Measures evidence-based diagnosis, persistence consistency and validation planning.",
      targetSkills: ["TypeScript", "Node.js", "PostgreSQL", "REST API"],
      confidence: 0.9,
    },
  ];
  output.scenarioGuidance.focusAreas = [
    "Idempotency",
    "Persistence consistency",
    "Automated validation",
  ];
  output.scenarioGuidance.avoidAreas = ["Unrelated frontend styling"];
  output.scenarioGuidance.artifactSuggestions = [
    "Request trace",
    "Persistence snapshot",
    "Failing test",
  ];
  output.clarificationQuestions = [
    {
      question: "Which retry guarantees are expected from clients?",
      reason: "The posting does not state the retry contract.",
      targetField: "roleFrame.primaryResponsibilities",
      priority: "useful",
    },
  ];
  output.readiness = "ready";
  return output;
}

function textField(
  value: string | null,
  status: "explicit" | "inferred" | "missing" | "conflicting" = value
    ? "explicit"
    : "missing",
  evidenceItems: ReturnType<typeof evidence>[] = []
) {
  return {
    value,
    status,
    confidence: value ? 0.8 : 0,
    evidence: evidenceItems,
    requiresCompanyApproval: status !== "explicit",
  };
}

function listField(
  values: string[],
  status: "explicit" | "inferred" | "missing" | "conflicting" = values.length
    ? "explicit"
    : "missing"
) {
  return {
    values,
    status,
    confidence: values.length ? 0.8 : 0,
    evidence: [],
    requiresCompanyApproval: status !== "explicit",
  };
}

function evidence(sourceSpanId: string, quote: string) {
  return {
    sourceSpanId,
    quote,
    rationale: "Synthetic fixture evidence.",
  };
}

function signal(
  label: string,
  evidenceItem: ReturnType<typeof evidence>
) {
  return { label, confidence: 0.8, evidence: [evidenceItem] };
}

function skill(
  displayLabel: string,
  requirementType:
    | "required"
    | "preferred"
    | "alternative"
    | "at_least_one"
    | "awareness"
    | "willingness"
    | "mentioned",
  relevance:
    | "core"
    | "supporting"
    | "preferred"
    | "not_assessment_critical",
  evidenceItem: ReturnType<typeof evidence>
) {
  return {
    canonicalLabel: displayLabel.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
    displayLabel,
    requirementType,
    relevance,
    confidence: 0.85,
    evidence: [evidenceItem],
    requiresCompanyApproval: relevance !== "core",
  };
}

function measureFixture(
  fixture: string,
  output: JobIntelligenceSnapshotOutput
): FixtureMetrics {
  const serialized = JSON.stringify(output);
  const arrays: Record<string, number> = {};
  let totalArrayItems = 0;
  let longestString = { path: "", characters: 0 };

  walkJson(output, "$", (value, path) => {
    if (Array.isArray(value)) {
      arrays[path] = value.length;
      totalArrayItems += value.length;
    }
    if (
      typeof value === "string" &&
      value.length > longestString.characters
    ) {
      longestString = { path, characters: value.length };
    }
  });
  const required = measureRequiredPresence(
    JOB_INTELLIGENCE_OUTPUT_JSON_SCHEMA,
    output
  );
  return {
    fixture,
    jsonBytes: Buffer.byteLength(serialized),
    jsonCharacters: serialized.length,
    totalArrayItems,
    arrayItems: arrays,
    longestString,
    requiredFieldsPresent: required.present,
    requiredFieldsTotal: required.total,
    requiredFieldPresenceRatio:
      required.total === 0 ? 1 : required.present / required.total,
    tokenizerEstimate: "NOT_AVAILABLE",
  };
}

function walkJson(
  value: unknown,
  path: string,
  visit: (value: unknown, path: string) => void
) {
  visit(value, path);
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkJson(item, `${path}[${index}]`, visit));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    walkJson(child, `${path}.${key}`, visit);
  }
}

function measureRequiredPresence(
  schema: unknown,
  value: unknown
): { present: number; total: number } {
  if (!schema || typeof schema !== "object") return { present: 0, total: 0 };
  const record = schema as Record<string, unknown>;
  if (Array.isArray(record.anyOf)) {
    const candidate =
      record.anyOf.find((item) => schemaMatchesType(item, value)) ??
      record.anyOf[0];
    return measureRequiredPresence(candidate, value);
  }
  if (record.type === "array" && Array.isArray(value)) {
    return value.reduce(
      (sum, item) => {
        const child = measureRequiredPresence(record.items, item);
        return {
          present: sum.present + child.present,
          total: sum.total + child.total,
        };
      },
      { present: 0, total: 0 }
    );
  }
  if (
    record.type !== "object" ||
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return { present: 0, total: 0 };
  }
  const properties =
    record.properties && typeof record.properties === "object"
      ? (record.properties as Record<string, unknown>)
      : {};
  const required = Array.isArray(record.required)
    ? record.required.filter(
        (item): item is string => typeof item === "string"
      )
    : [];
  const valueRecord = value as Record<string, unknown>;
  let present = 0;
  let total = required.length;
  for (const key of required) {
    if (Object.prototype.hasOwnProperty.call(valueRecord, key)) {
      present += 1;
      const child = measureRequiredPresence(
        properties[key],
        valueRecord[key]
      );
      present += child.present;
      total += child.total;
    }
  }
  return { present, total };
}

function schemaMatchesType(schema: unknown, value: unknown) {
  if (!schema || typeof schema !== "object") return false;
  const type = (schema as Record<string, unknown>).type;
  if (type === "null") return value === null;
  if (type === "array") return Array.isArray(value);
  if (type === "object") {
    return Boolean(value && typeof value === "object" && !Array.isArray(value));
  }
  return typeof value === type;
}

main();
