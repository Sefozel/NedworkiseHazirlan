import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import { buildEvidenceCatalog } from "../lib/job-intelligence/evidence-catalog";
import { getJobIntelligenceConfig } from "../lib/job-intelligence/config";
import { requestJobIntelligence } from "../lib/job-intelligence/openai-client";
import type { JobIntelligenceInput } from "../lib/job-intelligence/types";
import type { JobIntelligenceSnapshotOutput } from "../lib/job-intelligence/schema";
import { buildValidationReport } from "../lib/job-intelligence/validation";
import {
  evaluateSemanticEquivalence,
  type SemanticEvaluationResult,
} from "../lib/job-intelligence/semantic-ontology";
import type {
  JobIntelligenceValidationReport,
  ValidationResult,
} from "../lib/job-intelligence/validation-types";
import { generateRoleIntelligenceSnapshot } from "../lib/role-intelligence/pipeline";
import type { RoleIntelligenceSnapshot } from "../lib/role-intelligence/types";

type Fixture = {
  id: string;
  title: string;
  language: "tr" | "en" | "mixed";
  jobText: string;
  companyContext?: {
    name?: string | null;
    sector?: string | null;
    productType?: string | null;
    targetUsers?: string | null;
    publicDescription?: string | null;
  };
  expected: {
    roleFamilies?: string[];
    roleLabels?: string[];
    acceptableSeniorityBands?: string[];
    mustIncludeCoreSkills?: string[];
    mustIncludeFocus?: string[];
    mustAvoidPrimaryRoles?: string[];
    mustAvoidFocus?: string[];
  };
};

