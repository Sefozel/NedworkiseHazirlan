import { createHash } from "node:crypto";
import {
  chmod,
  mkdir,
  realpath,
  stat,
  writeFile,
} from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { tmpdir } from "node:os";

export const LIVE_SMOKE_DIAGNOSTIC_CAPSULE_VERSION =
  "neda-live-smoke-diagnostic-capsule-v1" as const;

export type SafeDiagnosticStage = Readonly<{
  stage: string;
  status: "PASS" | "FAIL" | "NOT_REACHED";
  inputSha256?: string;
  outputSha256?: string;
  safeFailureCode?: string;
  issueCount?: number;
  safeSummary: string;
}>;

export type SafeBoundaryDiagnosticIssue = Readonly<{
  code: string;
  artifactId: string;
  artifactType: string;
  assessmentRole: string | null;
  fieldPath?: string;
  questionId?: string;
  issueClass: string;
  safeMessage: string;
  registrySource:
    | "canonical_registry"
    | "normalized_provider_compatibility"
    | "unknown_artifact_type";
  registryStatus?: "established" | "partial" | "legacy_incomplete";
  generationEligibility?: "allowed" | "legacy_read_only";
  candidateAvailability?: "conditional" | "forbidden";
  excludedAssessmentRoles?: readonly string[];
}>;

export type SafeDeterministicDiagnosticIssue = Readonly<{
  code: string;
  ruleId: string;
  path?: string;
  field: string;
  relatedOutputField?: string;
  evidenceRefs: readonly string[];
  expectedCondition: string;
  actualCondition: string;
  expectedValueClass: string;
  actualValueClass: string;
  safeExpectedPreview: string;
  safeActualPreview: string;
  firstFailingStage: "deterministic_facts";
  diagnosticCompleteness: "COMPLETE" | "MISSING_PATH";
}>;

export type SafeDiagnosticTree = Readonly<{
  firstFailingStage?: string;
  stages: readonly SafeDiagnosticStage[];
  boundaryIssues: readonly SafeBoundaryDiagnosticIssue[];
  deterministicIssues?: readonly SafeDeterministicDiagnosticIssue[];
}>;

export type DiagnosticCapsuleInput = Readonly<{
  diagnosticDir: string;
  laneId: "N1" | "N5";
  fixtureId: string;
  fixtureInputHash: string;
  requestedModel: string;
  reasoningEffort: string;
  maxOutputTokens: number;
  providerModel?: string;
  responseStatus?: string;
  responseId?: string;
  outputSha256: string;
  finalClassification: string;
  productionAcceptancePassed: boolean;
  requiredStageIds: readonly string[];
  parsedSyntheticOutput?: unknown;
  diagnosticTree: SafeDiagnosticTree;
}>;

export type DiagnosticCapsuleWriteResult = Readonly<{
  directory: string;
  capsulePath: string;
  parsedSyntheticOutputPath?: string;
  parsedSyntheticOutputRetained: boolean;
  parsedSyntheticOutputSafeReason?: string;
}>;

