import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";
import {
  getArtifactContract,
  type ArtifactContractType,
} from "@/lib/artifact-contract-registry";
import { ARTIFACT_TYPES } from "@/lib/artifact-contract-types";
import type {
  CandidateArtifactPresentationModel,
} from "@/lib/candidate-artifact-presentation-model";
import {
  buildCandidatePackagePresentationModel,
} from "@/lib/candidate-package-presentation-model";
import {
  buildCandidateScenarioPackageDto,
  type CandidateScenarioPackageSource,
} from "@/lib/candidate-scenario-package";
import type {
  CandidateArtifactDto,
  CandidateScenarioPackageDto,
} from "@/lib/candidate-scenario-package.types";

export const CANDIDATE_EXPOSURE_BUNDLE_VERSION =
  "candidate-exposure-bundle-v1" as const;

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

type DeepReadonly<Value> = Value extends (...args: never[]) => unknown
  ? Value
  : Value extends readonly unknown[]
    ? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
    : Value extends object
      ? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
      : Value;

const jsonValueSchema = z.custom<JsonValue>(
  (value) => isJsonValue(value),
  "Expected a JSON-safe value."
);

const referenceSchema = z
  .object({
    packageReference: z.string().min(1),
    revisionReference: z.string().min(1).nullable(),
    artifactReferences: z.array(
      z
        .object({
          artifactId: z.string().min(1),
          exposureOrder: z.number().int().nonnegative(),
          canonicalType: z.enum(ARTIFACT_TYPES),
          contractStatus: z.enum([
            "established",
            "partial",
            "legacy_incomplete",
          ]),
          generationEligibility: z.enum(["allowed", "legacy_read_only"]),
        })
        .strict()
    ),
    questionReferences: z.array(
      z
        .object({
          questionId: z.string().min(1),
          exposureOrder: z.number().int().nonnegative(),
          group: z.enum(["answer", "ownership", "english", "work_style"]),
        })
        .strict()
    ),
    generationContractReferences: z
      .object({
        semanticHash: z.string().min(1).nullable(),
        snapshotHash: z.string().min(1).nullable(),
        executionHash: z.string().min(1).nullable(),
      })
      .strict(),
  })
  .strict();

const downloadSchema = z.discriminatedUnion("availability", [
  z
    .object({
      availability: z.literal("available"),
      reason: z.null(),
      strategy: z.string().min(1),
      fileName: z.string().min(1),
      mediaType: z.string().min(1),
      formatLabel: z.string().min(1),
      encoding: z.literal("utf-8"),
      payload: z.string(),
      byteLength: z.number().int().nonnegative(),
      payloadSha256: z.string().regex(/^[a-f0-9]{64}$/),
      recordSummary: z.string().min(1).nullable(),
    })
    .strict(),
  z
    .object({
      availability: z.literal("unavailable"),
      reason: z.literal("artifact_not_downloadable"),
      strategy: z.string().min(1),
      fileName: z.null(),
      mediaType: z.null(),
      formatLabel: z.null(),
      encoding: z.null(),
      payload: z.null(),
      byteLength: z.literal(0),
      payloadSha256: z.null(),
      recordSummary: z.null(),
    })
    .strict(),
]);

const artifactExposureSchema = z
  .object({
    reference: z
      .object({
        artifactId: z.string().min(1),
        canonicalType: z.enum(ARTIFACT_TYPES),
      })
      .strict(),
    order: z.number().int().nonnegative(),
    transport: jsonValueSchema,
    display: jsonValueSchema,
    preview: jsonValueSchema,
    download: downloadSchema,
  })
  .strict();

const exposureSchema = z
  .object({
    scenario: jsonValueSchema,
    instructions: jsonValueSchema,
    questions: jsonValueSchema,
    outputs: jsonValueSchema,
    artifacts: z.array(artifactExposureSchema),
    transport: z
      .object({
        payload: jsonValueSchema,
        opaqueReferenceFields: z.tuple([z.literal("scenarioPackageId")]),
      })
      .strict(),
    presentation: jsonValueSchema,
    downloads: z.array(
      z
        .object({
          artifactId: z.string().min(1),
          order: z.number().int().nonnegative(),
          representation: downloadSchema,
        })
        .strict()
    ),
  })
  .strict();