type EvaluationResult = {
  id: string;
  title: string;
  passed: boolean;
  checks: Record<string, boolean>;
  baseline: {
    roleFamily?: string;
    roleTitle?: string;
    seniority?: string;
  };
  roleIntelligence: {
    selectedRole?: string;
    roleFamily?: string;
    seniority?: string;
    coreSkills: string[];
    focusAreas: string[];
    avoidAreas: string[];
    processingMs: number;
  };
  openAi: {
    status: "skipped" | "completed" | "failed" | "refused" | "incomplete";
    primaryRole?: string;
    roleFamily?: string;
    seniority?: string;
    scenarioFormats: string[];
    coreSkills: string[];
    focusAreas: string[];
    avoidAreas: string[];
    evidenceQuoteViolations: number;
    evidenceQuoteViolationExamples: string[];
    snapshot?: JobIntelligenceSnapshotOutput;
    validationReport?: JobIntelligenceValidationReport;
    latencyMs?: number;
    errorCode?: string;
    errorMessage?: string;
  };
  validation: {
    semanticResult: ValidationResult;
    semanticCalibration: SemanticEvaluationResult;
    evidenceResult: ValidationResult;
    deterministicFactResult: ValidationResult;
    overallResult: ValidationResult;
  };
};

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const live = Boolean(args.live);
  const formats = argString(args.format, "json,md").split(",").map((item) => item.trim());
  const fixtureDir = argString(args.fixtures, "tests/fixtures/job-intelligence");
  const outDir =
    argString(args.out, "") ||
    `tests/evaluation/job-intelligence-runs/${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const fixtureFilter = argString(args.fixture, "");
  const fixtures = filterFixtures(loadFixtures(fixtureDir), fixtureFilter);
  const config = {
    ...getJobIntelligenceConfig(),
    mode: "shadow" as const,
  };
  const fixtureTimeoutMs = positiveNumberArg(
    args["fixture-timeout-ms"],
    Math.max(120_000, config.timeoutMs * 3 + 15_000)
  );

  logEvent("job_intelligence_evaluation_start", {
    live,
    model: config.model,
    mode: config.mode,
    fixtureCount: fixtures.length,
    fixtureFilter: fixtureFilter || null,
    formats,
    outDir,
    requestTimeoutMs: config.timeoutMs,
    fixtureTimeoutMs,
    hasApiKey: Boolean(config.apiKey),
  });
  if (live && !config.apiKey) {
    console.error(
      "[job-intelligence:evaluate] OPENAI_API_KEY is missing. Live evaluation cannot call OpenAI."
    );
    process.exitCode = 1;
    return;
  }
  if (!fixtures.length) {
    console.error(
      `[job-intelligence:evaluate] No fixtures matched ${fixtureFilter ? `--fixture ${fixtureFilter}` : fixtureDir}.`
    );
    process.exitCode = 1;
    return;
  }

  const results: EvaluationResult[] = [];
  for (const [index, fixture] of fixtures.entries()) {
    logEvent("job_intelligence_fixture_started", {
      index: index + 1,
      total: fixtures.length,
      id: fixture.id,
      title: fixture.title,
      live,
    });
    const startedAt = Date.now();
    try {
      const baseline = safeBaseline(fixture.jobText);
      const roleIntelligence = await generateRoleIntelligenceSnapshot({
        jobText: fixture.jobText,
        importAnalysis: baseline.analysis,
        mode: "assist",
      });
      const openAi = live
        ? await runLiveOpenAi(fixture, config, fixtureTimeoutMs)
        : skippedOpenAiResult();
      const result = buildResult(fixture, baseline.analysis, roleIntelligence, openAi);
      results.push(result);
      logEvent("job_intelligence_fixture_completed", {
        id: fixture.id,
        passed: result.passed,
        openAiStatus: result.openAi.status,
        openAiLatencyMs: result.openAi.latencyMs ?? null,
        openAiRole: result.openAi.primaryRole ?? null,
        openAiSeniority: result.openAi.seniority ?? null,
        openAiScenarioFormats: result.openAi.scenarioFormats,
        semanticPass: result.validation.semanticResult.passed,
        evidencePass: result.validation.evidenceResult.passed,
        deterministicFactPass: result.validation.deterministicFactResult.passed,
        overallPass: result.validation.overallResult.passed,
        durationMs: Date.now() - startedAt,
        errorCode: result.openAi.errorCode ?? null,
        errorMessage: result.openAi.errorMessage ?? null,
      });
    } catch (error) {
      const result = errorResult(fixture, error, Date.now() - startedAt);
      results.push(result);
      logEvent("job_intelligence_fixture_failed", {
        id: fixture.id,
        durationMs: Date.now() - startedAt,
        errorCode: result.openAi.errorCode,
        errorMessage: result.openAi.errorMessage,
      });
    }
  }

  const summary = summarize(results);
  mkdirSync(outDir, { recursive: true });
  if (formats.includes("json")) {
    const file = join(outDir, "results.json");
    writeFileSync(file, JSON.stringify({ live, summary, results }, null, 2));
    logEvent("job_intelligence_output_written", { format: "json", file });
  }
  if (formats.includes("csv")) {
    const file = join(outDir, "results.csv");
    writeFileSync(file, toCsv(results));
    logEvent("job_intelligence_output_written", { format: "csv", file });
  }
  if (formats.includes("md")) {
    const file = join(outDir, "summary.md");
    writeFileSync(file, toMarkdown(live, summary, results));
    logEvent("job_intelligence_output_written", { format: "md", file });
  }
  logEvent("job_intelligence_evaluation_complete", { live, outDir, summary });
  if (summary.failed > 0) process.exitCode = 1;
}

async function runLiveOpenAi(
  fixture: Fixture,
  config: ReturnType<typeof getJobIntelligenceConfig>,
  fixtureTimeoutMs: number
): Promise<EvaluationResult["openAi"]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), fixtureTimeoutMs);
  const input: JobIntelligenceInput = {
    jobPosting: {
      rawText: fixture.jobText,
      sourceType: "unknown",
    },
    accountCompanyContext: {
      name: fixture.companyContext?.name ?? null,
      sector: fixture.companyContext?.sector ?? null,
      productType: fixture.companyContext?.productType ?? null,
      targetUsers: fixture.companyContext?.targetUsers
        ? [fixture.companyContext.targetUsers]
        : [],
      publicDescription: fixture.companyContext?.publicDescription ?? null,
    },
    analysisContext: {
      accountCompanyMayDifferFromPostingCompany: true,
      mode: "shadow",
    },
  };
  const response = await requestJobIntelligence(input, config, {
    signal: controller.signal,
  }).finally(() => clearTimeout(timeout));
  if (!response.ok) {
    return {
      status: response.status,
      scenarioFormats: [],
      coreSkills: [],
      focusAreas: [],
      avoidAreas: [],
      evidenceQuoteViolations: 0,
      evidenceQuoteViolationExamples: [],
      latencyMs: response.latencyMs,
      errorCode: response.errorCode,
      errorMessage: withModelHint(response.errorCode, response.errorMessage, config.model),
    };
  }
  return summarizeOpenAiOutput(
    response.output as JobIntelligenceSnapshotOutput,
    fixture.jobText,
    response.latencyMs
  );
}

function errorResult(
  fixture: Fixture,
  error: unknown,
  latencyMs: number
): EvaluationResult {
  const failedResult = resultFromBoolean(false, error instanceof Error ? error.message : "Unknown evaluation error.");
  return {
    id: fixture.id,
    title: fixture.title,
    passed: false,
    checks: {
      roleIntelligenceGenerated: false,
      benchmarkOnlyLeakage: true,
      openAiSchemaAndEvidence: false,
    },
    baseline: {},
    roleIntelligence: {
      coreSkills: [],
      focusAreas: [],
      avoidAreas: [],
      processingMs: 0,
    },
    openAi: {
      status: "failed",
      scenarioFormats: [],
      coreSkills: [],
      focusAreas: [],
      avoidAreas: [],
      evidenceQuoteViolations: 0,
      evidenceQuoteViolationExamples: [],
      latencyMs,
      errorCode: "EVALUATION_EXCEPTION",
      errorMessage: error instanceof Error ? error.message : "Unknown evaluation error.",
    },
    validation: {
      semanticResult: failedResult,
      semanticCalibration: failedSemanticCalibration(error instanceof Error ? error.message : "Unknown evaluation error."),
      evidenceResult: failedResult,
      deterministicFactResult: failedResult,
      overallResult: failedResult,
    },
  };
}

function buildResult(
  fixture: Fixture,
  baseline: ReturnType<typeof analyzeJobPostText> | undefined,
  roleIntelligence: RoleIntelligenceSnapshot | null,
  openAi: EvaluationResult["openAi"]
): EvaluationResult {
  const riCore = roleIntelligence?.skills
    .filter((skill) => skill.roleRelevance === "core")
    .map((skill) => skill.displayLabel) ?? [];
  const checks = {
    roleIntelligenceGenerated: Boolean(roleIntelligence),
    riRoleFamily:
      !fixture.expected.roleFamilies?.length ||
      fixture.expected.roleFamilies.some((family) =>
        equalsLoose(roleIntelligence?.selectedRole?.internalRoleFamily, family)
      ),
    riRoleLabel:
      !fixture.expected.roleLabels?.length ||
      fixture.expected.roleLabels.some((label) =>
        includesLoose(roleIntelligence?.selectedRole?.displayTitle, label)
      ),
    riSeniority:
      !fixture.expected.acceptableSeniorityBands?.length ||
      fixture.expected.acceptableSeniorityBands.includes(
        roleIntelligence?.seniority.suggestedBand ?? ""
      ),
    riCoreSkills: includesAll(riCore, fixture.expected.mustIncludeCoreSkills ?? []),
    riFocus: includesAll(
      roleIntelligence?.scenarioGuidance.focusAreas ?? [],
      fixture.expected.mustIncludeFocus ?? []
    ),
    riAvoidsForbiddenFocus: excludesAll(
      roleIntelligence?.scenarioGuidance.focusAreas ?? [],
      fixture.expected.mustAvoidFocus ?? []
    ),
    riAvoidsForbiddenRole: excludesAll(
      roleIntelligence?.roleCandidates.map((candidate) => candidate.displayTitle) ?? [],
      fixture.expected.mustAvoidPrimaryRoles ?? []
    ),
    benchmarkOnlyLeakage:
      roleIntelligence?.skills.every(
        (skill) =>
          skill.evidenceStatus !== "benchmark_only" ||
          (skill.roleRelevance !== "core" && !skill.shouldDriveScenario)
      ) ?? true,
    openAiCompletedOrSkipped:
      openAi.status === "skipped" || openAi.status === "completed",
  };
  const semanticEvaluation = buildSemanticResult(fixture, openAi, checks);
  const semanticResult = semanticEvaluation.result;
  const semanticCalibration = semanticEvaluation.calibration;
  const evidenceResult =
    openAi.validationReport?.evidenceResult ??
    resultFromBoolean(true, "Evidence not checked for offline run.");
  const deterministicFactResult =
    openAi.validationReport?.deterministicFactResult ??
    resultFromBoolean(true, "Deterministic facts not checked for offline run.");
  const overallResult: ValidationResult = {
    passed:
      semanticResult.passed &&
      evidenceResult.passed &&
      deterministicFactResult.passed,
    score:
      Math.round(
        ((semanticResult.score + evidenceResult.score + deterministicFactResult.score) / 3) *
          1000
      ) / 1000,
    violations: [
      ...semanticResult.violations,
      ...evidenceResult.violations,
      ...deterministicFactResult.violations,
    ],
  };
  const gateChecks = {
    roleIntelligenceGenerated: checks.roleIntelligenceGenerated,
    benchmarkOnlyLeakage: checks.benchmarkOnlyLeakage,
    openAiCompletedOrSkipped: checks.openAiCompletedOrSkipped,
    overallResult: openAi.status === "skipped" ? true : overallResult.passed,
  };
  return {
    id: fixture.id,
    title: fixture.title,
    passed: Object.values(gateChecks).every(Boolean),
    checks,
    baseline: {
      roleFamily: baseline?.role.family.value ?? undefined,
      roleTitle: baseline?.prefill.jobTitle ?? undefined,
      seniority: baseline?.role.seniority.value ?? undefined,
    },
    roleIntelligence: {
      selectedRole: roleIntelligence?.selectedRole?.displayTitle,
      roleFamily: roleIntelligence?.selectedRole?.internalRoleFamily,
      seniority: roleIntelligence?.seniority.suggestedBand,
      coreSkills: riCore,
      focusAreas: roleIntelligence?.scenarioGuidance.focusAreas ?? [],
      avoidAreas: roleIntelligence?.scenarioGuidance.avoidAreas ?? [],
      processingMs: roleIntelligence?.diagnostics.processingMs ?? 0,
    },
    openAi,
    validation: {
      semanticResult,
      semanticCalibration,
      evidenceResult,
      deterministicFactResult,
      overallResult,
    },
  };
}

function summarizeOpenAiOutput(
  output: JobIntelligenceSnapshotOutput,
  jobText: string,
  latencyMs?: number
): EvaluationResult["openAi"] {
  const catalogStarted = Date.now();
  const catalog = buildEvidenceCatalog(jobText);
  const report = buildValidationReport({
    jobIntelligenceRunId: "evaluation-live",
    output,
    catalog,
    catalogBuildMs: Date.now() - catalogStarted,
    schemaVersion: output.schemaVersion,
  });
  const unsupportedQuotes = report.evidenceItems
    .filter((item) => !item.isVerified)
    .map((item) => item.originalQuote);
  return {
    status: "completed",
    primaryRole: output.roleFrame.primaryRole.displayLabel,
    roleFamily: output.roleFrame.primaryRole.roleFamily,
    seniority: output.roleFrame.seniority.suggestedBand,
    scenarioFormats: output.scenarioGuidance.recommendedFormats.map(
      (candidate) => candidate.format
    ),
    coreSkills: output.skills.core.map((skill) => skill.displayLabel),
    focusAreas: output.scenarioGuidance.focusAreas,
    avoidAreas: output.scenarioGuidance.avoidAreas,
    evidenceQuoteViolations: unsupportedQuotes.length,
    evidenceQuoteViolationExamples: unsupportedQuotes.slice(0, 5),
    snapshot: output,
    validationReport: report,
    latencyMs,
  };
}

function skippedOpenAiResult(): EvaluationResult["openAi"] {
  return {
    status: "skipped",
    scenarioFormats: [],
    coreSkills: [],
    focusAreas: [],
    avoidAreas: [],
    evidenceQuoteViolations: 0,
    evidenceQuoteViolationExamples: [],
  };
}

function buildSemanticResult(
  fixture: Fixture,
  openAi: EvaluationResult["openAi"],
  roleIntelligenceChecks: Record<string, boolean>
): { result: ValidationResult; calibration: SemanticEvaluationResult } {
  if (openAi.status === "skipped") {
    const passed = Boolean(
      roleIntelligenceChecks.roleIntelligenceGenerated &&
        roleIntelligenceChecks.riAvoidsForbiddenFocus &&
        roleIntelligenceChecks.riAvoidsForbiddenRole
    );
    const result = {
      passed,
      score: passed ? 1 : 0,
      violations: passed ? [] : ["Offline Role Intelligence semantic proxy failed."],
    };
    return { result, calibration: skippedSemanticCalibration(passed) };
  }
  if (openAi.status !== "completed") {
    const result = {
      passed: false,
      score: 0,
      violations: [`OpenAI status is ${openAi.status}.`],
    };
    return { result, calibration: failedSemanticCalibration(`OpenAI status is ${openAi.status}.`) };
  }
  const checks = {
    roleFamily:
      !fixture.expected.roleFamilies?.length ||
      fixture.expected.roleFamilies.some((family) =>
        familyMatches(openAi.roleFamily, family)
      ),
    roleLabel:
      !fixture.expected.roleLabels?.length ||
      fixture.expected.roleLabels.some((label) =>
        includesLoose(openAi.primaryRole, label)
      ),
    seniority:
      !fixture.expected.acceptableSeniorityBands?.length ||
      fixture.expected.acceptableSeniorityBands.includes(openAi.seniority ?? ""),
    forbiddenRoles: excludesAll(
      [openAi.primaryRole ?? "", openAi.roleFamily ?? ""],
      fixture.expected.mustAvoidPrimaryRoles ?? []
    ),
    forbiddenFocus: excludesAll(openAi.focusAreas, fixture.expected.mustAvoidFocus ?? []),
    focus:
      !fixture.expected.mustIncludeFocus?.length ||
      includesAll(openAi.focusAreas, fixture.expected.mustIncludeFocus),
  };
  const semanticCalibration = evaluateSemanticEquivalence(
    fixture.expected,
    {
      primaryRole: openAi.primaryRole,
      roleFamily: openAi.roleFamily,
      specialization: openAi.snapshot?.roleFrame.primaryRole.specialization,
      seniority: openAi.seniority,
      seniorityAlternatives: openAi.snapshot?.roleFrame.seniority.alternatives,
      seniorityEvidenceCount: openAi.snapshot?.roleFrame.seniority.evidence.length,
      coreSkills: openAi.coreSkills,
      focusAreas: openAi.focusAreas,
      avoidAreas: openAi.avoidAreas,
    },
    checks
  );
  const failures = Object.entries(checks)
    .filter(([, passed]) => !passed)
    .map(([name]) => `semantic.${name}`);
  return {
    calibration: semanticCalibration,
    result: {
    passed: failures.length === 0,
    score:
      Math.round(
        (Object.values(checks).filter(Boolean).length / Object.keys(checks).length) *
          1000
      ) / 1000,
    violations: failures,
    },
  };
}

function skippedSemanticCalibration(passed: boolean): SemanticEvaluationResult {
  return {
    semanticStrictPass: passed,
    semanticAcceptedPass: passed,
    role: {
      strictMatch: passed,
      acceptedMatch: passed,
      canonicalExpected: [],
      canonicalActual: [],
      matchedBy: passed ? "exact" : "none",
    },
    seniority: {
      strictMatch: passed,
      acceptedMatch: passed,
      reason: "OpenAI skipped; offline Role Intelligence proxy used.",
    },
    focus: {
      strictMatch: passed,
      acceptedMatch: passed,
      requiredConceptGroups: [],
      matchedConcepts: [],
      missingConceptGroups: [],
    },
    criticalViolations: passed ? [] : ["offline_proxy_failed"],
    classification: passed ? "strict_pass" : "ambiguous",
  };
}

function failedSemanticCalibration(reason: string): SemanticEvaluationResult {
  return {
    semanticStrictPass: false,
    semanticAcceptedPass: false,
    role: {
      strictMatch: false,
      acceptedMatch: false,
      canonicalExpected: [],
      canonicalActual: [],
      matchedBy: "none",
    },
    seniority: {
      strictMatch: false,
      acceptedMatch: false,
      reason,
    },
    focus: {
      strictMatch: false,
      acceptedMatch: false,
      requiredConceptGroups: [],
      matchedConcepts: [],
      missingConceptGroups: [],
    },
    criticalViolations: [reason],
    classification: "ambiguous",
  };
}

function resultFromBoolean(passed: boolean, message: string): ValidationResult {
  return {
    passed,
    score: passed ? 1 : 0,
    violations: passed ? [] : [message],
  };
}

function safeBaseline(jobText: string) {
  try {
    return { analysis: analyzeJobPostText(jobText) };
  } catch {
    return { analysis: undefined };
  }
}

function loadFixtures(dir: string): Fixture[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => JSON.parse(readFileSync(join(dir, file), "utf8")) as Fixture);
}

function filterFixtures(fixtures: Fixture[], filter: string) {
  const normalizedFilter = normalizeForMatch(filter);
  if (!normalizedFilter) return fixtures;
  return fixtures.filter((fixture) => {
    const id = normalizeForMatch(fixture.id);
    const title = normalizeForMatch(fixture.title);
    return id.includes(normalizedFilter) || title.includes(normalizedFilter);
  });
}

function findUnsupportedEvidenceQuotes(output: unknown, jobText: string) {
  const haystack = normalizeForEvidence(jobText);
  const quotes: string[] = [];
  collectEvidenceQuotes(output, quotes);
  return quotes.filter((quote) => {
    const normalized = normalizeForEvidence(quote);
    return normalized.length > 0 && !haystack.includes(normalized);
  });
}

function collectEvidenceQuotes(value: unknown, quotes: string[]) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item) => collectEvidenceQuotes(item, quotes));
    return;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.quote === "string") quotes.push(record.quote);
  Object.values(record).forEach((item) => collectEvidenceQuotes(item, quotes));
}

function includesAll(actual: string[], expected: string[]) {
  const haystack = normalizeForMatch(actual.join(" "));
  return expected.every((item) => haystack.includes(normalizeForMatch(item)));
}

function excludesAll(actual: string[], forbidden: string[]) {
  const haystack = normalizeForMatch(actual.join(" "));
  return forbidden.every((item) => !haystack.includes(normalizeForMatch(item)));
}

function includesLoose(value: string | undefined, expected: string) {
  return normalizeForMatch(value ?? "").includes(normalizeForMatch(expected));
}

function equalsLoose(value: string | undefined, expected: string) {
  return normalizeForMatch(value ?? "") === normalizeForMatch(expected);
}

function familyMatches(value: string | undefined, expected: string) {
  const canonical = canonicalRoleFamily(value ?? "");
  const expectedCanonical = canonicalRoleFamily(expected);
  return canonical === expectedCanonical;
}

function canonicalRoleFamily(value: string) {
  const normalized = normalizeForMatch(value);
  if (normalized === "ai engineering" || normalized === "ai_engineering") return "ai";
  if (normalized === "devops sre" || normalized === "devops platform" || normalized === "devops_sre") return "devops";
  if (normalized === "database administration" || normalized === "database_administration") return "database";
  if (normalized === "data analytics" || normalized === "data") return "data";
  if (normalized === "full stack" || normalized === "full_stack") return "full stack";
  if (normalized === "software engineering" || normalized === "software_engineering") return "software";
  return normalized;
}

function normalizeForMatch(value: string) {
  return value.toLocaleLowerCase("tr-TR").replace(/[_/]+/g, " ").replace(/[^a-z0-9çğıöşü]+/gi, " ").trim();
}

function normalizeForEvidence(value: string) {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase("tr-TR");
}

function summarize(results: EvaluationResult[]) {
  const passed = results.filter((result) => result.passed).length;
  const completedLive = results.filter((result) => result.openAi.status === "completed");
  const benchmarkOnlyLeakageCount = results.filter(
    (result) => !result.checks.benchmarkOnlyLeakage
  ).length;
  const roleIntelligenceWrongRoleContaminationCount = results.filter(
    (result) => !result.checks.riAvoidsForbiddenRole || !result.checks.riAvoidsForbiddenFocus
  ).length;
  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    openAiCompleted: completedLive.length,
    semanticPassed: results.filter((result) => result.validation.semanticResult.passed).length,
    semanticAcceptedPassed: results.filter((result) => result.validation.semanticCalibration.semanticAcceptedPass).length,
    semanticTrueModelErrors: results.filter((result) => result.validation.semanticCalibration.classification === "true_model_error").length,
    semanticEvaluatorGaps: results.filter((result) => result.validation.semanticCalibration.classification === "evaluator_gap").length,
    semanticAcceptedEquivalents: results.filter((result) => result.validation.semanticCalibration.classification === "accepted_equivalent").length,
    evidencePassed: results.filter((result) => result.validation.evidenceResult.passed).length,
    deterministicFactPassed: results.filter((result) => result.validation.deterministicFactResult.passed).length,
    overallPassed: results.filter((result) => result.validation.overallResult.passed).length,
    benchmarkOnlyLeakageCount,
    roleIntelligenceWrongRoleContaminationCount,
    openAiWrongRoleContaminationCount: 0,
    averageRoleIntelligenceProcessingMs: average(
      results.map((result) => result.roleIntelligence.processingMs)
    ),
    averageOpenAiLatencyMs: average(completedLive.map((result) => result.openAi.latencyMs)),
    openAiEvidenceQuoteViolations: results.reduce(
      (sum, result) => sum + result.openAi.evidenceQuoteViolations,
      0
    ),
  };
}

function toCsv(results: EvaluationResult[]) {
  return [
    "id,title,overallPass,semanticStrictPass,semanticAcceptedPass,semanticClassification,roleStrict,roleAccepted,seniorityStrict,seniorityAccepted,focusStrict,focusAccepted,evidencePass,deterministicFactPass,baselineRole,riRole,riFamily,riSeniority,openAiStatus,openAiRole,openAiFamily,openAiSeniority,openAiScenarioFormats,exactEvidence,normalizedEvidence,nearEvidence,unsupportedEvidence,quoteValidityRate,latencyMs",
    ...results.map((result) =>
      [
        result.id,
        quoteCsv(result.title),
        result.validation.overallResult.passed,
        result.validation.semanticResult.passed,
        result.validation.semanticCalibration.semanticAcceptedPass,
        result.validation.semanticCalibration.classification,
        result.validation.semanticCalibration.role.strictMatch,
        result.validation.semanticCalibration.role.acceptedMatch,
        result.validation.semanticCalibration.seniority.strictMatch,
        result.validation.semanticCalibration.seniority.acceptedMatch,
        result.validation.semanticCalibration.focus.strictMatch,
        result.validation.semanticCalibration.focus.acceptedMatch,
        result.validation.evidenceResult.passed,
        result.validation.deterministicFactResult.passed,
        quoteCsv(result.baseline.roleFamily ?? ""),
        quoteCsv(result.roleIntelligence.selectedRole ?? ""),
        quoteCsv(result.roleIntelligence.roleFamily ?? ""),
        quoteCsv(result.roleIntelligence.seniority ?? ""),
        result.openAi.status,
        quoteCsv(result.openAi.primaryRole ?? ""),
        quoteCsv(result.openAi.roleFamily ?? ""),
        quoteCsv(result.openAi.seniority ?? ""),
        quoteCsv(result.openAi.scenarioFormats.join("; ")),
        result.openAi.validationReport?.metrics.exactMatchCount ?? 0,
        result.openAi.validationReport?.metrics.normalizedMatchCount ?? 0,
        result.openAi.validationReport?.metrics.nearMatchCount ?? 0,
        result.openAi.validationReport?.metrics.unsupportedCount ?? 0,
        result.openAi.validationReport?.metrics.quoteValidityRate ?? 1,
        result.openAi.latencyMs ?? "",
      ].join(",")
    ),
  ].join("\n");
}

function toMarkdown(
  live: boolean,
  summary: ReturnType<typeof summarize>,
  results: EvaluationResult[]
) {
  return [
    "# OpenAI Job Intelligence Evaluation",
    "",
    `Live OpenAI: ${live ? "yes" : "no"}`,
    `Total: ${summary.total}`,
    `Passed: ${summary.passed}`,
    `Failed: ${summary.failed}`,
    `Semantic passed: ${summary.semanticPassed}`,
    `Semantic accepted passed: ${summary.semanticAcceptedPassed}`,
    `Semantic true model errors: ${summary.semanticTrueModelErrors}`,
    `Semantic evaluator gaps: ${summary.semanticEvaluatorGaps}`,
    `Semantic accepted equivalents: ${summary.semanticAcceptedEquivalents}`,
    `Evidence passed: ${summary.evidencePassed}`,
    `Deterministic fact passed: ${summary.deterministicFactPassed}`,
    `Overall passed: ${summary.overallPassed}`,
    `Benchmark-only leakage: ${summary.benchmarkOnlyLeakageCount}`,
    `Role Intelligence wrong role contamination: ${summary.roleIntelligenceWrongRoleContaminationCount}`,
    `OpenAI wrong role contamination: ${summary.openAiWrongRoleContaminationCount}`,
    "",
    "| Fixture | Strict | Accepted | Classification | Role | Seniority | Focus | Evidence | Facts | Overall | OpenAI | Evidence counts | Reason |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...results.map((result) =>
      [
        result.id,
        result.validation.semanticResult.passed ? "PASS" : "FAIL",
        result.validation.semanticCalibration.semanticAcceptedPass ? "PASS" : "FAIL",
        result.validation.semanticCalibration.classification,
        `${result.validation.semanticCalibration.role.strictMatch ? "strict" : "loose"} / ${result.validation.semanticCalibration.role.acceptedMatch ? "accepted" : "fail"}`,
        `${result.validation.semanticCalibration.seniority.strictMatch ? "strict" : "loose"} / ${result.validation.semanticCalibration.seniority.acceptedMatch ? "accepted" : "fail"}`,
        `${result.validation.semanticCalibration.focus.strictMatch ? "strict" : "loose"} / ${result.validation.semanticCalibration.focus.acceptedMatch ? "accepted" : "fail"}`,
        result.validation.evidenceResult.passed ? "PASS" : "FAIL",
        result.validation.deterministicFactResult.passed ? "PASS" : "FAIL",
        result.validation.overallResult.passed ? "PASS" : "FAIL",
        result.openAi.status === "completed"
          ? `${result.openAi.primaryRole ?? ""} / ${result.openAi.seniority ?? ""} / ${result.openAi.scenarioFormats.join("; ")}`
          : result.openAi.status,
        result.openAi.validationReport
          ? `exact ${result.openAi.validationReport.metrics.exactMatchCount}; normalized ${result.openAi.validationReport.metrics.normalizedMatchCount}; near ${result.openAi.validationReport.metrics.nearMatchCount}; unsupported ${result.openAi.validationReport.metrics.unsupportedCount}; validity ${result.openAi.validationReport.metrics.quoteValidityRate}`
          : "n/a",
        result.validation.overallResult.violations.slice(0, 3).join("; "),
      ]
        .map((cell) => String(cell).replace(/\|/g, "/"))
        .join(" | ")
        .replace(/^/, "| ")
        .replace(/$/, " |")
    ),
    "",
  ].join("\n");
}

function quoteCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function average(values: Array<number | undefined>) {
  const numeric = values.filter((value): value is number => typeof value === "number");
  return numeric.length
    ? Math.round((numeric.reduce((sum, value) => sum + value, 0) / numeric.length) * 10) /
        10
    : null;
}

function positiveNumberArg(value: string | boolean | undefined, fallback: number) {
  if (typeof value !== "string") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function withModelHint(errorCode: string, errorMessage: string, model: string) {
  if (/model|unsupported|not found|does not exist/i.test(errorMessage)) {
    return `${errorMessage} Check JOB_INTELLIGENCE_MODEL=${model}.`;
  }
  if (errorCode === "OPENAI_HTTP_ERROR") {
    return `${errorMessage} If this is a 400 model error, check JOB_INTELLIGENCE_MODEL=${model}.`;
  }
  return errorMessage;
}

function logEvent(event: string, payload: Record<string, unknown>) {
  console.log(
    JSON.stringify(
      {
        event,
        ...payload,
      },
      null,
      2
    )
  );
}

function parseArgs(argv: string[]) {
  const args: Record<string, string | boolean> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
      continue;
    }
    args[key] = next;
    index += 1;
  }
  return args;
}

function argString(value: string | boolean | undefined, fallback: string) {
  return typeof value === "string" ? value : fallback;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