export async function writeLiveSmokeDiagnosticCapsule(
  input: DiagnosticCapsuleInput
): Promise<DiagnosticCapsuleWriteResult> {
  assertDiagnosticClassificationConsistency(input);
  const directory = await createRestrictedDiagnosticDirectory(
    input.diagnosticDir
  );
  const capsulePath = join(directory, "capsule.json");
  const parsedSyntheticOutputPath = join(
    directory,
    "parsed-synthetic-output.json"
  );
  const parsedRetention = assessParsedSyntheticOutput(
    input.parsedSyntheticOutput
  );

  let retainedPath: string | undefined;
  if (parsedRetention.ok) {
    const parsedFile = {
      dataClassification: "SYNTHETIC_TEST_DATA",
      warning: "Synthetic live-smoke output retained for offline validation only.",
      fixtureId: input.fixtureId,
      outputSha256: input.outputSha256,
      parsedOutputSha256: hashJson(input.parsedSyntheticOutput),
      parsedOutput: input.parsedSyntheticOutput,
    };
    await writePrivateJson(parsedSyntheticOutputPath, parsedFile);
    retainedPath = parsedSyntheticOutputPath;
  }

  const deterministicIssues = input.diagnosticTree.deterministicIssues ?? [];
  const deterministicStage = input.diagnosticTree.stages.find(
    (stage) => stage.stage === "deterministic_facts"
  );
  const deterministicDiagnosticConsistency =
    deterministicStage?.status !== "FAIL"
      ? "COMPLETE"
      : deterministicIssues.length === 0
        ? "INCOMPLETE_EMPTY_ISSUE_LIST"
        : deterministicIssues.some(
              (issue) => issue.diagnosticCompleteness !== "COMPLETE"
            )
          ? "INCOMPLETE_MISSING_PATH"
          : "COMPLETE";
  const capsule = {
    capsuleVersion: LIVE_SMOKE_DIAGNOSTIC_CAPSULE_VERSION,
    dataClassification: "SYNTHETIC_TEST_DATA",
    laneId: input.laneId,
    fixtureId: input.fixtureId,
    fixtureInputHash: input.fixtureInputHash,
    requestedModel: input.requestedModel,
    reasoningEffort: input.reasoningEffort,
    maxOutputTokens: input.maxOutputTokens,
    providerModel: input.providerModel,
    responseStatus: input.responseStatus,
    responseId: input.responseId,
    outputSha256: input.outputSha256,
    finalClassification: input.finalClassification,
    productionAcceptanceResult: input.productionAcceptancePassed
      ? "PASS"
      : "FAIL",
    firstFailingStage: input.diagnosticTree.firstFailingStage,
    requiredStageIds: input.requiredStageIds,
    deterministicIssueCount: deterministicIssues.length,
    deterministicIssues,
    deterministicDiagnosticConsistency,
    rawProviderOutput: {
      retained: false,
      reason: "RAW_PROVIDER_OUTPUT_NOT_PERSISTED",
    },
    parsedOutputSha256:
      input.parsedSyntheticOutput === undefined
        ? undefined
        : hashJson(input.parsedSyntheticOutput),
    parsedSyntheticOutput: {
      retained: Boolean(retainedPath),
      fileName: retainedPath ? "parsed-synthetic-output.json" : undefined,
      safeReason: parsedRetention.ok
        ? undefined
        : parsedRetention.safeReason,
    },
    diagnosticTree: input.diagnosticTree,
    secretScan: {
      status: "PASS",
      ruleSet: "neda-live-smoke-safe-metadata-v1",
    },
    explicitlyExcluded: [
      "api_key",
      "authorization_header",
      "system_prompt",
      "user_prompt",
      "full_provider_error_body",
    ],
  };
  assertSafeMetadata(capsule);
  await writePrivateJson(capsulePath, capsule);

  return {
    directory,
    capsulePath,
    parsedSyntheticOutputPath: retainedPath,
    parsedSyntheticOutputRetained: Boolean(retainedPath),
    parsedSyntheticOutputSafeReason: parsedRetention.ok
      ? undefined
      : parsedRetention.safeReason,
  };
}

function assertDiagnosticClassificationConsistency(
  input: DiagnosticCapsuleInput
) {
  const required = new Set(input.requiredStageIds);
  const seen = new Set<string>();
  for (const stage of input.diagnosticTree.stages) {
    if (
      stage.status !== "PASS" &&
      stage.status !== "FAIL" &&
      stage.status !== "NOT_REACHED"
    ) {
      throw new Error("DIAGNOSTIC_INVALID_STAGE_STATUS");
    }
    if (!stage.safeSummary.trim()) {
      throw new Error("DIAGNOSTIC_SAFE_SUMMARY_REQUIRED");
    }
    if (!required.has(stage.stage)) {
      throw new Error("DIAGNOSTIC_UNKNOWN_REQUIRED_STAGE");
    }
    if (seen.has(stage.stage)) {
      throw new Error("DIAGNOSTIC_DUPLICATE_REQUIRED_STAGE");
    }
    seen.add(stage.stage);
  }
  if (
    input.requiredStageIds.length === 0 ||
    input.requiredStageIds.some((stage) => !seen.has(stage))
  ) {
    throw new Error("DIAGNOSTIC_MISSING_REQUIRED_STAGE");
  }
  const firstNonPass = input.diagnosticTree.stages.find(
    (stage) => stage.status !== "PASS"
  )?.stage;
  if (input.diagnosticTree.firstFailingStage !== firstNonPass) {
    throw new Error("DIAGNOSTIC_FIRST_FAILURE_MISMATCH");
  }
  if (
    input.finalClassification === "PASS_LIVE" &&
    input.diagnosticTree.stages.some((stage) => stage.status !== "PASS")
  ) {
    throw new Error("DIAGNOSTIC_CLASSIFICATION_CONFLICT");
  }
}