export const candidateExposureBundleSchema = z
  .object({
    version: z.string().min(1),
    references: referenceSchema,
    exposure: exposureSchema,
    candidateExposureContentHash: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict()
  .superRefine((bundle, context) => {
    validateUniqueOrdersAndReferences(bundle, context);
    validateDownloadIntegrity(bundle, context);
    const expectedHash = computeCandidateExposureContentHash(
      bundle.version,
      bundle.exposure
    );
    if (bundle.candidateExposureContentHash !== expectedHash) {
      context.addIssue({
        code: "custom",
        path: ["candidateExposureContentHash"],
        message: "Candidate exposure content hash is inconsistent.",
      });
    }
  });

export type CandidateDownloadExposure = z.infer<typeof downloadSchema>;

export type CandidateArtifactExposure = Readonly<{
  reference: Readonly<{
    artifactId: string;
    canonicalType: ArtifactContractType;
  }>;
  order: number;
  transport: CandidateArtifactDto;
  display: CandidateArtifactPresentationModel["display"];
  preview: CandidateArtifactPresentationModel["preview"];
  download: CandidateDownloadExposure;
}>;

export type CandidateExposureBundle = Readonly<{
  version: string;
  references: z.infer<typeof referenceSchema>;
  exposure: Readonly<{
    scenario: JsonValue;
    instructions: JsonValue;
    questions: JsonValue;
    outputs: JsonValue;
    artifacts: readonly CandidateArtifactExposure[];
    transport: Readonly<{
      payload: JsonValue;
      opaqueReferenceFields: readonly ["scenarioPackageId"];
    }>;
    presentation: JsonValue;
    downloads: readonly Readonly<{
      artifactId: string;
      order: number;
      representation: CandidateDownloadExposure;
    }>[];
  }>;
  candidateExposureContentHash: string;
}>;

export type CandidateExposureBundleErrorCode =
  | "INVALID_CANDIDATE_DTO"
  | "UNKNOWN_ARTIFACT"
  | "FORBIDDEN_ARTIFACT"
  | "MISSING_PRESENTATION"
  | "MALFORMED_DOWNLOAD"
  | "DUPLICATE_REFERENCE"
  | "NON_JSON_VALUE"
  | "RUNTIME_VALIDATION_FAILED";

export class CandidateExposureBundleError extends Error {
  readonly code: CandidateExposureBundleErrorCode;
  readonly cause?: unknown;

  constructor(
    code: CandidateExposureBundleErrorCode,
    message: string,
    cause?: unknown
  ) {
    super(message);
    this.name = "CandidateExposureBundleError";
    this.code = code;
    this.cause = cause;
  }
}

export function isCandidateExposureBundleError(
  error: unknown
): error is CandidateExposureBundleError {
  return error instanceof CandidateExposureBundleError;
}

/**
 * First-class, explicit future-judge input boundary. It is intentionally not
 * invoked by candidate routes and performs no DB, network or AI work.
 */
export function buildCandidateExposureBundle(
  source: CandidateScenarioPackageSource
): CandidateExposureBundle {
  let candidateDto: CandidateScenarioPackageDto;
  try {
    candidateDto = buildCandidateScenarioPackageDto(source);
  } catch (error) {
    throw new CandidateExposureBundleError(
      "INVALID_CANDIDATE_DTO",
      "The candidate transport could not be projected safely.",
      error
    );
  }
  return buildCandidateExposureBundleFromDto(candidateDto, {
    packageReference: source.id,
    revisionReference: source.scenarioDataPackHash ?? null,
    generationContractReferences: generationContractReferences(
      source.scenarioDataPackGenerationMetadata
    ),
  });
}

export function buildCandidateExposureBundleFromDto(
  candidateDto: CandidateScenarioPackageDto,
  referenceInput?: {
    packageReference?: string;
    revisionReference?: string | null;
    generationContractReferences?: {
      semanticHash?: string | null;
      snapshotHash?: string | null;
      executionHash?: string | null;
    };
  }
): CandidateExposureBundle {
  try {
    for (const artifact of candidateDto.assessment?.artifacts ?? []) {
      requiredCandidateContract(artifact.type);
    }
    const presentation = buildCandidatePackagePresentationModel(candidateDto);
    const orderedArtifacts = candidateDto.assessment
      ? orderCandidateArtifacts(candidateDto.assessment.artifacts)
      : [];
    const artifactExposures = orderedArtifacts.map((artifact, order) =>
      buildArtifactExposure(artifact, order, presentation)
    );
    const questionReferences = buildQuestionReferences(presentation);
    const references = {
      packageReference:
        referenceInput?.packageReference ?? candidateDto.scenarioPackageId,
      revisionReference: referenceInput?.revisionReference ?? null,
      artifactReferences: artifactExposures.map((artifact) => {
        const contract = requiredCandidateContract(
          artifact.reference.canonicalType
        );
        return {
          artifactId: artifact.reference.artifactId,
          exposureOrder: artifact.order,
          canonicalType: artifact.reference.canonicalType,
          contractStatus: contract.status,
          generationEligibility: contract.generationEligibility,
        };
      }),
      questionReferences,
      generationContractReferences: {
        semanticHash:
          referenceInput?.generationContractReferences?.semanticHash ?? null,
        snapshotHash:
          referenceInput?.generationContractReferences?.snapshotHash ?? null,
        executionHash:
          referenceInput?.generationContractReferences?.executionHash ?? null,
      },
    };
    const { scenarioPackageId: _opaquePackageReference, ...transportPayload } =
      candidateDto;
    const exposure = toJsonSafeValue({
      scenario: presentation.scenario,
      instructions: presentation.instructions,
      questions: presentation.questions,
      outputs: presentation.outputs,
      artifacts: artifactExposures,
      transport: {
        payload: transportPayload,
        opaqueReferenceFields: ["scenarioPackageId"],
      },
      presentation,
      downloads: artifactExposures.map((artifact) => ({
        artifactId: artifact.reference.artifactId,
        order: artifact.order,
        representation: artifact.download,
      })),
    });
    if (!isRecord(exposure)) {
      throw new CandidateExposureBundleError(
        "NON_JSON_VALUE",
        "Candidate exposure payload must be a JSON object."
      );
    }
    const version = CANDIDATE_EXPOSURE_BUNDLE_VERSION;
    const rawBundle = {
      version,
      references,
      exposure,
      candidateExposureContentHash: computeCandidateExposureContentHash(
        version,
        exposure
      ),
    };
    const parsed = candidateExposureBundleSchema.safeParse(rawBundle);
    if (!parsed.success) {
      throw new CandidateExposureBundleError(
        validationErrorCode(parsed.error),
        "Candidate exposure bundle runtime validation failed.",
        parsed.error
      );
    }
    return deepFreeze(parsed.data) as unknown as CandidateExposureBundle;
  } catch (error) {
    if (error instanceof CandidateExposureBundleError) throw error;
    throw new CandidateExposureBundleError(
      "RUNTIME_VALIDATION_FAILED",
      "Candidate exposure bundle construction failed closed.",
      error
    );
  }
}

export function computeCandidateExposureContentHash(
  version: string,
  exposure: JsonValue
) {
  return sha256(canonicalJson({ version, exposure }));
}

export function canonicalCandidateExposureJson(value: JsonValue) {
  return canonicalJson(value);
}

function buildArtifactExposure(
  artifact: CandidateArtifactDto,
  order: number,
  presentation: ReturnType<typeof buildCandidatePackagePresentationModel>
) {
  const contract = requiredCandidateContract(artifact.type);
  const artifactPresentation = presentation.artifacts.find(
    (item) => item.artifactId === artifact.id
  );
  if (!artifactPresentation) {
    throw new CandidateExposureBundleError(
      "MISSING_PRESENTATION",
      `Candidate artifact ${artifact.id} has no presentation model.`
    );
  }
  const descriptor = artifactPresentation.download;
  if (artifact.downloadable && !descriptor) {
    throw new CandidateExposureBundleError(
      "MALFORMED_DOWNLOAD",
      `Candidate artifact ${artifact.id} is downloadable but has no serialized payload.`
    );
  }
  const download = descriptor
    ? {
        availability: "available" as const,
        reason: null,
        strategy: contract.presentation.download.strategy,
        fileName: descriptor.fileName,
        mediaType: descriptor.mimeType,
        formatLabel: descriptor.formatLabel,
        encoding: "utf-8" as const,
        payload: descriptor.content,
        byteLength: Buffer.byteLength(descriptor.content, "utf8"),
        payloadSha256: sha256(descriptor.content),
        recordSummary: descriptor.recordSummary ?? null,
      }
    : {
        availability: "unavailable" as const,
        reason: "artifact_not_downloadable" as const,
        strategy: contract.presentation.download.strategy,
        fileName: null,
        mediaType: null,
        formatLabel: null,
        encoding: null,
        payload: null,
        byteLength: 0 as const,
        payloadSha256: null,
        recordSummary: null,
      };
  return {
    reference: {
      artifactId: artifact.id,
      canonicalType: contract.canonicalType,
    },
    order,
    transport: artifact,
    display: artifactPresentation.display,
    preview: artifactPresentation.preview,
    download,
  };
}

function requiredCandidateContract(type: unknown) {
  const contract = getArtifactContract(type);
  if (!contract) {
    throw new CandidateExposureBundleError(
      "UNKNOWN_ARTIFACT",
      `Unknown candidate artifact type: ${String(type)}`
    );
  }
  if (
    contract.surfaces.candidate.availability === "forbidden" ||
    contract.canonicalType === "existing_test_case"
  ) {
    throw new CandidateExposureBundleError(
      "FORBIDDEN_ARTIFACT",
      `Evaluator-only artifact ${contract.canonicalType} reached candidate transport.`
    );
  }
  if (contract.canonicalType !== type) {
    throw new CandidateExposureBundleError(
      "UNKNOWN_ARTIFACT",
      `Candidate artifact type ${String(type)} is not canonical.`
    );
  }
  return contract;
}

function orderCandidateArtifacts(artifacts: CandidateArtifactDto[]) {
  return [
    ...artifacts.filter((artifact) => artifact.evidenceTier !== "supporting"),
    ...artifacts.filter((artifact) => artifact.evidenceTier === "supporting"),
  ];
}

function buildQuestionReferences(
  presentation: ReturnType<typeof buildCandidatePackagePresentationModel>
) {
  const groups = [
    ...presentation.questions.answerSections.map((question) => ({
      questionId: question.questionId,
      group: "answer" as const,
    })),
    ...presentation.questions.ownership.map((question) => ({
      questionId: question.questionId,
      group: "ownership" as const,
    })),
    ...presentation.questions.english.map((question) => ({
      questionId: question.id,
      group: "english" as const,
    })),
    ...presentation.questions.workStyle.map((question) => ({
      questionId: question.id,
      group: "work_style" as const,
    })),
  ];
  return groups.map((question, exposureOrder) => ({
    ...question,
    exposureOrder,
  }));
}

function generationContractReferences(value: unknown) {
  const metadata = isRecord(value) ? value : {};
  return {
    semanticHash: stableOpaqueString(
      metadata.generationContractSemanticHash ??
        metadata.semanticHash
    ),
    snapshotHash: stableOpaqueString(
      metadata.generationContractSnapshotHash ??
        metadata.snapshotHash
    ),
    executionHash: stableOpaqueString(
      metadata.generationContractExecutionHash ??
        metadata.executionHash
    ),
  };
}

function stableOpaqueString(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function validationErrorCode(
  error: z.ZodError
): CandidateExposureBundleErrorCode {
  const messages = error.issues.map((issue) => issue.message).join(" ");
  if (/duplicate/i.test(messages)) return "DUPLICATE_REFERENCE";
  if (/download|payload|byte/i.test(messages)) return "MALFORMED_DOWNLOAD";
  if (/JSON-safe/i.test(messages)) return "NON_JSON_VALUE";
  return "RUNTIME_VALIDATION_FAILED";
}

function validateUniqueOrdersAndReferences(
  bundle: {
    references: z.infer<typeof referenceSchema>;
    exposure: z.infer<typeof exposureSchema>;
  },
  context: z.RefinementCtx
) {
  addDuplicateIssues(
    bundle.references.artifactReferences.map((item) => item.artifactId),
    ["references", "artifactReferences"],
    "Duplicate artifact reference.",
    context
  );
  addDuplicateIssues(
    bundle.references.artifactReferences.map((item) => item.exposureOrder),
    ["references", "artifactReferences"],
    "Duplicate artifact order.",
    context
  );
  addDuplicateIssues(
    bundle.references.questionReferences.map((item) => item.questionId),
    ["references", "questionReferences"],
    "Duplicate question reference.",
    context
  );
  addDuplicateIssues(
    bundle.references.questionReferences.map((item) => item.exposureOrder),
    ["references", "questionReferences"],
    "Duplicate question order.",
    context
  );
  addDuplicateIssues(
    bundle.exposure.artifacts.map((item) => item.reference.artifactId),
    ["exposure", "artifacts"],
    "Duplicate artifact reference.",
    context
  );
  addDuplicateIssues(
    bundle.exposure.artifacts.map((item) => item.order),
    ["exposure", "artifacts"],
    "Duplicate artifact order.",
    context
  );
  assertConsecutiveOrders(
    bundle.references.artifactReferences.map((item) => item.exposureOrder),
    ["references", "artifactReferences"],
    "Artifact reference order must be consecutive.",
    context
  );
  assertConsecutiveOrders(
    bundle.references.questionReferences.map((item) => item.exposureOrder),
    ["references", "questionReferences"],
    "Question reference order must be consecutive.",
    context
  );
  assertConsecutiveOrders(
    bundle.exposure.artifacts.map((item) => item.order),
    ["exposure", "artifacts"],
    "Artifact exposure order must be consecutive.",
    context
  );
  for (const [index, artifact] of bundle.exposure.artifacts.entries()) {
    if (artifact.reference.canonicalType === "existing_test_case") {
      context.addIssue({
        code: "custom",
        path: ["exposure", "artifacts", index, "reference", "canonicalType"],
        message: "Evaluator-only existing tests are forbidden.",
      });
    }
    const reference = bundle.references.artifactReferences[index];
    if (
      !reference ||
      reference.artifactId !== artifact.reference.artifactId ||
      reference.exposureOrder !== artifact.order ||
      reference.canonicalType !== artifact.reference.canonicalType
    ) {
      context.addIssue({
        code: "custom",
        path: ["references", "artifactReferences", index],
        message: "Artifact reference does not match exposure.",
      });
    }
    const download = bundle.exposure.downloads[index];
    if (
      !download ||
      download.artifactId !== artifact.reference.artifactId ||
      download.order !== artifact.order ||
      canonicalJson(download.representation as JsonValue) !==
        canonicalJson(artifact.download as JsonValue)
    ) {
      context.addIssue({
        code: "custom",
        path: ["exposure", "downloads", index],
        message: "Download exposure does not match artifact exposure.",
      });
    }
  }
}

function addDuplicateIssues(
  values: Array<string | number>,
  path: Array<string | number>,
  message: string,
  context: z.RefinementCtx
) {
  if (new Set(values).size !== values.length) {
    context.addIssue({ code: "custom", path, message });
  }
}

function assertConsecutiveOrders(
  values: number[],
  path: Array<string | number>,
  message: string,
  context: z.RefinementCtx
) {
  if (values.some((value, index) => value !== index)) {
    context.addIssue({ code: "custom", path, message });
  }
}

function validateDownloadIntegrity(
  bundle: { exposure: z.infer<typeof exposureSchema> },
  context: z.RefinementCtx
) {
  for (const [index, item] of bundle.exposure.downloads.entries()) {
    const download = item.representation;
    if (download.availability !== "available") continue;
    if (Buffer.byteLength(download.payload, "utf8") !== download.byteLength) {
      context.addIssue({
        code: "custom",
        path: ["exposure", "downloads", index, "byteLength"],
        message: "Download byte length is inconsistent.",
      });
    }
    if (sha256(download.payload) !== download.payloadSha256) {
      context.addIssue({
        code: "custom",
        path: ["exposure", "downloads", index, "payloadSha256"],
        message: "Download payload hash is inconsistent.",
      });
    }
  }
}

function canonicalJson(value: JsonValue): string {
  if (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "string"
  ) {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new CandidateExposureBundleError(
        "NON_JSON_VALUE",
        "Non-finite numbers are not JSON-safe."
      );
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  const objectValue = value as { readonly [key: string]: JsonValue };
  const keys = Object.keys(objectValue).sort();
  return `{${keys
    .map(
      (key) =>
        `${JSON.stringify(key)}:${canonicalJson(objectValue[key] as JsonValue)}`
    )
    .join(",")}}`;
}

function toJsonSafeValue(value: unknown, path = "$"): JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new CandidateExposureBundleError(
        "NON_JSON_VALUE",
        `${path} contains a non-finite number.`
      );
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => {
      if (item === undefined) {
        throw new CandidateExposureBundleError(
          "NON_JSON_VALUE",
          `${path}[${index}] contains undefined.`
        );
      }
      return toJsonSafeValue(item, `${path}[${index}]`);
    });
  }
  if (!isRecord(value)) {
    throw new CandidateExposureBundleError(
      "NON_JSON_VALUE",
      `${path} is not JSON-safe.`
    );
  }
  const result: Record<string, JsonValue> = {};
  for (const key of Object.keys(value).sort()) {
    const item = value[key];
    if (item === undefined) continue;
    result[key] = toJsonSafeValue(item, `${path}.${key}`);
  }
  return result;
}

function isJsonValue(value: unknown): value is JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJsonValue);
  if (!isRecord(value)) return false;
  return Object.values(value).every(isJsonValue);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function deepFreeze<Value>(value: Value): DeepReadonly<Value> {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child);
    }
    Object.freeze(value);
  }
  return value as DeepReadonly<Value>;
}