export async function validateLiveSmokeDiagnosticDir(requestedPath: string) {
  if (!isAbsolute(requestedPath)) {
    throw new Error("DIAGNOSTIC_DIR_MUST_BE_ABSOLUTE");
  }
  const target = resolve(requestedPath);
  const parent = resolve(target, "..");
  const allowedRoots = await canonicalAllowedTempRoots();
  const canonicalParent = await realpath(parent).catch(() => {
    throw new Error("DIAGNOSTIC_DIR_PARENT_MUST_EXIST");
  });
  if (
    !allowedRoots.some((root) =>
      isStrictDescendantOrEqual(canonicalParent, root)
    )
  ) {
    throw new Error("DIAGNOSTIC_DIR_OUTSIDE_ALLOWED_TEMP_ROOT");
  }
  if (
    allowedRoots.some(
      (root) => target === root || canonicalParent === target
    )
  ) {
    throw new Error("DIAGNOSTIC_DIR_CANNOT_BE_TEMP_ROOT");
  }
  return target;
}

async function createRestrictedDiagnosticDirectory(requestedPath: string) {
  const target = await validateLiveSmokeDiagnosticDir(requestedPath);
  const allowedRoots = await canonicalAllowedTempRoots();

  await mkdir(target, { mode: 0o700, recursive: false });
  await chmod(target, 0o700);
  const canonicalTarget = await realpath(target);
  if (!allowedRoots.some((root) => isStrictDescendant(canonicalTarget, root))) {
    throw new Error("DIAGNOSTIC_DIR_RESOLVED_OUTSIDE_ALLOWED_TEMP_ROOT");
  }
  const targetStat = await stat(canonicalTarget);
  if (!targetStat.isDirectory()) {
    throw new Error("DIAGNOSTIC_DIR_NOT_DIRECTORY");
  }
  return canonicalTarget;
}

async function canonicalAllowedTempRoots() {
  const roots = new Set<string>();
  for (const candidate of ["/private/tmp", tmpdir()]) {
    const canonical = await realpath(candidate).catch(() => undefined);
    if (canonical) roots.add(canonical);
  }
  if (roots.size === 0) {
    throw new Error("NO_ALLOWED_TEMP_ROOT_AVAILABLE");
  }
  return [...roots];
}

function isStrictDescendant(candidate: string, root: string) {
  const delta = relative(root, candidate);
  return Boolean(delta && delta !== ".." && !delta.startsWith(`..${sep}`));
}

function isStrictDescendantOrEqual(candidate: string, root: string) {
  return candidate === root || isStrictDescendant(candidate, root);
}

async function writePrivateJson(path: string, value: unknown) {
  const serialized = `${JSON.stringify(value, null, 2)}\n`;
  await writeFile(path, serialized, {
    encoding: "utf8",
    flag: "wx",
    mode: 0o600,
  });
  await chmod(path, 0o600);
}

function assessParsedSyntheticOutput(
  value: unknown
):
  | { ok: true }
  | {
      ok: false;
      safeReason:
        | "PARSED_OUTPUT_NOT_AVAILABLE"
        | "POTENTIAL_SECRET_OR_AUTHORIZATION_DATA"
        | "POTENTIAL_PII";
    } {
  if (value === undefined) {
    return { ok: false, safeReason: "PARSED_OUTPUT_NOT_AVAILABLE" };
  }
  const serialized = JSON.stringify(value);
  if (
    /authorization|api[_-]?key|bearer\s+[a-z0-9._-]+|sk-[a-z0-9_-]{8,}/i.test(
      serialized
    )
  ) {
    return {
      ok: false,
      safeReason: "POTENTIAL_SECRET_OR_AUTHORIZATION_DATA",
    };
  }
  if (
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(serialized) ||
    /(?:\+\d{8,}\b|\b0\d{10}\b)/.test(serialized)
  ) {
    return { ok: false, safeReason: "POTENTIAL_PII" };
  }
  return { ok: true };
}

function assertSafeMetadata(value: unknown) {
  const serialized = JSON.stringify(value);
  if (
    /"authorization"\s*:|"apiKey"\s*:|Bearer\s+[A-Za-z0-9._-]+|sk-[A-Za-z0-9_-]{8,}/i.test(
      serialized
    )
  ) {
    throw new Error("DIAGNOSTIC_METADATA_SECRET_SHAPE_REJECTED");
  }
}

function hashJson(value: unknown) {
  return createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}

export function toSafeDeterministicDiagnosticIssue({
  field,
  path,
  evidenceRefs,
  expectedValue,
  actualValue,
}: {
  field: string;
  path?: string;
  evidenceRefs: readonly string[];
  expectedValue: unknown;
  actualValue: unknown;
}): SafeDeterministicDiagnosticIssue {
  const normalizedField = field
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();
  const sourceWasFound = expectedValue !== null && expectedValue !== undefined;
  return {
    code: `JOB_INTELLIGENCE_DETERMINISTIC_${normalizedField || "UNKNOWN"}_CONFLICT`,
    ruleId: `job_intelligence.deterministic.${field}.source_consistency.v1`,
    path,
    field,
    relatedOutputField: path,
    evidenceRefs: evidenceRefs.slice(0, 20),
    expectedCondition: sourceWasFound
      ? "MODEL_VALUE_MUST_NOT_CONTRADICT_DETERMINISTIC_SOURCE_VALUE"
      : "MODEL_VALUE_MUST_BE_EMPTY_WHEN_SOURCE_FACT_IS_NOT_DETERMINISTICALLY_FOUND",
    actualCondition: sourceWasFound
      ? "MODEL_VALUE_CONFLICTS_WITH_DETERMINISTIC_SOURCE_VALUE"
      : "MODEL_VALUE_PRESENT_WITHOUT_DETERMINISTIC_SOURCE_SUPPORT",
    expectedValueClass: safeValueClass(expectedValue),
    actualValueClass: safeValueClass(actualValue),
    safeExpectedPreview: safeDiagnosticPreview(expectedValue),
    safeActualPreview: safeDiagnosticPreview(actualValue),
    firstFailingStage: "deterministic_facts",
    diagnosticCompleteness: path ? "COMPLETE" : "MISSING_PATH",
  };
}

export function safeDiagnosticPreview(value: unknown) {
  if (value === undefined) return "UNDEFINED";
  if (value === null) return "NULL";
  if (Array.isArray(value)) {
    const itemTypes = Array.from(
      new Set(value.slice(0, 20).map((item) => safeValueClass(item)))
    );
    return limitSafePreview(
      `ARRAY(length=${value.length}; itemClasses=${itemTypes.join(",") || "EMPTY"})`
    );
  }
  if (typeof value === "object") {
    const keys = Object.keys(value as Record<string, unknown>)
      .sort()
      .slice(0, 20);
    return limitSafePreview(
      `OBJECT(keys=${keys.join(",") || "NONE"}; keyCount=${Object.keys(value as Record<string, unknown>).length})`
    );
  }
  return limitSafePreview(String(value));
}

function safeValueClass(value: unknown) {
  if (value === undefined) return "UNDEFINED";
  if (value === null) return "NULL";
  if (Array.isArray(value)) return "ARRAY";
  if (typeof value === "object") return "OBJECT";
  return typeof value === "string"
    ? "STRING"
    : typeof value === "number"
      ? "NUMBER"
      : typeof value === "boolean"
        ? "BOOLEAN"
        : typeof value === "bigint"
          ? "BIGINT"
          : typeof value === "symbol"
            ? "SYMBOL"
            : typeof value === "function"
              ? "FUNCTION"
              : "UNKNOWN";
}

function limitSafePreview(value: string) {
  const normalized = value
    .replace(/\r\n?|\n/g, " ")
    .replace(/\s+/g, " ")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/sk-[A-Za-z0-9_-]{8,}/gi, "sk-[REDACTED]")
    .replace(
      /((?:api[_-]?key|authorization)\s*[:=]\s*)[^,\s;]+/gi,
      "$1[REDACTED]"
    )
    .trim();
  return normalized.length <= 200
    ? normalized
    : `${normalized.slice(0, 197)}...`;
}
